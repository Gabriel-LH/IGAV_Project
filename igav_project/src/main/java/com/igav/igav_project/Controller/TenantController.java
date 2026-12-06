package com.igav.igav_project.Controller;

import com.igav.igav_project.DTO.CreateTenantRequestDTO;
import com.igav.igav_project.DTO.TenantOnboardingResponseDTO;
import com.igav.igav_project.DTO.TenantResponseDTO;
import com.igav.igav_project.Service.TenantService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Controlador REST para el onboarding y consulta de tenants (RF-01).
 *
 * @author IGAV Development Team
 */
@RestController
@RequestMapping("/api/v1/tenants")
@Tag(name = "Tenants", description = "Onboarding y consulta de tenants del SaaS")
public class TenantController {

    private final TenantService tenantService;

    public TenantController(TenantService tenantService) {
        this.tenantService = tenantService;
    }

    /**
     * Crea un tenant junto con su usuario propietario y, opcionalmente,
     * su primera sucursal en una sola operación.
     *
     * @param request Datos del tenant, propietario y sucursal inicial.
     * @return DTO con los IDs creados.
     */
    @PostMapping
    @Operation(summary = "Crear tenant con usuario propietario",
            description = "Registra un nuevo tenant, su usuario dueño y opcionalmente su primera sucursal")
    public ResponseEntity<TenantOnboardingResponseDTO> createTenant(
            @RequestBody CreateTenantRequestDTO request) {
        return new ResponseEntity<>(tenantService.createTenantWithOwner(request), HttpStatus.CREATED);
    }

    /**
     * Lista todos los tenants registrados en la plataforma.
     *
     * @return Lista de tenants.
     */
    @GetMapping
    @Operation(summary = "Listar tenants", description = "Obtiene el listado de tenants registrados")
    public ResponseEntity<List<TenantResponseDTO>> getAllTenants() {
        return ResponseEntity.ok(tenantService.getAllTenants());
    }

    /**
     * Obtiene el detalle de un tenant por ID.
     *
     * @param tenantId ID del tenant.
     * @return DTO del tenant.
     */
    @GetMapping("/{tenantId}")
    @Operation(summary = "Consultar tenant", description = "Obtiene el detalle de un tenant por ID")
    public ResponseEntity<TenantResponseDTO> getTenant(@PathVariable Long tenantId) {
        return ResponseEntity.ok(tenantService.getTenant(tenantId));
    }
}
