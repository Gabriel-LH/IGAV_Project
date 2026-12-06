package com.igav.igav_project.Security;

import ch.qos.logback.classic.spi.ILoggingEvent;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@DisplayName("Pruebas de Seguridad - Enmascaramiento de PII en Logs")
class MaskingMessageConverterTest {

    @Test
    @DisplayName("Debe enmascarar contrasenas, tokens Bearer JWT y DNIs en logs")
    void masksPasswordsJwtAndDni() {
        MaskingMessageConverter converter = new MaskingMessageConverter();
        ILoggingEvent event = mock(ILoggingEvent.class);
        when(event.getFormattedMessage()).thenReturn(
                "Login cliente DNI 76801048 password=MiClaveSecreta123 header Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ0ZXN0In0.sig123");

        String masked = converter.convert(event);

        assertFalse(masked.contains("MiClaveSecreta123"));
        assertTrue(masked.contains("password=******"));
        assertFalse(masked.contains("76801048"));
        assertTrue(masked.contains("76****48"));
        assertFalse(masked.contains("eyJhbGciOiJIUzI1NiJ9"));
        assertTrue(masked.contains("[PROTECTED_TOKEN]"));
    }

    @Test
    @DisplayName("Debe enmascarar PII y escapar caracteres JSON en JsonSafeMaskingMessageConverter")
    void escapesJsonCharactersSafelyAfterMasking() {
        JsonSafeMaskingMessageConverter jsonConverter = new JsonSafeMaskingMessageConverter();
        ILoggingEvent event = mock(ILoggingEvent.class);
        when(event.getFormattedMessage()).thenReturn("Evento \"critico\"\npassword=secret123 DNI 12345678");

        String jsonSafe = jsonConverter.convert(event);

        assertFalse(jsonSafe.contains("\n"));
        assertTrue(jsonSafe.contains("\\\"critico\\\""));
        assertTrue(jsonSafe.contains("\\n"));
        assertTrue(jsonSafe.contains("password=******"));
        assertTrue(jsonSafe.contains("12****78"));
    }
}
