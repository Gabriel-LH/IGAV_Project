package com.igav.igav_project.Controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.igav.igav_project.DTO.CreateClientDTO;
import com.igav.igav_project.DTO.DocumentLookupResponseDTO;
import com.igav.igav_project.Model.Entity.Client.Client;
import com.igav.igav_project.Model.Entity.Organization.Branch.Branch;
import com.igav.igav_project.Model.Shared.ValueObjects.Address;
import com.igav.igav_project.Model.Shared.ValueObjects.DocumentoIdentidad;
import com.igav.igav_project.Model.Shared.ValueObjects.TipoDocumento;
import com.igav.igav_project.Model.Shared.ValueObjects.NombrePersona;
import com.igav.igav_project.Model.Entity.Client.ClientStatus;
import com.igav.igav_project.Model.Shared.ValueObjects.AuditMetadata;
import com.igav.igav_project.Repository.BranchRepository;
import com.igav.igav_project.Repository.ClientRepository;
import com.igav.igav_project.Service.ClientReportService;
import com.igav.igav_project.Service.DocumentLookupService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Controlador REST para la gestión y consulta del directorio maestro de clientes (RF-06).
 * Provee endpoints para la administración multi-tenant de clientes corporativos y particulares de gala.
 *
 * @author IGAV Development Team
 * @version 1.0.0
 */
@RestController
@RequestMapping("/api/v1/customers")
@Tag(name = "Gestión de Clientes", description = "Endpoints para consulta y registro de clientes finales (RF-06)")
public class ClientController {

    private final ClientRepository clientRepository;
    private final BranchRepository branchRepository;
    private final ClientReportService clientReportService;
    private final DocumentLookupService documentLookupService;
    private final ObjectMapper objectMapper;

    /**
     * Constructor con inyección de dependencias para los repositorios y servicios.
     */
    public ClientController(
            ClientRepository clientRepository,
            BranchRepository branchRepository,
            ClientReportService clientReportService,
            DocumentLookupService documentLookupService,
            ObjectMapper objectMapper) {
        this.clientRepository = clientRepository;
        this.branchRepository = branchRepository;
        this.clientReportService = clientReportService;
        this.documentLookupService = documentLookupService;
        this.objectMapper = objectMapper;
    }

    /**
     * Consulta rápida de cliente por DNI (8 dígitos) o RUC (11 dígitos) en BD local y RENIEC/SUNAT.
     */
    @GetMapping("/lookup")
    @Transactional(readOnly = true)
    @Operation(summary = "Consultar datos por DNI o RUC", description = "Busca primero en clientes registrados y luego en API RENIEC/SUNAT para autocompletar formularios")
    public ResponseEntity<DocumentLookupResponseDTO> lookupDocument(
            @RequestParam(defaultValue = "DNI") String tipo,
            @RequestParam String numero
    ) {
        return ResponseEntity.ok(documentLookupService.lookup(tipo, numero));
    }

    /**
     * Obtiene el listado completo de todos los clientes registrados en la plataforma.
     *
     * @return Lista de clientes registrados con estado HTTP 200 OK.
     */
    @GetMapping
    @Transactional(readOnly = true)
    @Operation(summary = "Listar todos los clientes", description = "Obtiene el directorio completo de clientes registrados en el sistema")
    public ResponseEntity<List<Client>> getAllCustomers() {
        return ResponseEntity.ok(clientRepository.findAll());
    }

    /**
     * Descarga un reporte Excel con los datos básicos de todos los clientes.
     *
     * @return Archivo XLSX adjunto con el listado de clientes.
     * @throws IOException si ocurre un error al generar el archivo.
     */
    @GetMapping(value = "/report.xlsx", produces = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    @Operation(summary = "Exportar clientes a Excel", description = "Descarga el listado de clientes en formato XLSX")
    public ResponseEntity<byte[]> exportCustomersExcel() throws IOException {
        byte[] report = clientReportService.generateExcelReport();
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=clientes.xlsx")
                .body(report);
    }

    /**
     * Obtiene el listado de clientes filtrados por el identificador único de la sede o tienda.
     *
     * @param storeId Identificador numérico de la tienda.
     * @return Lista de clientes de la tienda especificada.
     */
    @GetMapping("/branch/{branchId}")
    @Transactional(readOnly = true)
    @Operation(summary = "Listar clientes por tienda", description = "Obtiene los clientes pertenecientes a la tienda indicada")
    public ResponseEntity<List<Client>> getCustomersByStore(@PathVariable Long branchId) {
        Branch branch = branchRepository.findById(branchId)
            .orElseThrow(() -> new com.igav.igav_project.Exception.ResourceNotFoundException(
                "Sucursal no encontrada con ID: " + branchId));
        return ResponseEntity.ok(clientRepository.findByTenantId(branch.getTenant().getId().toString()));
    }

    /**
     * Registra un nuevo cliente en el directorio maestro de la base de datos MySQL (RF-06).
     *
     * @param request Datos del cliente (documento, nombres, teléfono, etc.).
     * @return Cliente creado y persistido con status 201 Created.
     */
    @PostMapping
    @Transactional
    @Operation(summary = "Registrar nuevo cliente", description = "Persiste un nuevo cliente en la BD con validación de identidad (RF-06)")
    public ResponseEntity<Client> createCustomer(@RequestBody CreateClientDTO request) {
        String nombres = request.nombres();
        String apellidos = request.apellidos();
        if (apellidos == null || apellidos.isBlank()) {
            if (nombres != null && nombres.trim().contains(" ")) {
                String[] parts = nombres.trim().split(" ", 2);
                nombres = parts[0];
                apellidos = parts[1];
            } else {
                apellidos = "Cliente";
            }
        }

        TipoDocumento docTipo = TipoDocumento.DNI;
        if (request.tipoDocumento() != null) {
            try {
                docTipo = TipoDocumento.valueOf(request.tipoDocumento());
            } catch (Exception ignored) {}
        }

        if (request.numeroDocumento() == null || request.numeroDocumento().isBlank()) {
            throw new IllegalArgumentException("El número de documento es obligatorio.");
        }

        Long branchId = request.resolvedBranchId();
        Branch branch = (branchId != null ? branchRepository.findById(branchId).orElse(null) : null);
        if (branch == null) {
            branch = branchRepository.findAll().stream().findFirst()
                    .orElseThrow(() -> new com.igav.igav_project.Exception.ResourceNotFoundException(
                            "No hay sucursales registradas en el sistema."));
        }
        String tenantId = branch.getTenant().getId().toString();
        if (clientRepository.findByDocumentoIdentidadNumeroAndTenantId(
                request.numeroDocumento(), tenantId).isPresent()) {
            throw new IllegalArgumentException("Ya existe un cliente con ese documento en el tenant.");
        }

        String telStr = request.telefono() != null ? request.telefono().replaceAll("[\\s\\-\\(\\)]", "") : "+51999888777";
        if (!telStr.matches("^\\+?\\d{9,12}$")) {
            telStr = "+51999888777";
        }

        Client client = Client.create(
            tenantId,
            new DocumentoIdentidad(docTipo, request.numeroDocumento()),
            NombrePersona.natural(nombres != null ? nombres : "Cliente", apellidos),
            request.email() != null && !request.email().isBlank() ? request.email() : "cliente@gala.pe",
            telStr,
            ClientStatus.ACTIVE,
            null,
            null,
            new Address(
                request.direccion() != null ? request.direccion() : "San Isidro",
                "San Isidro", "Lima", "Perú", "15073", "Domicilio", "15073"
            ),
            null,
            "{}",
            AuditMetadata.create("SYSTEM")
        );

        Client saved = clientRepository.save(client);
        return new ResponseEntity<>(saved, HttpStatus.CREATED);
    }

    /**
     * Actualiza y persiste la ficha histórica de medidas corporales de un cliente en su metadata JSON.
     */
    @PatchMapping("/{id}/measurements")
    @Transactional
    @Operation(summary = "Guardar ficha de medidas del cliente", description = "Persiste las medidas corporales para reutilizarlas en futuras reservas")
    public ResponseEntity<Client> updateCustomerMeasurements(
            @PathVariable Long id,
            @RequestBody Map<String, Object> measurements
    ) {
        Client client = clientRepository.findById(id)
                .orElseThrow(() -> new com.igav.igav_project.Exception.ResourceNotFoundException(
                        "Cliente no encontrado con ID: " + id));

        Map<String, Object> metaMap = new LinkedHashMap<>();
        String existingMeta = client.getMetadata();
        if (existingMeta != null && !existingMeta.isBlank()) {
            try {
                metaMap = objectMapper.readValue(existingMeta, new TypeReference<>() {});
            } catch (Exception ignored) {
                metaMap = new LinkedHashMap<>();
            }
        }

        Map<String, Object> cleanMeasurements = new LinkedHashMap<>();
        if (measurements != null) {
            for (Map.Entry<String, Object> entry : measurements.entrySet()) {
                if (entry.getKey() != null && entry.getValue() != null) {
                    cleanMeasurements.put(entry.getKey(), entry.getValue());
                }
            }
        }
        cleanMeasurements.put("updatedAt", LocalDateTime.now().toString());
        metaMap.put("medidas", cleanMeasurements);

        try {
            client.setMetadata(objectMapper.writeValueAsString(metaMap));
        } catch (Exception ex) {
            throw new IllegalStateException("No se pudieron serializar las medidas del cliente.", ex);
        }

        return ResponseEntity.ok(clientRepository.save(client));
    }

    /**
     * Actualiza los datos personales de un cliente existente (Solo Administradores).
     */
    @PutMapping("/{id}")
    @Transactional
    @Operation(summary = "Actualizar cliente", description = "Modifica datos personales, documento, contacto o estado del cliente")
    public ResponseEntity<Client> updateCustomer(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        Client client = clientRepository.findById(id)
                .orElseThrow(() -> new com.igav.igav_project.Exception.ResourceNotFoundException(
                        "Cliente no encontrado con ID: " + id));

        String nombres = body.get("nombres") != null ? String.valueOf(body.get("nombres")).trim() : null;
        String apellidos = body.get("apellidos") != null ? String.valueOf(body.get("apellidos")).trim() : null;
        String nombreCompleto = body.get("nombreCompleto") != null ? String.valueOf(body.get("nombreCompleto")).trim() : null;

        if ((nombres == null || nombres.isBlank()) && nombreCompleto != null && !nombreCompleto.isBlank()) {
            String[] parts = nombreCompleto.split(" ", 2);
            nombres = parts[0];
            if (apellidos == null || apellidos.isBlank()) {
                apellidos = parts.length > 1 ? parts[1] : "Cliente";
            }
        }
        String finalNombres = (nombres != null && !nombres.isBlank())
                ? nombres
                : (client.getNombrePersona() != null ? client.getNombrePersona().nombres() : "Cliente");
        String finalApellidos = (apellidos != null && !apellidos.isBlank())
                ? apellidos
                : (client.getNombrePersona() != null && client.getNombrePersona().apellidos() != null
                        ? client.getNombrePersona().apellidos()
                        : "Cliente");
        client.setNombrePersona(NombrePersona.natural(finalNombres, finalApellidos));

        TipoDocumento currentDocTipo = client.getDocumentoIdentidad() != null
                ? client.getDocumentoIdentidad().tipo()
                : TipoDocumento.DNI;
        String currentDocNum = client.getDocumentoIdentidad() != null
                ? client.getDocumentoIdentidad().numero()
                : "";

        TipoDocumento nextDocTipo = currentDocTipo;
        if (body.get("tipoDocumento") != null) {
            try {
                nextDocTipo = TipoDocumento.valueOf(String.valueOf(body.get("tipoDocumento")).trim());
            } catch (Exception ignored) {
            }
        }
        String nextDocNum = body.get("numeroDocumento") != null
                ? String.valueOf(body.get("numeroDocumento")).trim()
                : currentDocNum;
        if (!nextDocNum.isBlank() && !nextDocNum.equalsIgnoreCase(currentDocNum)) {
            clientRepository.findByDocumentoIdentidadNumeroAndTenantId(nextDocNum, client.getTenantId())
                    .ifPresent(existing -> {
                        if (!existing.getId().equals(client.getId())) {
                            throw new IllegalArgumentException("Ya existe otro cliente con ese documento en la sede.");
                        }
                    });
            client.setDocumentoIdentidad(new DocumentoIdentidad(nextDocTipo, nextDocNum));
        } else if (nextDocTipo != currentDocTipo && !currentDocNum.isBlank()) {
            client.setDocumentoIdentidad(new DocumentoIdentidad(nextDocTipo, currentDocNum));
        }

        if (body.get("email") != null) {
            String email = String.valueOf(body.get("email")).trim();
            if (!email.isBlank()) {
                client.setEmail(email);
            }
        }

        if (body.get("telefono") != null) {
            String tel = String.valueOf(body.get("telefono")).replaceAll("[\\s\\-\\(\\)]", "");
            if (tel.matches("^\\+?\\d{9,12}$")) {
                client.setTelefono(tel);
            }
        }

        if (body.get("direccion") != null) {
            String dir = String.valueOf(body.get("direccion")).trim();
            if (!dir.isBlank()) {
                Address prev = client.getAddress();
                client.setAddress(new Address(
                        dir,
                        prev != null && prev.distrito() != null ? prev.distrito() : "San Isidro",
                        prev != null && prev.departamento() != null ? prev.departamento() : "Lima",
                        prev != null && prev.pais() != null ? prev.pais() : "Perú",
                        prev != null && prev.codigoPostal() != null ? prev.codigoPostal() : "15073",
                        prev != null && prev.referencia() != null ? prev.referencia() : "Domicilio",
                        prev != null && prev.zipCode() != null ? prev.zipCode() : "15073"
                ));
            }
        }

        if (body.get("activo") instanceof Boolean activeFlag) {
            client.setClientStatus(activeFlag ? ClientStatus.ACTIVE : ClientStatus.INACTIVE);
        }

        return ResponseEntity.ok(clientRepository.save(client));
    }

    /**
     * Elimina un cliente sin contratos o lo marca como INACTIVE si tiene historial.
     */
    @DeleteMapping("/{id}")
    @Transactional
    @Operation(summary = "Eliminar o inactivar cliente", description = "Elimina el cliente si no tiene historial; en caso contrario lo marca como INACTIVE")
    public ResponseEntity<Map<String, Object>> deleteCustomer(@PathVariable Long id) {
        Client client = clientRepository.findById(id)
                .orElseThrow(() -> new com.igav.igav_project.Exception.ResourceNotFoundException(
                        "Cliente no encontrado con ID: " + id));

        boolean hasHistory = !client.getRentals().isEmpty()
                || !client.getReservations().isEmpty()
                || !client.getSales().isEmpty();

        if (hasHistory) {
            client.setClientStatus(ClientStatus.INACTIVE);
            Client saved = clientRepository.save(client);
            Map<String, Object> response = new LinkedHashMap<>();
            response.put("deleted", false);
            response.put("deactivated", true);
            response.put("id", saved.getId());
            response.put("message", "El cliente tiene historial de contratos; se marcó como Inactivo para preservar la auditoría.");
            response.put("customer", saved);
            return ResponseEntity.ok(response);
        }

        clientRepository.delete(client);
        clientRepository.flush();
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("deleted", true);
        response.put("deactivated", false);
        response.put("id", id);
        response.put("message", "Cliente eliminado permanentemente del directorio.");
        return ResponseEntity.ok(response);
    }
}
