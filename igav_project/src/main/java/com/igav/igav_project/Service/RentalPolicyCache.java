package com.igav.igav_project.Service;

import com.google.common.cache.Cache;
import com.google.common.cache.CacheBuilder;
import com.igav.igav_project.Model.Entity.Organization.Tenant.TenantPolicy.RentalsPolicy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Optional;

/**
 * Servicio de cache de alto rendimiento para politicas de tenant utilizando Google Guava CacheBuilder.
 * Optimiza la eficiencia del sistema reduciendo consultas repetitivas a la base de datos PostgreSQL.
 *
 * @author IGAV Development Team
 * @version 1.0.0
 */
@Component
@SuppressWarnings("null")
public class RentalPolicyCache {

    private static final Logger log = LoggerFactory.getLogger(RentalPolicyCache.class);

    // Cache de Guava con politica de expiracion y limite maximo de tamano
    private final Cache<Long, RentalsPolicy> policyCache;

    public RentalPolicyCache() {
        this.policyCache = CacheBuilder.newBuilder()
                .maximumSize(500)
                .expireAfterWrite(Duration.ofMinutes(10))
                .recordStats()
                .build();
    }

    /**
     * Obtiene la politica en cache para el tenant especificado.
     *
     * @param tenantId ID del tenant.
     * @return Optional con la politica o vacio si no esta en cache.
     */
    public Optional<RentalsPolicy> get(Long tenantId) {
        if (tenantId == null) {
            return Optional.empty();
        }
        RentalsPolicy cached = policyCache.getIfPresent(tenantId);
        if (cached != null) {
            log.debug("Cache hit para RentalsPolicy de tenant ID: {}", tenantId);
            return Optional.of(cached);
        }
        return Optional.empty();
    }

    /**
     * Guarda o actualiza la politica del tenant en el cache en memoria.
     *
     * @param tenantId ID del tenant.
     * @param policy Politica de alquileres.
     */
    public void put(Long tenantId, RentalsPolicy policy) {
        if (tenantId != null && policy != null) {
            policyCache.put(tenantId, policy);
            log.debug("Politica almacenada en Guava Cache para tenant ID: {}", tenantId);
        }
    }

    /**
     * Invalida la entrada de cache al modificar politicas de tenant.
     *
     * @param tenantId ID del tenant.
     */
    public void invalidate(Long tenantId) {
        if (tenantId != null) {
            policyCache.invalidate(tenantId);
            log.info("Entrada de cache invalidada para tenant ID: {}", tenantId);
        }
    }

    /**
     * Devuelve las estadisticas de aciertos y fallos de Guava Cache.
     *
     * @return Resumen de metricas de rendimiento del cache.
     */
    public String getCacheStats() {
        return policyCache.stats().toString();
    }

    /**
     * Retorna la tasa de aciertos (hit rate) del cache entre 0.0 y 1.0.
     *
     * @return Hit rate del cache de politicas.
     */
    public double getHitRate() {
        return policyCache.stats().hitRate();
    }

    /**
     * Retorna la cantidad estimada de entradas activas en cache.
     *
     * @return Cantidad de entradas en cache.
     */
    public long getEstimatedSize() {
        return policyCache.size();
    }
}