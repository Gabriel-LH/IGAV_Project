package com.igav.igav_project.Service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.igav.igav_project.Model.Entity.Client.Client;
import com.igav.igav_project.Model.Entity.Commerce.Rental.Rental;
import com.igav.igav_project.Model.Entity.Commerce.Rental.RentalStatus;
import com.igav.igav_project.Model.Shared.ValueObjects.NombrePersona;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("Pruebas Unitarias - Gateway WhatsApp (Baileys)")
class WhatsAppGatewayServiceTest {

    @Test
    @DisplayName("Debe normalizar números peruanos de 9 dígitos agregando prefijo 51")
    void normalizesPeruPhoneNumbers() {
        assertEquals("51987654321", WhatsAppGatewayService.normalizePeruPhone("987654321"));
        assertEquals("51987654321", WhatsAppGatewayService.normalizePeruPhone("+51 987-654-321"));
        assertEquals("51987654321", WhatsAppGatewayService.normalizePeruPhone("51987654321"));
    }

    @Test
    @DisplayName("Debe responder OFFLINE y FALLBACK_URL elegante cuando wsp_service no está activo")
    void handlesOfflineGracefullyAndReturnsFallbackAlert() {
        WhatsAppGatewayService service = new WhatsAppGatewayService(
                new ObjectMapper(),
                "http://127.0.0.1:59999",
                false
        );

        Map<String, Object> status = service.getStatus();
        assertEquals("OFFLINE", status.get("status"));
        assertEquals("BAILEYS", status.get("engine"));
        assertEquals(false, status.get("reachable"));

        Map<String, Object> fallback = service.sendAlert(Map.of(
                "phone", "987654321",
                "clientName", "Mariana Valdivia",
                "contractCode", "ALQ-000123",
                "garmentName", "Vestido Esmeralda"
        ));
        assertEquals(true, fallback.get("success"));
        assertEquals("FALLBACK_URL", fallback.get("mode"));
        assertTrue(String.valueOf(fallback.get("directWhatsAppUrl")).contains("phone=51987654321"));
    }

    @Test
    @DisplayName("Debe detectar contratos próximos a vencer y omitir envío si WhatsApp no está conectado")
    void detectsUpcomingExpirationsWhenOffline() {
        WhatsAppGatewayService service = new WhatsAppGatewayService(
                new ObjectMapper(),
                "http://127.0.0.1:59999",
                false
        );

        Client client = Client.builder()
                .nombrePersona(NombrePersona.natural("Carlos", "Mendoza"))
                .telefono("999111222")
                .build();

        Rental dueSoon = Rental.builder()
                .id(77L)
                .client(client)
                .status(RentalStatus.ALQUILADO)
                .expectedReturnDate(LocalDateTime.now().plusHours(12))
                .isDeleted(false)
                .build();

        Rental farFuture = Rental.builder()
                .id(78L)
                .client(client)
                .status(RentalStatus.ALQUILADO)
                .expectedReturnDate(LocalDateTime.now().plusDays(5))
                .isDeleted(false)
                .build();

        Map<String, Object> summary = service.sendUpcomingReturnReminders(List.of(dueSoon, farFuture));
        assertEquals(1, summary.get("eligible"));
        assertEquals(0, summary.get("sent"));
        assertEquals(false, summary.get("connected"));
    }
}
