package com.igav.igav_project.Service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.common.cache.Cache;
import com.google.common.cache.CacheBuilder;
import com.igav.igav_project.DTO.RentalItemResponseDTO;
import com.igav.igav_project.DTO.RentalResponseDTO;
import com.igav.igav_project.Model.Entity.Client.Client;
import com.igav.igav_project.Model.Entity.Commerce.Rental.Rental;
import com.igav.igav_project.Model.Entity.Commerce.Rental.RentalItem;
import com.igav.igav_project.Model.Entity.Commerce.Rental.RentalStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

/**
 * Puerta de enlace REST hacia el microservicio liviano de WhatsApp basado en Baileys ({@code wsp_service}).
 * Permite vincular el número de la tienda (QR o código de 8 dígitos), enviar boletas PDF y programar avisos
 * preventivos antes del vencimiento de los alquileres.
 */
@Service
public class WhatsAppGatewayService {

    private static final Logger log = LoggerFactory.getLogger(WhatsAppGatewayService.class);
    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {};

    private final ObjectMapper objectMapper;
    private final String baseUrl;
    private final boolean autoSendOnOrder;
    private final HttpClient httpClient;

    // Evita reenviar el mismo recordatorio de vencimiento varias veces en menos de 24 horas
    private final Cache<Long, Boolean> reminderSentCache = CacheBuilder.newBuilder()
            .expireAfterWrite(24, TimeUnit.HOURS)
            .maximumSize(5000)
            .build();

    public WhatsAppGatewayService(
            ObjectMapper objectMapper,
            @Value("${app.wsp.base-url:http://localhost:5001}") String baseUrl,
            @Value("${app.wsp.auto-send-on-order:true}") boolean autoSendOnOrder
    ) {
        this.objectMapper = objectMapper;
        this.baseUrl = (baseUrl != null ? baseUrl.trim().replaceAll("/+$", "") : "http://localhost:5001");
        this.autoSendOnOrder = autoSendOnOrder;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(4))
                .build();
    }

    public Map<String, Object> getStatus() {
        try {
            return executeGet("/api/wsp/status");
        } catch (Exception ex) {
            Map<String, Object> offline = new LinkedHashMap<>();
            offline.put("status", "OFFLINE");
            offline.put("engine", "BAILEYS");
            offline.put("reachable", false);
            offline.put("hasQr", false);
            offline.put("qrDataUrl", null);
            offline.put("pairingCode", null);
            offline.put("connectedPhone", null);
            offline.put("connectedName", null);
            offline.put("lastError", "Microservicio WhatsApp no disponible en " + baseUrl);
            offline.put("recentMessages", List.of());
            return offline;
        }
    }

    public Map<String, Object> connectQr(boolean forceReset) {
        try {
            return executePost("/api/wsp/connect", Map.of("forceReset", forceReset));
        } catch (Exception ex) {
            throw new IllegalStateException("El microservicio WhatsApp (Baileys) no responde: " + ex.getMessage(), ex);
        }
    }

    public Map<String, Object> requestPairingCode(String rawPhone) {
        String normalized = normalizePeruPhone(rawPhone);
        if (normalized.length() < 9) {
            throw new IllegalArgumentException("Ingresa un número de WhatsApp válido (ej. 987654321 o 51987654321).");
        }
        try {
            return executePost("/api/wsp/pairing-code", Map.of("phone", normalized));
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("No se pudo solicitar el código de vinculación: " + ex.getMessage(), ex);
        }
    }

    public Map<String, Object> disconnect() {
        try {
            return executePost("/api/wsp/disconnect", Map.of());
        } catch (Exception ex) {
            throw new IllegalStateException("No se pudo desconectar el servicio WhatsApp: " + ex.getMessage(), ex);
        }
    }

    public Map<String, Object> sendTestMessage(String rawPhone, String customMessage) {
        String normalized = normalizePeruPhone(rawPhone);
        if (normalized.length() < 9) {
            throw new IllegalArgumentException("Ingresa un número de destino válido para la prueba.");
        }
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("phone", normalized);
            if (customMessage != null && !customMessage.isBlank()) {
                body.put("message", customMessage.trim());
            }
            return executePost("/api/wsp/test", body);
        } catch (IllegalStateException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("No se pudo enviar el mensaje de prueba: " + ex.getMessage(), ex);
        }
    }

    public Map<String, Object> sendAlert(Map<String, Object> payload) {
        try {
            return executePost("/api/wsp/send-alert", payload != null ? payload : Map.of());
        } catch (Exception ex) {
            log.warn("[WSP] Microservicio no disponible al enviar alerta ({}); devolviendo fallback wa.me.", ex.getMessage());
            return buildFallbackAlert(payload);
        }
    }

    public Map<String, Object> sendOrderReceipt(Rental rental, RentalResponseDTO dto) {
        Map<String, Object> receiptPayload = buildOrderReceiptPayload(rental, dto);
        try {
            return executePost("/api/wsp/send-receipt", receiptPayload);
        } catch (Exception ex) {
            log.warn("[WSP] Microservicio no disponible al enviar boleta {}; devolviendo fallback wa.me.",
                    dto.codigoAlquiler());
            return buildFallbackAlert(receiptPayload);
        }
    }

    /**
     * Extrae todos los datos necesarios dentro de la transacción JPA activa y despacha la boleta PDF en segundo plano
     * sin bloquear el registro del alquiler.
     */
    public void sendOrderReceiptAsync(Rental rental, RentalResponseDTO dto) {
        if (!autoSendOnOrder || rental == null || dto == null) {
            return;
        }
        Client client = rental.getClient();
        String phone = client != null ? client.getTelefono() : null;
        if (phone == null || phone.isBlank()) {
            return;
        }

        // Materializar el payload síncronamente antes de salir de la sesión Hibernate
        Map<String, Object> receiptPayload = buildOrderReceiptPayload(rental, dto);
        CompletableFuture.runAsync(() -> {
            try {
                Map<String, Object> status = getStatus();
                if (!"CONNECTED".equals(String.valueOf(status.get("status")))) {
                    return;
                }
                executePost("/api/wsp/send-receipt", receiptPayload);
                log.info("[WSP] Boleta PDF enviada automáticamente por Baileys para {}", dto.codigoAlquiler());
            } catch (Exception ex) {
                log.debug("[WSP] Envío automático omitido para {}: {}", dto.codigoAlquiler(), ex.getMessage());
            }
        });
    }

    /**
     * Envía avisos preventivos a clientes con alquileres vigentes cuyo retorno vence en las próximas 36 horas
     * (o ya vencidos recientemente) y aún no fueron notificados en las últimas 24 horas.
     */
    public Map<String, Object> sendUpcomingReturnReminders(List<Rental> rentals) {
        LocalDateTime horizon = LocalDateTime.now().plusHours(36);
        List<Map<String, Object>> candidates = new ArrayList<>();
        List<Long> candidateIds = new ArrayList<>();

        for (Rental rental : rentals) {
            if (rental.isDeleted()) {
                continue;
            }
            RentalStatus status = rental.getStatus();
            if (status != RentalStatus.ALQUILADO && status != RentalStatus.ATRASADO) {
                continue;
            }
            if (rental.getExpectedReturnDate() == null || rental.getExpectedReturnDate().isAfter(horizon)) {
                continue;
            }
            if (reminderSentCache.getIfPresent(rental.getId()) != null) {
                continue;
            }
            Client client = rental.getClient();
            if (client == null || client.getTelefono() == null || client.getTelefono().isBlank()) {
                continue;
            }
            candidates.add(buildReturnReminderPayload(rental));
            candidateIds.add(rental.getId());
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("eligible", candidates.size());

        if (candidates.isEmpty()) {
            summary.put("connected", "CONNECTED".equals(String.valueOf(getStatus().get("status"))));
            summary.put("sent", 0);
            summary.put("skipped", 0);
            summary.put("message", "No hay contratos próximos a vencer pendientes de recordatorio.");
            return summary;
        }

        Map<String, Object> status = getStatus();
        boolean connected = "CONNECTED".equals(String.valueOf(status.get("status")));
        summary.put("connected", connected);
        if (!connected) {
            summary.put("sent", 0);
            summary.put("skipped", candidates.size());
            summary.put("message", "WhatsApp no está conectado. Vincula un número en el panel antes de enviar avisos.");
            return summary;
        }

        int sentCount = 0;
        for (int i = 0; i < candidates.size(); i++) {
            Map<String, Object> payload = candidates.get(i);
            Long rentalId = candidateIds.get(i);
            try {
                Map<String, Object> resp = executePost("/api/wsp/send-alert", payload);
                if ("BAILEYS".equals(String.valueOf(resp.get("mode")))) {
                    reminderSentCache.put(rentalId, Boolean.TRUE);
                    sentCount++;
                }
                if (i + 1 < candidates.size()) {
                    Thread.sleep(1500L);
                }
            } catch (Exception ex) {
                log.warn("[WSP] No se pudo enviar recordatorio de vencimiento para rentalId={}: {}", rentalId, ex.getMessage());
            }
        }

        summary.put("sent", sentCount);
        summary.put("skipped", candidates.size() - sentCount);
        summary.put("message", sentCount > 0
                ? "Se enviaron " + sentCount + " recordatorio(s) de devolución por WhatsApp."
                : "No se pudo completar el envío de recordatorios.");
        return summary;
    }

    static String normalizePeruPhone(String rawPhone) {
        String digits = rawPhone != null ? rawPhone.replaceAll("\\D", "") : "";
        if (digits.length() == 9) {
            return "51" + digits;
        }
        return digits;
    }

    private Map<String, Object> buildOrderReceiptPayload(Rental rental, RentalResponseDTO dto) {
        Client client = rental.getClient();
        String clientName = dto.clienteNombreCompleto() != null
                ? dto.clienteNombreCompleto()
                : (client != null ? client.getNombreCompleto() : "Cliente IGAV");
        String clientDoc = (client != null && client.getDocumentoIdentidad() != null)
                ? client.getDocumentoIdentidad().numero()
                : "-";
        String storeName = (rental.getBranch() != null && rental.getBranch().getName() != null)
                ? rental.getBranch().getName()
                : "Sede Principal IGAV";

        List<Map<String, Object>> items = new ArrayList<>();
        if (dto.items() != null) {
            List<RentalItem> entityItems = rental.getRentalItems();
            for (int i = 0; i < dto.items().size(); i++) {
                RentalItemResponseDTO itemDto = dto.items().get(i);
                BigDecimal price = (i < entityItems.size() && entityItems.get(i).getPriceAtMoment() != null)
                        ? entityItems.get(i).getPriceAtMoment()
                        : BigDecimal.ZERO;
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("garmentSku", itemDto.serialCode());
                row.put("garmentName", itemDto.productName());
                row.put("precioAplicado", price);
                items.add(row);
            }
        }

        String garmentSummary = items.stream()
                .map(m -> String.valueOf(m.getOrDefault("garmentName", "Prenda")))
                .collect(Collectors.joining(", "));
        if (garmentSummary.isBlank()) {
            garmentSummary = "Vestuario de Gala";
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("phone", client != null ? client.getTelefono() : "");
        payload.put("type", "CONTRACT_CONFIRMATION");
        payload.put("attachPdf", true);
        payload.put("clientName", clientName);
        payload.put("clientDocument", clientDoc);
        payload.put("contractCode", dto.codigoAlquiler());
        payload.put("date", dto.fechaSalida() != null ? dto.fechaSalida().toString() : LocalDateTime.now().toString());
        payload.put("eventDate", dto.fechaSalida() != null ? dto.fechaSalida().toString() : "");
        payload.put("returnDate", dto.fechaDevolucionPrevista() != null ? dto.fechaDevolucionPrevista().toString() : "");
        payload.put("garmentName", garmentSummary);
        payload.put("depositAmount", dto.garantiaTotal() != null ? dto.garantiaTotal() : BigDecimal.ZERO);
        payload.put("subtotal", dto.subtotal() != null ? dto.subtotal() : BigDecimal.ZERO);
        payload.put("totalAmount", dto.totalCargos() != null ? dto.totalCargos() : BigDecimal.ZERO);
        payload.put("storeName", storeName);
        payload.put("observations", rental.getNotes());
        payload.put("items", items);
        return payload;
    }

    private Map<String, Object> buildReturnReminderPayload(Rental rental) {
        Client client = rental.getClient();
        String contractCode = "ALQ-%06d".formatted(rental.getId());
        String garments = rental.getRentalItems().stream()
                .map(RentalItem::getProductName)
                .filter(n -> n != null && !n.isBlank())
                .collect(Collectors.joining(", "));
        if (garments.isBlank()) {
            garments = "Vestuario de Gala";
        }
        String storeName = (rental.getBranch() != null && rental.getBranch().getName() != null)
                ? rental.getBranch().getName()
                : "Sede Principal IGAV";

        BigDecimal deposit = rental.getGuarantees().stream()
                .map(g -> {
                    try {
                        return new BigDecimal(g.getValue().trim());
                    } catch (Exception ex) {
                        return BigDecimal.ZERO;
                    }
                })
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("phone", client.getTelefono());
        payload.put("type", "RETURN_ALERT");
        payload.put("attachPdf", false);
        payload.put("clientName", client.getNombreCompleto());
        payload.put("contractCode", contractCode);
        payload.put("date", rental.getExpectedReturnDate().toLocalDate().toString());
        payload.put("garmentName", garments);
        payload.put("depositAmount", deposit);
        payload.put("storeName", storeName);
        return payload;
    }

    private Map<String, Object> buildFallbackAlert(Map<String, Object> payload) {
        Map<String, Object> safe = payload != null ? payload : Map.of();
        String phone = normalizePeruPhone(String.valueOf(safe.getOrDefault("phone", "")));
        String clientName = String.valueOf(safe.getOrDefault("clientName", "Cliente"));
        String contractCode = String.valueOf(safe.getOrDefault("contractCode", "IGAV"));
        String garmentName = String.valueOf(safe.getOrDefault("garmentName", "Prenda de Gala"));
        String date = String.valueOf(safe.getOrDefault("date", ""));
        String custom = safe.get("customMessage") != null ? String.valueOf(safe.get("customMessage")) : "";
        String preview = !custom.isBlank()
                ? custom
                : "Hola " + clientName + ", te saludamos de I.G.A.V. respecto al contrato "
                + contractCode + " (" + garmentName + (date.isBlank() ? "" : ", fecha: " + date) + ").";

        String directUrl = "https://api.whatsapp.com/send?phone=" + phone
                + "&text=" + URLEncoder.encode(preview, StandardCharsets.UTF_8);

        Map<String, Object> fallback = new LinkedHashMap<>();
        fallback.put("success", true);
        fallback.put("mode", "FALLBACK_URL");
        fallback.put("engine", "BAILEYS");
        fallback.put("directWhatsAppUrl", directUrl);
        fallback.put("phone", "+" + phone);
        fallback.put("contractCode", contractCode);
        fallback.put("pdfAttached", false);
        fallback.put("preview", preview);
        return fallback;
    }

    private Map<String, Object> executeGet(String path) throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + path))
                .timeout(Duration.ofSeconds(8))
                .GET()
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        return parseResponse(resp);
    }

    private Map<String, Object> executePost(String path, Map<String, Object> payload) throws Exception {
        String json = objectMapper.writeValueAsString(payload);
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + path))
                .timeout(Duration.ofSeconds(18))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        return parseResponse(resp);
    }

    private Map<String, Object> parseResponse(HttpResponse<String> resp) throws Exception {
        String body = resp.body() != null ? resp.body() : "{}";
        Map<String, Object> parsed = body.isBlank()
                ? new LinkedHashMap<>()
                : objectMapper.readValue(body, MAP_TYPE);

        if (resp.statusCode() >= 400) {
            String msg = String.valueOf(parsed.getOrDefault("error",
                    parsed.getOrDefault("message", "Error en servicio WhatsApp (HTTP " + resp.statusCode() + ")")));
            if (resp.statusCode() == 400) {
                throw new IllegalArgumentException(msg);
            }
            throw new IllegalStateException(msg);
        }
        return parsed;
    }
}
