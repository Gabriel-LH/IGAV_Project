package com.igav.igav_project.Config;

import com.igav.igav_project.Security.JwtAuthenticationFilter;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

/**
 * Configuración de seguridad Spring Security para autenticación JWT sin estado (Stateless),
 * soporte CORS para Next.js y libre acceso a Swagger UI y endpoints de autenticación.
 *
 * @author IGAV Development Team
 * @version 1.0.0
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .headers(headers -> headers
                .frameOptions(frame -> frame.sameOrigin())
                .contentTypeOptions(Customizer.withDefaults())
                .referrerPolicy(ref -> ref.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER))
                .permissionsPolicyHeader(perm -> perm.policy("geolocation=(), microphone=(), camera=()"))
            )
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint((request, response, authException) ->
                    response.sendError(HttpServletResponse.SC_UNAUTHORIZED,
                        "No autorizado: se requiere token Bearer JWT valido"))
                .accessDeniedHandler((request, response, accessDeniedException) -> {
                    response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                    response.setContentType("application/json;charset=UTF-8");
                    response.getWriter().write(
                        "{\"status\":403,\"error\":\"Forbidden\",\"message\":\"No tienes permisos suficientes para realizar esta acción.\"}"
                    );
                })
            )
            .authorizeHttpRequests(auth -> auth
                // Rutas públicas de Swagger / OpenAPI
                .requestMatchers(
                    "/swagger-ui.html",
                    "/swagger-ui/**",
                    "/v3/api-docs",
                    "/v3/api-docs/**"
                ).permitAll()
                // Rutas de monitoreo Actuator / Prometheus y consola H2 local
                .requestMatchers(
                    "/actuator/health/**",
                    "/actuator/info",
                    "/actuator/prometheus",
                    "/actuator/metrics/**",
                    "/api/v1/monitoring/summary",
                    "/h2-console/**"
                ).permitAll()
                // Rutas de autenticación
                .requestMatchers("/api/v1/auth/**").permitAll()
                // Métodos preflight de CORS
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                // Control de acceso basado en roles (RBAC)
                .requestMatchers("/api/v1/users/**").hasAnyRole("SUPER_ADMIN", "ADMIN_SAAS", "ADMIN_TIENDA")
                .requestMatchers(
                    "/api/v1/whatsapp/connect",
                    "/api/v1/whatsapp/pairing-code",
                    "/api/v1/whatsapp/disconnect",
                    "/api/v1/whatsapp/test",
                    "/api/v1/whatsapp/reminders/**"
                ).hasAnyRole("SUPER_ADMIN", "ADMIN_SAAS", "ADMIN_TIENDA")
                .requestMatchers(HttpMethod.POST, "/api/v1/stores/**").hasAnyRole("SUPER_ADMIN", "ADMIN_SAAS")
                .requestMatchers(HttpMethod.PUT, "/api/v1/stores/**").hasAnyRole("SUPER_ADMIN", "ADMIN_SAAS")
                .requestMatchers(HttpMethod.DELETE, "/api/v1/stores/**").hasAnyRole("SUPER_ADMIN", "ADMIN_SAAS")
                .requestMatchers(HttpMethod.PUT, "/api/v1/garments/**").hasAnyRole("SUPER_ADMIN", "ADMIN_SAAS", "ADMIN_TIENDA", "ADMIN_STORE")
                .requestMatchers(HttpMethod.DELETE, "/api/v1/garments/**").hasAnyRole("SUPER_ADMIN", "ADMIN_SAAS", "ADMIN_TIENDA", "ADMIN_STORE")
                .requestMatchers(HttpMethod.PUT, "/api/v1/customers/**").hasAnyRole("SUPER_ADMIN", "ADMIN_SAAS", "ADMIN_TIENDA", "ADMIN_STORE")
                .requestMatchers(HttpMethod.DELETE, "/api/v1/customers/**").hasAnyRole("SUPER_ADMIN", "ADMIN_SAAS", "ADMIN_TIENDA", "ADMIN_STORE")
                .requestMatchers(HttpMethod.PUT, "/api/v1/orders/**").hasAnyRole("SUPER_ADMIN", "ADMIN_SAAS", "ADMIN_TIENDA", "ADMIN_STORE")
                .requestMatchers(HttpMethod.PATCH, "/api/v1/orders/*/cancel").hasAnyRole("SUPER_ADMIN", "ADMIN_SAAS", "ADMIN_TIENDA", "ADMIN_STORE")
                .requestMatchers(HttpMethod.PUT, "/api/v1/tailoring/**").hasAnyRole("SUPER_ADMIN", "ADMIN_SAAS", "ADMIN_TIENDA", "ADMIN_STORE")
                .requestMatchers(HttpMethod.DELETE, "/api/v1/tailoring/**").hasAnyRole("SUPER_ADMIN", "ADMIN_SAAS", "ADMIN_TIENDA", "ADMIN_STORE")
                // Todo lo demás requiere token JWT válido
                .requestMatchers("/api/v1/**").authenticated()
                .anyRequest().authenticated()
            )
            .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOriginPatterns(List.of("*"));
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("Authorization", "Content-Type", "X-Requested-With", "Accept", "Origin", "Access-Control-Request-Method", "Access-Control-Request-Headers"));
        configuration.setExposedHeaders(List.of("Authorization", "Content-Disposition"));
        configuration.setAllowCredentials(true);
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}

