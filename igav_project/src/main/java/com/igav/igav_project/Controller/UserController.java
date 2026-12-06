package com.igav.igav_project.Controller;

import com.igav.igav_project.DTO.CreateUserDTO;
import com.igav.igav_project.DTO.UpdateUserDTO;
import com.igav.igav_project.Exception.ResourceNotFoundException;
import com.igav.igav_project.Model.Entity.Organization.Branch.Branch;
import com.igav.igav_project.Model.Entity.User.GlobalRole;
import com.igav.igav_project.Model.Entity.User.StatusUser;
import com.igav.igav_project.Model.Entity.User.User;
import com.igav.igav_project.Model.Shared.ValueObjects.Address;
import com.igav.igav_project.Model.Shared.ValueObjects.DocumentoIdentidad;
import com.igav.igav_project.Model.Shared.ValueObjects.Email;
import com.igav.igav_project.Model.Shared.ValueObjects.Telefono;
import com.igav.igav_project.Model.Shared.ValueObjects.TipoDocumento;
import com.igav.igav_project.Repository.BranchRepository;
import com.igav.igav_project.Repository.UserRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Controlador REST para la gestión y consulta de usuarios del sistema y asignación de roles (RF-02).
 *
 * @author IGAV Development Team
 * @version 1.0.0
 */
@RestController
@RequestMapping("/api/v1/users")
@Tag(name = "Gestión de Usuarios & Roles", description = "Endpoints para administración de usuarios y permisos (RF-02)")
public class UserController {

    private final UserRepository userRepository;
    private final BranchRepository storeRepository;
    private final PasswordEncoder passwordEncoder;

    /**
     * Constructor para la inyección de repositorios y codificador de contraseñas.
     *
     * @param userRepository Repositorio JPA de {@link User}.
     * @param storeRepository Repositorio JPA de {@link Branch}.
     * @param passwordEncoder Codificador BCrypt para contraseñas.
     */
    public UserController(UserRepository userRepository, BranchRepository storeRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.storeRepository = storeRepository;
        this.passwordEncoder = passwordEncoder;
    }

    /**
     * Obtiene la nómina completa de usuarios del sistema con sus respectivos roles y estados.
     *
     * @return Lista de usuarios del sistema.
     */
    @GetMapping
    @Transactional(readOnly = true)
    @Operation(summary = "Listar usuarios", description = "Obtiene todos los usuarios del sistema")
    public ResponseEntity<List<Map<String, Object>>> getAllUsers() {
        List<Map<String, Object>> result = userRepository.findAll().stream()
                .map(this::toFrontendUser)
                .toList();
        return ResponseEntity.ok(result);
    }

    /**
     * Obtiene los usuarios pertenecientes al personal de una sede o tienda específica.
     *
     * @param branchId Identificador de la tienda.
     * @return Lista de usuarios asignados a la tienda.
     */
    @GetMapping("/branch/{branchId}")
    @Transactional(readOnly = true)
    @Operation(summary = "Listar usuarios por sucursal", description = "Obtiene los usuarios asignados a la sucursal indicada")
    public ResponseEntity<List<Map<String, Object>>> getUsersByBranch(@PathVariable Long branchId) {
        List<Map<String, Object>> result = userRepository.findByBranchesId(branchId).stream()
                .map(this::toFrontendUser)
                .toList();
        return ResponseEntity.ok(result);
    }

    /**
     * Registra un nuevo usuario del sistema o miembro de personal en la base de datos (RF-02).
     *
     * @param request Datos del nuevo usuario.
     * @return Usuario creado con status 201 Created.
     */
    @PostMapping
    @Transactional
    @Operation(summary = "Crear nuevo usuario", description = "Persiste un nuevo usuario con contraseña cifrada, rol y estado de activación (RF-02)")
    public ResponseEntity<Map<String, Object>> createUser(@RequestBody CreateUserDTO request) {
        String rawEmail = request.email() != null ? request.email().trim().toLowerCase(Locale.ROOT) : "";
        if (rawEmail.isBlank() || !rawEmail.contains("@")) {
            throw new IllegalArgumentException("Debe ingresar un correo electrónico válido.");
        }

        String rawNames = request.nombres() != null ? request.nombres().trim() : "";
        if (rawNames.isBlank()) {
            throw new IllegalArgumentException("El nombre del usuario es obligatorio.");
        }

        String nombres = rawNames;
        String apellidos = request.apellidos() != null ? request.apellidos().trim() : "";
        if (apellidos.isBlank()) {
            if (nombres.contains(" ")) {
                String[] parts = nombres.split("\\s+", 2);
                nombres = parts[0];
                apellidos = parts[1];
            } else {
                apellidos = "IGAV";
            }
        }

        String rawUsername = request.username() != null ? request.username().trim().toLowerCase(Locale.ROOT) : "";
        String username = !rawUsername.isBlank()
                ? rawUsername
                : rawEmail.substring(0, rawEmail.indexOf('@'));

        if (userRepository.findByEmailEmailIgnoreCase(rawEmail).isPresent()) {
            throw new IllegalArgumentException("Ya existe un usuario registrado con el correo: " + rawEmail);
        }
        if (userRepository.findByUsernameIgnoreCase(username).isPresent()) {
            throw new IllegalArgumentException("El nombre de usuario '" + username + "' ya está en uso.");
        }

        String rawPassword = request.password() != null ? request.password().trim() : "";
        if (!rawPassword.isBlank() && rawPassword.length() < 6) {
            throw new IllegalArgumentException("La contraseña debe tener al menos 6 caracteres.");
        }
        String effectivePassword = rawPassword.isBlank() ? "Igav2026!" : rawPassword;
        boolean requireChange = request.requirePasswordChange() != null ? request.requirePasswordChange() : true;

        String uiRole = (request.rol() != null && !request.rol().isBlank())
                ? request.rol().trim().toUpperCase(Locale.ROOT)
                : "VENDEDOR";
        GlobalRole role = (uiRole.equals("ADMIN_SAAS") || uiRole.equals("SUPER_ADMIN"))
                ? GlobalRole.SUPER_ADMIN
                : GlobalRole.USER;

        Branch branch = null;
        if (request.storeId() != null) {
            branch = storeRepository.findById(request.storeId()).orElse(null);
        }
        if (branch == null) {
            branch = storeRepository.findAll().stream().findFirst()
                    .orElseThrow(() -> new IllegalArgumentException("No existe ninguna sucursal configurada para asignar al usuario."));
        }

        String numDoc = request.numeroDocumento() != null ? request.numeroDocumento().trim() : "";
        if (numDoc.isBlank()) {
            numDoc = String.valueOf(ThreadLocalRandom.current().nextInt(10000000, 99999999));
        }

        TipoDocumento docTipo = TipoDocumento.DNI;
        if (request.tipoDocumento() != null) {
            try {
                docTipo = TipoDocumento.valueOf(request.tipoDocumento());
            } catch (Exception ignored) {}
        }

        String telStr = request.telefono() != null ? request.telefono().replaceAll("[\\s\\-\\(\\)]", "") : "+51999888777";
        if (!telStr.matches("^\\+?\\d{9,12}$")) {
            telStr = "+51999888777";
        }

        User user = User.create(
            nombres,
            apellidos,
            new Email(rawEmail),
            new DocumentoIdentidad(docTipo, numDoc),
            "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=200",
            new Telefono(telStr),
            role,
            new Address("Av. Conquistadores 780", "San Isidro", "Lima", "Perú", "15073", "Oficina", "15073"),
            "SYSTEM"
        );
        user.setUsername(username);
        user.setUiRole(uiRole);
        user.setPasswordHash(passwordEncoder.encode(effectivePassword));
        user.setMustChangePassword(requireChange);
        if (!requireChange) {
            user.verifyEmail("SYSTEM");
        }
        user.setBranches(new HashSet<>(Set.of(branch)));

        User saved = userRepository.save(user);
        return new ResponseEntity<>(toFrontendUser(saved), HttpStatus.CREATED);
    }

    /**
     * Actualiza los datos de perfil, rol y sede asignada de un usuario existente.
     */
    @PutMapping("/{id}")
    @Transactional
    @Operation(summary = "Actualizar usuario", description = "Edita nombre, username, correo, rol y sede asignada de un usuario")
    public ResponseEntity<Map<String, Object>> updateUser(
            @PathVariable Long id,
            @RequestBody UpdateUserDTO request
    ) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Usuario no encontrado con ID: " + id));

        String rawEmail = request.email() != null ? request.email().trim().toLowerCase(Locale.ROOT) : "";
        if (rawEmail.isBlank() || !rawEmail.contains("@")) {
            throw new IllegalArgumentException("Debe ingresar un correo electrónico válido.");
        }

        String rawNames = request.nombres() != null ? request.nombres().trim() : "";
        if (rawNames.isBlank()) {
            throw new IllegalArgumentException("El nombre del usuario es obligatorio.");
        }

        String nombres = rawNames;
        String apellidos = request.apellidos() != null ? request.apellidos().trim() : "";
        if (apellidos.isBlank()) {
            if (nombres.contains(" ")) {
                String[] parts = nombres.split("\\s+", 2);
                nombres = parts[0];
                apellidos = parts[1];
            } else {
                apellidos = "IGAV";
            }
        }

        String rawUsername = request.username() != null ? request.username().trim().toLowerCase(Locale.ROOT) : "";
        String username = !rawUsername.isBlank()
                ? rawUsername
                : rawEmail.substring(0, rawEmail.indexOf('@'));

        Optional<User> byEmail = userRepository.findByEmailEmailIgnoreCase(rawEmail);
        if (byEmail.isPresent() && !byEmail.get().getId().equals(id)) {
            throw new IllegalArgumentException("Ya existe otro usuario registrado con el correo: " + rawEmail);
        }

        Optional<User> byUsername = userRepository.findByUsernameIgnoreCase(username);
        if (byUsername.isPresent() && !byUsername.get().getId().equals(id)) {
            throw new IllegalArgumentException("El nombre de usuario '" + username + "' ya está en uso.");
        }

        String uiRole = (request.rol() != null && !request.rol().isBlank())
                ? request.rol().trim().toUpperCase(Locale.ROOT)
                : (user.getUiRole() != null ? user.getUiRole() : "VENDEDOR");
        GlobalRole role = (uiRole.equals("ADMIN_SAAS") || uiRole.equals("SUPER_ADMIN"))
                ? GlobalRole.SUPER_ADMIN
                : GlobalRole.USER;

        user.setNombres(nombres);
        user.setApellidos(apellidos);
        user.setUsername(username);
        user.setEmail(new Email(rawEmail));
        user.setUiRole(uiRole);
        user.setGlobalRole(role);

        if (request.storeId() != null) {
            storeRepository.findById(request.storeId()).ifPresent(b -> user.setBranches(new HashSet<>(Set.of(b))));
        }

        User saved = userRepository.save(user);
        return ResponseEntity.ok(toFrontendUser(saved));
    }

    /**
     * Restablece la contraseña de un usuario desde el Maestro de Usuarios (administrador).
     */
    @PatchMapping("/{id}/password")
    @Transactional
    @Operation(summary = "Restablecer contraseña de usuario", description = "Asigna una nueva contraseña cifrada con BCrypt y opcionalmente exige cambio en el primer ingreso")
    public ResponseEntity<Map<String, Object>> resetUserPassword(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Usuario no encontrado con ID: " + id));

        Object rawPwdObj = body.get("newPassword");
        String newPassword = rawPwdObj != null ? String.valueOf(rawPwdObj).trim() : "";
        if (newPassword.length() < 6) {
            throw new IllegalArgumentException("La nueva contraseña debe tener al menos 6 caracteres.");
        }

        boolean requireChange = body.get("requirePasswordChange") instanceof Boolean b ? b : true;

        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setMustChangePassword(requireChange);
        User saved = userRepository.save(user);
        return ResponseEntity.ok(toFrontendUser(saved));
    }

    /**
     * Alterna el estado activo / inactivo de un usuario.
     *
     * @param id ID del usuario.
     * @return Usuario con estado actualizado.
     */
    @PatchMapping("/{id}/toggle-status")
    @Transactional
    @Operation(summary = "Cambiar estado de usuario", description = "Alterna el estado ACTIVO/INACTIVO del personal")
    public ResponseEntity<Map<String, Object>> toggleUserStatus(@PathVariable Long id) {
        User user = userRepository.findById(id)
            .orElseThrow(() -> new RuntimeException("Usuario no encontrado con ID: " + id));
        if (user.getStatusUser() == StatusUser.ACTIVO) {
            user.markAsInactive("SYSTEM");
        } else {
            user.markAsActive("SYSTEM");
        }
        User saved = userRepository.save(user);
        return ResponseEntity.ok(toFrontendUser(saved));
    }

    private Map<String, Object> toFrontendUser(User user) {
        Branch primaryBranch = user.getBranches() != null
                ? user.getBranches().stream().findFirst().orElse(null)
                : null;
        String emailStr = user.getEmail() != null ? user.getEmail().email() : "";
        String username = (user.getUsername() != null && !user.getUsername().isBlank())
                ? user.getUsername()
                : (emailStr.contains("@") ? emailStr.substring(0, emailStr.indexOf('@')) : "user_" + user.getId());
        String rol = (user.getUiRole() != null && !user.getUiRole().isBlank())
                ? user.getUiRole()
                : (user.getGlobalRole() != null ? user.getGlobalRole().name() : "VENDEDOR");
        String nombres = user.getNombres() != null ? user.getNombres() : "";
        String apellidos = user.getApellidos() != null ? user.getApellidos() : "";
        String nombreCompleto = (nombres + " " + apellidos).trim();

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", user.getId());
        map.put("username", username);
        map.put("nombres", nombres);
        map.put("apellidos", apellidos);
        map.put("nombreCompleto", nombreCompleto);
        map.put("email", emailStr);
        map.put("rol", rol);
        map.put("globalRole", user.getGlobalRole() != null ? user.getGlobalRole().name() : "USER");
        map.put("storeId", primaryBranch != null ? primaryBranch.getId() : 1L);
        map.put("storeNombre", primaryBranch != null ? primaryBranch.getName() : "Sede Central");
        map.put("activo", user.getStatusUser() == StatusUser.ACTIVO);
        map.put("statusUser", user.getStatusUser() != null ? user.getStatusUser().name() : "ACTIVO");
        map.put("mustChangePassword", user.isMustChangePassword());
        return map;
    }
}
