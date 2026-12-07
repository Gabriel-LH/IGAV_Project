package com.igav.igav_project.Config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.util.List;
import java.util.Locale;

/**
 * Ejecuta ajustes idempotentes de columnas en PostgreSQL para asegurar que campos
 * descriptivos y URLs largas soporten mas de 255 caracteres sin perder datos existentes.
 */
@Component
@Order(1)
public class SchemaMigrationRunner implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(SchemaMigrationRunner.class);

    private static final List<String> POSTGRES_STATEMENTS = List.of(
            "ALTER TABLE products ALTER COLUMN description TYPE TEXT",
            "ALTER TABLE product_images ALTER COLUMN image_url TYPE TEXT",
            "ALTER TABLE products ALTER COLUMN nombre TYPE VARCHAR(500)"
    );

    private final DataSource dataSource;
    private final JdbcTemplate jdbcTemplate;

    public SchemaMigrationRunner(DataSource dataSource, JdbcTemplate jdbcTemplate) {
        this.dataSource = dataSource;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(String... args) {
        String dbProductName;
        try (Connection connection = dataSource.getConnection()) {
            dbProductName = connection.getMetaData().getDatabaseProductName();
        } catch (Exception ex) {
            log.debug("No se pudo inspeccionar el motor de BD para migración de columnas: {}", ex.getMessage());
            return;
        }

        if (dbProductName == null || !dbProductName.toLowerCase(Locale.ROOT).contains("postgresql")) {
            return;
        }

        for (String sql : POSTGRES_STATEMENTS) {
            try {
                jdbcTemplate.execute(sql);
                log.info("Migración PostgreSQL aplicada: {}", sql);
            } catch (Exception ex) {
                log.warn("No se pudo aplicar migración '{}': {}", sql, ex.getMessage());
            }
        }
    }
}
