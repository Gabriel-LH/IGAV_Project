package com.igav.igav_project.Controller;

import com.igav.igav_project.DTO.AuthResponseDTO;
import com.igav.igav_project.DTO.LoginRequestDTO;
import com.igav.igav_project.Model.Entity.Organization.Branch.Branch;
import com.igav.igav_project.Model.Entity.User.GlobalRole;
import com.igav.igav_project.Model.Entity.User.StatusUser;
import com.igav.igav_project.Model.Entity.User.User;
import com.igav.igav_project.Monitoring.IgavMetricsService;
import com.igav.igav_project.Repository.UserRepository;
import com.igav.igav_project.Security.JwtTokenProvider;
import com.igav.igav_project.Security.LoginAttemptService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * Controlador REST para autenticación y emisión de tokens JSON Web Token (JWT) en IGAV SaaS (RF-02).
 * Provee inicio de sesión para administradores de sede, asesores de gala y personal de tintorería/sastrería.
 *
 * @author IGAV Development Team
 * @version 1.0.0
 */
@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Autenticación & Seguridad JWT", description = "Endpoints para inicio de sesión y gestión de credenciales seguras (RF-02)")
public class AuthController {

    private final UserRepository userRepository;
    private final JwtTokenProvider jwtTokenProvider;
    private final PasswordEncoder passwordEncoder;
    private final LoginAttemptService loginAttemptService;

    @Autowired(required = false)
    private IgavMetricsService metricsService;

    public AuthController(
            UserRepository userRepository,
            JwtTokenProvider jwtTokenProvider,
            PasswordEncoder passwordEncoder,
            LoginAttemptService loginAttemptService
    ) {
        this.userRepository = userRepository;
        this.jwtTokenProvider = jwtTokenProvider;
        this.passwordEncoder = passwordEncoder;
        this.loginAttemptService = loginAttemptService;
    }

    /**
     * Endpoint para autenticar usuarios mediante credenciales y emitir token Bearer JWT.
     *
     * @param request Credenciales del usuario (email o username y contraseña).
     * @return DTO con token JWT firmado y perfil del usuario autenticado.
     */
    @PostMapping("/login")
    @Transactional(readOnly = true)
    @Operation(summary = "Iniciar sesión (Obtener JWT)", description = "Valida credenciales y genera un token JWT firmado de 24 horas para llamadas API seguras")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Autenticación exitosa y token generado"),
            @ApiResponse(responseCode = "401", description = "Credenciales incorrectas o usuario inexistente"),
            @ApiResponse(responseCode = "403", description = "Usuario suspendido o inactivo"),
            @ApiResponse(responseCode = "429", description = "Cuenta bloqueada temporalmente por demasiados intentos fallidos")
    })
    public ResponseEntity<?> login(@RequestBody LoginRequestDTO request, HttpServletRequest httpRequest) {
        String usernameOrEmail = request.username() != null ? request.username().trim() : "";
        String password = request.password() != null ? request.password().trim() : "";

        if (usernameOrEmail.isEmpty() || password.isEmpty()) {
            if (metricsService != null) {
                metricsService.recordAuthAttempt(false);
            }
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of(
                    "error", "Credenciales incompletas",
                    "message", "Debe ingresar usuario/email y contraseña"
            ));
        }

        String attemptKey = resolveClientIp(httpRequest) + ":" + usernameOrEmail.toLowerCase(Locale.ROOT);
        if (loginAttemptService.isBlocked(attemptKey)) {
            if (metricsService != null) {
                metricsService.recordAuthAttempt(false);
            }
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).body(Map.of(
                    "error", "Bloqueo temporal por seguridad",
                    "message", "Demasiados intentos fallidos. Por seguridad, espera 15 minutos antes de volver a intentar."
            ));
        }

        // Buscar usuario en base de datos por correo o username exacto
        Optional<User> userOpt = userRepository.findByEmailEmailIgnoreCase(usernameOrEmail);
        if (userOpt.isEmpty()) {
            userOpt = userRepository.findByUsernameIgnoreCase(usernameOrEmail);
        }

        if (userOpt.isPresent()) {
            User user = userOpt.get();

            if (user.getStatusUser() != StatusUser.ACTIVO) {
                if (metricsService != null) {
                    metricsService.recordAuthAttempt(false);
                }
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
                        "error", "Cuenta suspendida",
                        "message", "Tu cuenta está suspendida. Contacta al administrador."
                ));
            }

            if (user.getPasswordHash() == null || user.getPasswordHash().isBlank()
                    || !passwordEncoder.matches(password, user.getPasswordHash())) {
                loginAttemptService.recordFailure(attemptKey);
                if (metricsService != null) {
                    metricsService.recordAuthAttempt(false);
                }
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                        "error", "Acceso denegado",
                        "message", "Usuario o contraseña incorrectos."
                ));
            }

            loginAttemptService.recordSuccess(attemptKey);
            AuthResponseDTO response = buildAuthResponse(user);
            if (metricsService != null) {
                metricsService.recordAuthAttempt(true);
            }
            return ResponseEntity.ok(response);
        }

        loginAttemptService.recordFailure(attemptKey);
        if (metricsService != null) {
            metricsService.recordAuthAttempt(false);
        }
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                "error", "Acceso denegado",
                "message", "Usuario o contraseña inválidos."
        ));
    }

    private String resolveClientIp(HttpServletRequest request) {
        if (request == null) {
            return "unknown";
        }
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }

    /**
     * Activa la cuenta de un usuario en su primer ingreso reemplazando su contraseña temporal.
     *
     * @param authHeader Cabecera Authorization: Bearer <token>.
     * @param body Mapa con currentPassword (opcional) y newPassword (obligatorio, >= 6 caracteres).
     * @return Nuevo AuthResponseDTO con token actualizado y mustChangePassword = false.
     */
    @PostMapping("/activate-password")
    @Transactional
    @Operation(summary = "Activar cuenta y cambiar contraseña inicial", description = "Actualiza la contraseña temporal tras el primer inicio de sesión")
    public ResponseEntity<?> activatePassword(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestBody Map<String, String> body
    ) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "error", "No autorizado",
                    "message", "Sesión expirada o sin token de autorización."
            ));
        }

        String token = authHeader.substring(7);
        if (!jwtTokenProvider.validateToken(token)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "error", "Token inválido",
                    "message", "El token de activación es inválido o ha expirado."
            ));
        }

        String email = jwtTokenProvider.getEmailFromToken(token);
        User user = userRepository.findByEmailEmailIgnoreCase(email)
                .orElse(null);
        if (user == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
                    "error", "Usuario no encontrado",
                    "message", "No se encontró el usuario asociado al token."
            ));
        }

        String currentPassword = body.get("currentPassword") != null ? body.get("currentPassword").trim() : "";
        String newPassword = body.get("newPassword") != null ? body.get("newPassword").trim() : "";

        if (newPassword.length() < 6) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of(
                    "error", "Contraseña débil",
                    "message", "La nueva contraseña debe tener al menos 6 caracteres."
            ));
        }

        if (!currentPassword.isBlank() && user.getPasswordHash() != null && !user.getPasswordHash().isBlank()) {
            if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                        "error", "Contraseña actual incorrecta",
                        "message", "La contraseña temporal ingresada no coincide."
                ));
            }
        }

        if (user.getPasswordHash() != null && !user.getPasswordHash().isBlank()
                && passwordEncoder.matches(newPassword, user.getPasswordHash())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of(
                    "error", "Contraseña repetida",
                    "message", "La nueva contraseña debe ser diferente a la contraseña temporal."
            ));
        }

        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setMustChangePassword(false);
        user.verifyEmail(email);
        User saved = userRepository.save(user);

        return ResponseEntity.ok(buildAuthResponse(saved));
    }

    private AuthResponseDTO buildAuthResponse(User user) {
        String roleName = (user.getUiRole() != null && !user.getUiRole().isBlank())
                ? user.getUiRole()
                : (user.getGlobalRole() != null ? user.getGlobalRole().name() : GlobalRole.USER.name());
        Branch primaryBranch = user.getBranches() == null
                ? null
                : user.getBranches().stream().findFirst().orElse(null);
        Long branchId = primaryBranch != null ? primaryBranch.getId() : 1L;
        String branchName = primaryBranch != null ? primaryBranch.getName() : "Sede Central";
        String fullName = ((user.getNombres() != null ? user.getNombres() : "")
                + " " + (user.getApellidos() != null ? user.getApellidos() : "")).trim();
        String email = user.getEmail() != null ? user.getEmail().email() : "";

        String token = jwtTokenProvider.generateToken(
                email,
                roleName,
                branchId,
                fullName
        );

        return new AuthResponseDTO(
                token,
                "Bearer",
                email,
                fullName,
                roleName,
                branchId,
                branchName,
                86400000L,
                user.isMustChangePassword()
        );
    }

    /**
     * Endpoint para consultar el perfil del usuario actual a partir de su token JWT.
     *
     * @param authHeader Cabecera Authorization: Bearer <token>.
     * @return Claims y perfil del usuario actual.
     */
    @GetMapping("/me")
    @Transactional(readOnly = true)
    @Operation(summary = "Obtener perfil del token actual", description = "Valida el token recibido en la cabecera Authorization y devuelve los claims del usuario activo")
    public ResponseEntity<?> getCurrentUser(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Falta cabecera Authorization Bearer"));
        }

        String token = authHeader.substring(7);
        if (!jwtTokenProvider.validateToken(token)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Token inválido o expirado"));
        }

        String email = jwtTokenProvider.getEmailFromToken(token);
        Optional<User> userOpt = userRepository.findByEmailEmailIgnoreCase(email);
        if (userOpt.isEmpty() || userOpt.get().getStatusUser() != StatusUser.ACTIVO) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Usuario no existe o está inactivo"));
        }

        Map<String, Object> claims = jwtTokenProvider.getClaims(token);
        return ResponseEntity.ok(claims);
    }
}
