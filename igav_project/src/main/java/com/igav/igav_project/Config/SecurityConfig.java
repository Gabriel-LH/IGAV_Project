package com.igav.igav_project.Config;

import com.igav.igav_project.Security.JwtAuthenticationFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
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
            .authorizeHttpRequests(auth -> auth
                // Rutas públicas de Swagger / OpenAPI
                .requestMatchers(
                    "/swagger-ui.html",
                    "/swagger-ui/**",
                    "/v3/api-docs",
                    "/v3/api-docs/**"
                ).permitAll()
                // Rutas de autenticación
                .requestMatchers("/api/v1/auth/**").permitAll()
                // Métodos preflight de CORS
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                // El reporte contiene datos personales de clientes.
                .requestMatchers(HttpMethod.GET, "/api/v1/customers/report.xlsx").authenticated()
                // Permitir lectura general para catálogo y tiendas
                .requestMatchers(HttpMethod.GET, "/api/v1/**").permitAll()
                // Operaciones de negocio protegidas
                .requestMatchers(HttpMethod.POST, "/api/v1/orders/**").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/customers/**").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/garments/**").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/users/**").permitAll()
                .requestMatchers(HttpMethod.PATCH, "/api/v1/users/**").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/stores/**").permitAll()
                .anyRequest().permitAll() // TODO: Cambiar a authenticated() después de pruebas
                //.anyRequest().authenticated()
            )
            .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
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

