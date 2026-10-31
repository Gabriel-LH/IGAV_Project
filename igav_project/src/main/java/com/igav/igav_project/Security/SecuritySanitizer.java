package com.igav.igav_project.Security;

import com.google.common.base.CharMatcher;
import com.google.common.base.Preconditions;
import org.apache.commons.lang3.RandomStringUtils;
import org.apache.commons.lang3.StringUtils;
import org.springframework.stereotype.Component;

/**
 * Componente de seguridad y sanitizacion de datos basado en Google Guava y Apache Commons.
 * Previene inyecciones (SQLi, XSS, CSV/Excel Formula Injection CWE-1236).
 */
@Component
@SuppressWarnings("null")
public class SecuritySanitizer {

    private static final CharMatcher SAFE_CHARS =
            CharMatcher.inRange('a', 'z')
                    .or(CharMatcher.inRange('A', 'Z'))
                    .or(CharMatcher.inRange('0', '9'))
                    .or(CharMatcher.is(' '))
                    .or(CharMatcher.anyOf("-_.,@"));

    public String sanitizeText(String input, int maxLength) {
        if (StringUtils.isBlank(input)) {
            return "";
        }
        Preconditions.checkArgument(maxLength > 0, "maxLength debe ser mayor a 0");
        String normalized = StringUtils.normalizeSpace(input);
        String safeChars = SAFE_CHARS.retainFrom(normalized);
        return StringUtils.truncate(safeChars, maxLength);
    }

    public String sanitizeDocumento(String documento) {
        Preconditions.checkNotNull(documento, "El documento no puede ser nulo");
        String digits = CharMatcher.inRange('0', '9').retainFrom(documento.trim());
        Preconditions.checkArgument(!digits.isEmpty(), "El documento debe contener digitos validos");
        return digits;
    }

    public String sanitizeForSpreadsheet(String cellValue) {
        if (StringUtils.isEmpty(cellValue)) {
            return "";
        }
        String trimmed = cellValue.trim();
        if (trimmed.startsWith("=") || trimmed.startsWith("+") || trimmed.startsWith("-") || trimmed.startsWith("@")) {
            return "'" + trimmed;
        }
        return trimmed;
    }

    public String generateSecureTrackingCode(String prefix) {
        String cleanPrefix = StringUtils.defaultIfBlank(prefix, "IGAV");
        String randomSuffix = RandomStringUtils.secure().nextAlphanumeric(8).toUpperCase();
        return cleanPrefix + "-" + randomSuffix;
    }
}
