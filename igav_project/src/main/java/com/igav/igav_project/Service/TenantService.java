package com.igav.igav_project.Service;

import com.igav.igav_project.DTO.CreateTenantRequestDTO;
import com.igav.igav_project.DTO.TenantOnboardingResponseDTO;
import com.igav.igav_project.DTO.TenantResponseDTO;
import com.igav.igav_project.Exception.ResourceNotFoundException;
import com.igav.igav_project.Model.Entity.Organization.Branch.Branch;
import com.igav.igav_project.Model.Entity.Organization.Branch.BranchStatus;
import com.igav.igav_project.Model.Entity.Organization.Tenant.Tenant;
import com.igav.igav_project.Model.Entity.Organization.Tenant.TenantStatus;
import com.igav.igav_project.Model.Entity.User.GlobalRole;
import com.igav.igav_project.Model.Entity.User.User;
import com.igav.igav_project.Model.Shared.ValueObjects.Address;
import com.igav.igav_project.Model.Shared.ValueObjects.AuditMetadata;
import com.igav.igav_project.Model.Shared.ValueObjects.DocumentoIdentidad;
import com.igav.igav_project.Model.Shared.ValueObjects.Email;
import com.igav.igav_project.Model.Shared.ValueObjects.Telefono;
import com.igav.igav_project.Model.Shared.ValueObjects.TipoDocumento;
import com.igav.igav_project.Repository.BranchRepository;
import com.igav.igav_project.Repository.TenantRepository;
import com.igav.igav_project.Repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;

/**
 * Servicio de onboarding de tenants: crea el tenant, su usuario propietario
 * y opcionalmente su primera sucursal en una sola transacción.
 *
 * @author IGAV Development Team
 */
@Service
public class TenantService {

    private final TenantRepository tenantRepository;
    private final BranchRepository branchRepository;
    private final UserRepository userRepository;

    public TenantService(
            TenantRepository tenantRepository,
            BranchRepository branchRepository,
            UserRepository userRepository) {
        this.tenantRepository = tenantRepository;
        this.branchRepository = branchRepository;
        this.userRepository = userRepository;
    }

    /**
     * Crea un tenant junto con su usuario propietario y, si se informan datos de
     * sucursal, la primera sucursal asignada al usuario.
     *
     * @param request Datos del tenant, del propietario y de la sucursal inicial.
     * @return DTO con los IDs creados.
     */
    @Transactional
    public TenantOnboardingResponseDTO createTenantWithOwner(CreateTenantRequestDTO request) {
        if (request == null) {
            throw new IllegalArgumentException("La solicitud de creación es obligatoria.");
        }
        validateTenantData(request);
        validateOwnerData(request);

        String slug = resolveUniqueSlug(request.slug(), request.nombre());
        DocumentoIdentidad ruc = new DocumentoIdentidad(TipoDocumento.RUC, request.ruc().trim());
        if (tenantRepository.findByDocumentoIdentidadNumero(ruc.numero()).isPresent()) {
            throw new IllegalArgumentException("Ya existe un tenant registrado con ese RUC.");
        }

        Email ownerEmail = new Email(request.ownerEmail());
        if (userRepository.findByEmailEmail(ownerEmail.email()).isPresent()) {
            throw new IllegalArgumentException("Ya existe un usuario registrado con ese email.");
        }

        TipoDocumento ownerDocType = TipoDocumento.DNI;
        if (request.ownerTipoDocumento() != null && !request.ownerTipoDocumento().isBlank()) {
            try {
                ownerDocType = TipoDocumento.valueOf(request.ownerTipoDocumento().trim());
            } catch (IllegalArgumentException exception) {
                throw new IllegalArgumentException(
                        "Tipo de documento no válido: " + request.ownerTipoDocumento());
            }
        }

        Tenant tenant = Tenant.builder()
                .nombre(request.nombre().trim())
                .slug(slug)
                .ownerId(ownerEmail.email())
                .razonSocial(request.razonSocial().trim())
                .documentoIdentidad(ruc)
                .tenantConfig("{}")
                .tenantStatus(TenantStatus.ACTIVO)
                .auditMetadata(AuditMetadata.create("SYSTEM"))
                .build();
        tenant = tenantRepository.save(tenant);

        Branch branch = null;
        if (request.branch() != null) {
            branch = createInitialBranch(tenant, request.branch(), ownerEmail, request.ownerTelefono());
        }

        Telefono ownerPhone = hasText(request.ownerTelefono())
                ? new Telefono(request.ownerTelefono())
                : null;
        User owner = User.create(
                request.ownerNombres().trim(),
                request.ownerApellidos() != null && !request.ownerApellidos().isBlank()
                        ? request.ownerApellidos().trim()
                        : "Propietario",
                ownerEmail,
                new DocumentoIdentidad(ownerDocType, request.ownerNumeroDocumento().trim()),
                null,
                ownerPhone,
                GlobalRole.USER,
                null,
                "SYSTEM");
        if (branch != null) {
            owner.setBranches(Set.of(branch));
        }
        owner = userRepository.save(owner);

        return new TenantOnboardingResponseDTO(
                tenant.getId(),
                tenant.getNombre(),
                tenant.getSlug(),
                tenant.getRazonSocial(),
                ruc.numero(),
                tenant.getTenantStatus(),
                owner.getId(),
                ownerEmail.email(),
                branch != null ? branch.getId() : null);
    }

    @Transactional(readOnly = true)
    public List<TenantResponseDTO> getAllTenants() {
        return tenantRepository.findAll().stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public TenantResponseDTO getTenant(Long tenantId) {
        return toResponse(tenantRepository.findById(tenantId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Tenant no encontrado con ID: " + tenantId)));
    }

    private Branch createInitialBranch(
            Tenant tenant,
            CreateTenantRequestDTO.TenantBranchRequestDTO branchRequest,
            Email ownerEmail,
            String ownerTelefono) {
        if (branchRequest.name() == null || branchRequest.name().isBlank()) {
            throw new IllegalArgumentException("El nombre de la sucursal es obligatorio.");
        }
        String city = branchRequest.ciudad() != null ? branchRequest.ciudad() : "";
        String emailValue = hasText(branchRequest.email()) ? branchRequest.email() : ownerEmail.email();
        String phoneValue = hasText(branchRequest.telefono())
                ? branchRequest.telefono()
                : hasText(ownerTelefono) ? ownerTelefono : "+51999888777";
        return branchRepository.save(Branch.builder()
                .tenant(tenant)
                .code(hasText(branchRequest.code()) ? branchRequest.code().trim() : "001")
                .name(branchRequest.name().trim())
                .timezone(hasText(branchRequest.timezone()) ? branchRequest.timezone() : "America/Lima")
                .address(new Address(
                        hasText(branchRequest.direccion()) ? branchRequest.direccion() : "",
                        city, city, "Perú", "", "", ""))
                .email(new Email(emailValue))
                .telefono(new Telefono(phoneValue))
                .isPrimary(true)
                .status(BranchStatus.ACTIVO)
                .auditMetadata(AuditMetadata.create("SYSTEM"))
                .build());
    }

    private void validateTenantData(CreateTenantRequestDTO request) {
        if (!hasText(request.nombre()) || !hasText(request.razonSocial()) || !hasText(request.ruc())) {
            throw new IllegalArgumentException("Nombre, razón social y RUC del tenant son obligatorios.");
        }
    }

    private void validateOwnerData(CreateTenantRequestDTO request) {
        if (!hasText(request.ownerNombres()) || !hasText(request.ownerEmail())
                || !hasText(request.ownerNumeroDocumento())) {
            throw new IllegalArgumentException(
                    "Nombres, email y número de documento del propietario son obligatorios.");
        }
    }

    private String resolveUniqueSlug(String requestedSlug, String nombre) {
        String base = hasText(requestedSlug)
                ? requestedSlug.trim().toLowerCase()
                : nombre.trim().toLowerCase()
                        .replaceAll("[^a-z0-9]+", "-")
                        .replaceAll("^-+|-+$", "");
        if (base.isBlank()) {
            base = "tenant";
        }
        String candidate = base;
        int suffix = 2;
        while (tenantRepository.findBySlug(candidate).isPresent()) {
            candidate = base + "-" + suffix++;
        }
        return candidate;
    }

    private TenantResponseDTO toResponse(Tenant tenant) {
        return new TenantResponseDTO(
                tenant.getId(),
                tenant.getNombre(),
                tenant.getSlug(),
                tenant.getRazonSocial(),
                tenant.getDocumentoIdentidad() != null ? tenant.getDocumentoIdentidad().numero() : null,
                tenant.getTenantStatus());
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
