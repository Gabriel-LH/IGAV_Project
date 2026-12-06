package com.igav.igav_project.Security;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("Pruebas de Seguridad - Proveedor y Validador JWT (HMAC-SHA256)")
class JwtTokenProviderTest {

    private static final String TEST_SECRET = "IGAV_TEST_SECRET_KEY_FOR_UNIT_TESTS_2026_SECURE_HMAC";

    @Test
    @DisplayName("Debe generar un token JWT valido y extraer email, rol y storeId")
    void generatesAndValidatesValidJwtToken() {
        JwtTokenProvider provider = new JwtTokenProvider(TEST_SECRET, 60_000L);

        String token = provider.generateToken("admin@igav.pe", "SUPER_ADMIN", 5L, "Admin IGAV");

        assertNotNull(token);
        assertEquals(3, token.split("\\.").length);
        assertTrue(provider.validateToken(token));
        assertEquals("admin@igav.pe", provider.getEmailFromToken(token));
        assertEquals("SUPER_ADMIN", provider.getRoleFromToken(token));
        assertEquals(5L, provider.getStoreIdFromToken(token));
    }

    @Test
    @DisplayName("Debe rechazar tokens manipulados o con firma invalida (tampering)")
    void rejectsTamperedToken() {
        JwtTokenProvider provider = new JwtTokenProvider(TEST_SECRET, 60_000L);
        String token = provider.generateToken("user@igav.pe", "USER", 1L, "Usuario");
        String[] parts = token.split("\\.");
        String tamperedToken = parts[0] + "." + parts[1] + ".firmaFalsaAlterada123";

        assertFalse(provider.validateToken(tamperedToken));
    }

    @Test
    @DisplayName("Debe rechazar tokens expirados")
    void rejectsExpiredToken() {
        JwtTokenProvider expiredProvider = new JwtTokenProvider(TEST_SECRET, -5_000L);
        String expiredToken = expiredProvider.generateToken("user@igav.pe", "USER", 1L, "Expirado");

        assertFalse(expiredProvider.validateToken(expiredToken));
    }

    @Test
    @DisplayName("Debe rechazar cadenas malformadas o vacias")
    void rejectsMalformedToken() {
        JwtTokenProvider provider = new JwtTokenProvider(TEST_SECRET, 60_000L);

        assertFalse(provider.validateToken("token.invalido"));
        assertFalse(provider.validateToken(""));
        assertFalse(provider.validateToken(null));
    }
}
