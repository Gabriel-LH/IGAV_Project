package com.igav.igav_project.Service;

import com.igav.igav_project.Model.Entity.Organization.Tenant.TenantPolicy.RentalsPolicy;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("Pruebas Unitarias - Cache en Memoria (Google Guava CacheBuilder)")
class RentalPolicyCacheTest {

    private RentalPolicyCache cache;

    @BeforeEach
    void setUp() {
        cache = new RentalPolicyCache();
    }

    @Test
    @DisplayName("Debe almacenar y recuperar politicas de tenant en cache de forma eficiente")
    void testCachePutAndGet() {
        Long tenantId = 100L;
        RentalsPolicy policy = new RentalsPolicy();

        cache.put(tenantId, policy);
        Optional<RentalsPolicy> cached = cache.get(tenantId);

        assertTrue(cached.isPresent());
        assertSame(policy, cached.get());
    }

    @Test
    @DisplayName("Debe invalidar politicas en cache correctamente")
    void testCacheInvalidation() {
        Long tenantId = 200L;
        RentalsPolicy policy = new RentalsPolicy();

        cache.put(tenantId, policy);
        assertTrue(cache.get(tenantId).isPresent());

        cache.invalidate(tenantId);
        assertFalse(cache.get(tenantId).isPresent());
    }
}