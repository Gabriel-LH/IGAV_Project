package com.igav.igav_project.Monitoring;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

/**
 * Filtro HTTP de observabilidad que inyecta un identificador de correlacion ({@code X-Correlation-ID})
 * y metadatos de la peticion en el MDC de Logback para trazabilidad distribuida y logs estructurados.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CorrelationIdFilter extends OncePerRequestFilter {

    public static final String CORRELATION_HEADER = "X-Correlation-ID";
    private static final Logger log = LoggerFactory.getLogger(CorrelationIdFilter.class);

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {
        long startNanos = System.nanoTime();
        String correlationId = request.getHeader(CORRELATION_HEADER);
        if (correlationId == null || correlationId.isBlank()) {
            correlationId = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        } else {
            correlationId = correlationId.trim();
        }

        String method = request.getMethod();
        String path = request.getRequestURI();
        String clientIp = resolveClientIp(request);

        MDC.put("correlationId", correlationId);
        MDC.put("httpMethod", method);
        MDC.put("httpPath", path);
        MDC.put("clientIp", clientIp);
        response.setHeader(CORRELATION_HEADER, correlationId);

        try {
            filterChain.doFilter(request, response);
        } finally {
            long durationMs = (System.nanoTime() - startNanos) / 1_000_000L;
            int status = response.getStatus();
            if (!isActuatorNoise(path)) {
                if (status >= 500) {
                    log.error("HTTP {} {} -> status={} durationMs={} clientIp={}", method, path, status, durationMs, clientIp);
                } else if (status >= 400) {
                    log.warn("HTTP {} {} -> status={} durationMs={} clientIp={}", method, path, status, durationMs, clientIp);
                } else {
                    log.info("HTTP {} {} -> status={} durationMs={}", method, path, status, durationMs);
                }
            }
            MDC.remove("correlationId");
            MDC.remove("httpMethod");
            MDC.remove("httpPath");
            MDC.remove("clientIp");
        }
    }

    private String resolveClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            int commaIdx = forwarded.indexOf(',');
            return commaIdx > 0 ? forwarded.substring(0, commaIdx).trim() : forwarded.trim();
        }
        return request.getRemoteAddr();
    }

    private boolean isActuatorNoise(String path) {
        return path != null && path.startsWith("/actuator/prometheus");
    }
}
