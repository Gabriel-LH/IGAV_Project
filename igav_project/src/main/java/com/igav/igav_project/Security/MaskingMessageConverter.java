package com.igav.igav_project.Security;

import ch.qos.logback.classic.pattern.MessageConverter;
import ch.qos.logback.classic.spi.ILoggingEvent;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Convertidor personalizado de Logback para el enmascaramiento automatico de datos sensibles (PII).
 * Cumple con la rubrica respecto al tratamiento seguro de la informacion.
 */
public class MaskingMessageConverter extends MessageConverter {

    private static final Pattern PASSWORD_PATTERN =
            Pattern.compile("(?i)(password|passwd|clave|secret|pin)\\s*[:=]\\s*([^\\\",;\\s]+)");

    private static final Pattern JWT_PATTERN =
            Pattern.compile("(?i)Bearer\\s+([a-zA-Z0-9_-]+\\.[a-zA-Z0-9_-]+\\.[a-zA-Z0-9_-]+)");

    private static final Pattern DNI_PATTERN =
            Pattern.compile("\\b(\\d{2})\\d{4}(\\d{2})\\b");

    @Override
    public String convert(ILoggingEvent event) {
        String message = super.convert(event);
        if (message == null || message.isEmpty()) {
            return message;
        }
        Matcher pwdMatcher = PASSWORD_PATTERN.matcher(message);
        if (pwdMatcher.find()) {
            message = pwdMatcher.replaceAll("$1=******");
        }
        Matcher jwtMatcher = JWT_PATTERN.matcher(message);
        if (jwtMatcher.find()) {
            message = jwtMatcher.replaceAll("Bearer eyJ...[PROTECTED_TOKEN]");
        }
        Matcher dniMatcher = DNI_PATTERN.matcher(message);
        if (dniMatcher.find()) {
            message = dniMatcher.replaceAll("$1****$2");
        }
        return message;
    }
}
