package com.igav.igav_project.Security;

import ch.qos.logback.classic.spi.ILoggingEvent;

/**
 * Convertidor de Logback que combina el enmascaramiento de PII ({@link MaskingMessageConverter})
 * con el escape seguro de caracteres para generar lineas JSON validas en logs estructurados (.jsonl).
 */
public class JsonSafeMaskingMessageConverter extends MaskingMessageConverter {

    @Override
    public String convert(ILoggingEvent event) {
        String masked = super.convert(event);
        if (masked == null || masked.isEmpty()) {
            return "";
        }
        StringBuilder escaped = new StringBuilder(masked.length() + 16);
        for (int i = 0; i < masked.length(); i++) {
            char ch = masked.charAt(i);
            switch (ch) {
                case '\\' -> escaped.append("\\\\");
                case '"' -> escaped.append("\\\"");
                case '\n' -> escaped.append("\\n");
                case '\r' -> escaped.append("\\r");
                case '\t' -> escaped.append("\\t");
                case '\b' -> escaped.append("\\b");
                case '\f' -> escaped.append("\\f");
                default -> {
                    if (ch < 0x20) {
                        escaped.append(String.format("\\u%04x", (int) ch));
                    } else {
                        escaped.append(ch);
                    }
                }
            }
        }
        return escaped.toString();
    }
}
