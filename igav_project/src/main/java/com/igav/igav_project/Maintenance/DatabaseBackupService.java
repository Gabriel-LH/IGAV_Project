package com.igav.igav_project.Maintenance;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.sql.DataSource;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.Connection;
import java.sql.Statement;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import java.util.stream.Stream;

/**
 * Servicio automatizado de respaldo (Backup) de base de datos con verificacion de integridad SHA-256
 * y politica de retencion por antiguedad. Soporta H2 (SQL SCRIPT TO) y PostgreSQL (pg_dump).
 */
@Service
public class DatabaseBackupService {

    private static final Logger log = LoggerFactory.getLogger(DatabaseBackupService.class);
    private static final DateTimeFormatter FILE_TS = DateTimeFormatter.ofPattern("yyyyMMdd_HHmmss");

    private final DataSource dataSource;
    private final String backupDir;
    private final int retentionDays;
    private final String datasourceUrl;
    private final String datasourceUsername;
    private final String datasourcePassword;
    private final AtomicReference<BackupResult> lastBackup = new AtomicReference<>();

    @Autowired
    public DatabaseBackupService(
            DataSource dataSource,
            @Value("${igav.maintenance.backup.dir:backups}") String backupDir,
            @Value("${igav.maintenance.backup.retention-days:14}") int retentionDays,
            @Value("${spring.datasource.url:}") String datasourceUrl,
            @Value("${spring.datasource.username:postgres}") String datasourceUsername,
            @Value("${spring.datasource.password:}") String datasourcePassword
    ) {
        this.dataSource = dataSource;
        this.backupDir = backupDir;
        this.retentionDays = Math.max(retentionDays, 1);
        this.datasourceUrl = datasourceUrl != null ? datasourceUrl : "";
        this.datasourceUsername = datasourceUsername != null ? datasourceUsername : "postgres";
        this.datasourcePassword = datasourcePassword != null ? datasourcePassword : "";
    }

    public record BackupResult(
            boolean success,
            String engine,
            String fileName,
            String filePath,
            long sizeBytes,
            String sha256,
            String timestamp,
            String message
    ) {
    }

    /**
     * Ejecuta un respaldo completo de la base de datos activa y genera un archivo de suma SHA-256.
     *
     * @return Resultado detallado de la operacion de respaldo.
     */
    public synchronized BackupResult performBackup() {
        String timestampIso = Instant.now().toString();
        String fileStamp = LocalDateTime.now().format(FILE_TS);
        Path dirPath = Paths.get(backupDir).toAbsolutePath().normalize();

        try {
            Files.createDirectories(dirPath);
            String resolvedUrl = resolveJdbcUrl();
            BackupResult result;
            if (resolvedUrl.startsWith("jdbc:postgresql:")) {
                result = performPostgresBackup(dirPath, fileStamp, timestampIso, resolvedUrl);
            } else {
                result = performH2Backup(dirPath, fileStamp, timestampIso);
            }
            lastBackup.set(result);
            purgeExpiredBackups();
            return result;
        } catch (Exception ex) {
            log.error("Error ejecutando respaldo de base de datos: {}", ex.getMessage(), ex);
            BackupResult failed = new BackupResult(
                    false,
                    "unknown",
                    "",
                    dirPath.toString(),
                    0L,
                    "",
                    timestampIso,
                    "Error al ejecutar respaldo: " + ex.getMessage()
            );
            lastBackup.set(failed);
            return failed;
        }
    }

    private BackupResult performH2Backup(Path dirPath, String fileStamp, String timestampIso) throws Exception {
        String fileName = "igav_h2_backup_" + fileStamp + ".sql";
        Path targetFile = dirPath.resolve(fileName).toAbsolutePath().normalize();
        String safeSqlPath = targetFile.toString().replace("\\", "/").replace("'", "''");

        try (Connection connection = dataSource.getConnection();
             Statement stmt = connection.createStatement()) {
            stmt.execute("SCRIPT TO '" + safeSqlPath + "'");
        }

        long sizeBytes = Files.size(targetFile);
        String sha256 = computeSha256(targetFile);
        writeChecksumSidecar(targetFile, sha256);

        log.info("Respaldo H2 completado: {} ({} bytes, sha256={})", targetFile, sizeBytes, sha256);
        return new BackupResult(
                true,
                "H2",
                fileName,
                targetFile.toString(),
                sizeBytes,
                sha256,
                timestampIso,
                "Backup H2 ejecutado correctamente mediante SCRIPT TO"
        );
    }

    private BackupResult performPostgresBackup(
            Path dirPath,
            String fileStamp,
            String timestampIso,
            String jdbcUrl
    ) throws Exception {
        String cleanUrl = jdbcUrl.substring("jdbc:".length());
        URI uri = URI.create(cleanUrl);
        String host = uri.getHost() != null ? uri.getHost() : "localhost";
        int port = uri.getPort() > 0 ? uri.getPort() : 5432;
        String dbName = uri.getPath() != null && uri.getPath().length() > 1
                ? uri.getPath().substring(1)
                : "igav_project";

        String dumpName = "igav_pg_backup_" + fileStamp + ".dump";
        Path dumpFile = dirPath.resolve(dumpName).toAbsolutePath().normalize();

        List<String> cmd = new ArrayList<>();
        cmd.add("pg_dump");
        cmd.add("-h");
        cmd.add(host);
        cmd.add("-p");
        cmd.add(String.valueOf(port));
        cmd.add("-U");
        cmd.add(datasourceUsername);
        cmd.add("-F");
        cmd.add("c");
        cmd.add("-f");
        cmd.add(dumpFile.toString());
        cmd.add(dbName);

        ProcessBuilder pb = new ProcessBuilder(cmd);
        if (!datasourcePassword.isEmpty()) {
            pb.environment().put("PGPASSWORD", datasourcePassword);
        }
        pb.redirectErrorStream(true);

        try {
            Process process = pb.start();
            boolean finished = process.waitFor(120, TimeUnit.SECONDS);
            int exitCode = finished ? process.exitValue() : -1;
            if (finished && exitCode == 0 && Files.exists(dumpFile)) {
                long sizeBytes = Files.size(dumpFile);
                String sha256 = computeSha256(dumpFile);
                writeChecksumSidecar(dumpFile, sha256);
                log.info("Respaldo PostgreSQL completado: {} ({} bytes)", dumpFile, sizeBytes);
                return new BackupResult(
                        true,
                        "PostgreSQL",
                        dumpName,
                        dumpFile.toString(),
                        sizeBytes,
                        sha256,
                        timestampIso,
                        "Backup PostgreSQL ejecutado correctamente con pg_dump"
                );
            }
            log.warn("pg_dump finalizo con codigo {} (finished={})", exitCode, finished);
            return writeMetadataFallbackBackup(dirPath, fileStamp, timestampIso,
                    "pg_dump no completado (exitCode=" + exitCode + "); verificar disponibilidad en servidor");
        } catch (IOException ex) {
            log.warn("Herramienta pg_dump no encontrada en PATH del sistema: {}", ex.getMessage());
            return writeMetadataFallbackBackup(dirPath, fileStamp, timestampIso,
                    "pg_dump no encontrado en PATH; ejecute scripts/backup-db.ps1 o configure PostgreSQL bin en PATH");
        }
    }

    private BackupResult writeMetadataFallbackBackup(
            Path dirPath,
            String fileStamp,
            String timestampIso,
            String warningMessage
    ) throws IOException, NoSuchAlgorithmException {
        String metaName = "igav_pg_backup_" + fileStamp + ".meta.json";
        Path metaFile = dirPath.resolve(metaName).toAbsolutePath().normalize();
        String json = "{\"engine\":\"PostgreSQL\",\"timestamp\":\"" + timestampIso
                + "\",\"status\":\"WARNING\",\"message\":\"" + warningMessage.replace("\"", "'") + "\"}\n";
        Files.writeString(metaFile, json, StandardCharsets.UTF_8);
        long sizeBytes = Files.size(metaFile);
        String sha256 = computeSha256(metaFile);
        return new BackupResult(false, "PostgreSQL", metaName, metaFile.toString(), sizeBytes, sha256, timestampIso, warningMessage);
    }

    /**
     * Elimina respaldos que excedan los dias de retencion configurados.
     *
     * @return Cantidad de archivos eliminados.
     */
    public int purgeExpiredBackups() {
        Path dirPath = Paths.get(backupDir).toAbsolutePath().normalize();
        if (!Files.exists(dirPath)) {
            return 0;
        }
        Instant cutoff = Instant.now().minus(retentionDays, ChronoUnit.DAYS);
        int deleted = 0;
        try (Stream<Path> files = Files.list(dirPath)) {
            for (Path path : files.toList()) {
                if (Files.isRegularFile(path)) {
                    String name = path.getFileName().toString();
                    if (name.endsWith(".sql") || name.endsWith(".dump")
                            || name.endsWith(".sha256") || name.endsWith(".meta.json")) {
                        if (Files.getLastModifiedTime(path).toInstant().isBefore(cutoff)) {
                            Files.deleteIfExists(path);
                            deleted++;
                        }
                    }
                }
            }
        } catch (IOException ex) {
            log.warn("No se pudo completar la purga de respaldos expirados: {}", ex.getMessage());
        }
        if (deleted > 0) {
            log.info("Purga de respaldos antiguos completada: {} archivo(s) eliminado(s).", deleted);
        }
        return deleted;
    }

    public Optional<BackupResult> getLastBackup() {
        return Optional.ofNullable(lastBackup.get());
    }

    public String getBackupDir() {
        return backupDir;
    }

    public int getRetentionDays() {
        return retentionDays;
    }

    private String resolveJdbcUrl() {
        if (!datasourceUrl.isBlank()) {
            return datasourceUrl;
        }
        try (Connection connection = dataSource.getConnection()) {
            String url = connection.getMetaData().getURL();
            return url != null ? url : "";
        } catch (Exception ex) {
            return "";
        }
    }

    private void writeChecksumSidecar(Path targetFile, String sha256) throws IOException {
        Path checksumFile = Paths.get(targetFile.toString() + ".sha256");
        Files.writeString(checksumFile, sha256 + "  " + targetFile.getFileName() + "\n", StandardCharsets.UTF_8);
    }

    private String computeSha256(Path file) throws IOException, NoSuchAlgorithmException {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] content = Files.readAllBytes(file);
        byte[] hash = digest.digest(content);
        return HexFormat.of().formatHex(hash);
    }
}
