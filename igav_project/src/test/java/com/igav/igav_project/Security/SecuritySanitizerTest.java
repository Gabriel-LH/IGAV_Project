package com.igav.igav_project.Security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("Pruebas Unitarias - Seguridad y Sanitizacion (Google Guava y Apache Commons)")
class SecuritySanitizerTest {

    private SecuritySanitizer sanitizer;

    @BeforeEach
    void setUp() {
        sanitizer = new SecuritySanitizer();
    }

    @Test
    @DisplayName("Debe sanitizar texto eliminando caracteres peligrosos y normalizando espacios")
    void testSanitizeText() {
        String input = "  Maria   Elena   Perez alert('xss')  ";
        String clean = sanitizer.sanitizeText(input, 50);

        assertNotNull(clean);
        assertTrue(clean.contains("Maria Elena Perez"));
    }

    @Test
    @DisplayName("Debe sanitizar documentos de identidad extrayendo solo digitos")
    void testSanitizeDocumento() {
        String input = " DNI: 76.801.048 - A ";
        String clean = sanitizer.sanitizeDocumento(input);

        assertEquals("76801048", clean);
    }

    @Test
    @DisplayName("Debe neutralizar vectores de inyeccion de formulas Excel (CWE-1236)")
    void testSanitizeForSpreadsheet() {
        String maliciousFormula1 = "=CMD|' /C calc'!A0";
        String maliciousFormula2 = "+2+5";
        String maliciousFormula3 = "-10";
        String maliciousFormula4 = "@SUM(A1:A10)";
        String safeText = "Vestido de Gala Azul";

        assertEquals("'=CMD|' /C calc'!A0", sanitizer.sanitizeForSpreadsheet(maliciousFormula1));
        assertEquals("'+2+5", sanitizer.sanitizeForSpreadsheet(maliciousFormula2));
        assertEquals("'-10", sanitizer.sanitizeForSpreadsheet(maliciousFormula3));
        assertEquals("'@SUM(A1:A10)", sanitizer.sanitizeForSpreadsheet(maliciousFormula4));
        assertEquals("Vestido de Gala Azul", sanitizer.sanitizeForSpreadsheet(safeText));
    }

    @Test
    @DisplayName("Debe generar codigos de seguimiento unicos con prefijo corporativo")
    void testGenerateSecureTrackingCode() {
        String code1 = sanitizer.generateSecureTrackingCode("IGAV-RENTAL");
        String code2 = sanitizer.generateSecureTrackingCode("IGAV-RENTAL");

        assertNotNull(code1);
        assertTrue(code1.startsWith("IGAV-RENTAL-"));
        assertNotEquals(code1, code2);
    }
}