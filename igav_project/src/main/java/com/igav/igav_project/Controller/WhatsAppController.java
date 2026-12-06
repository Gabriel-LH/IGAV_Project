package com.igav.igav_project.Controller;

import com.igav.igav_project.DTO.RentalResponseDTO;
import com.igav.igav_project.Exception.ResourceNotFoundException;
import com.igav.igav_project.Model.Entity.Commerce.Rental.Rental;
import com.igav.igav_project.Repository.RentalRepository;
import com.igav.igav_project.Service.RentalResponseMapper;
import com.igav.igav_project.Service.WhatsAppGatewayService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Controlador REST puente para la gestión de WhatsApp (Baileys):
 * vinculación por QR o código de 8 dígitos, prueba de conexión, envío de boletas PDF y recordatorios.
 */
@RestController
@RequestMapping("/api/v1/whatsapp")
@Tag(name = "WhatsApp (Baileys)", description = "Vinculación de número por QR/código y envío de boletas y avisos automáticos")
public class WhatsAppController {

    private final WhatsAppGatewayService whatsAppGatewayService;
    private final RentalRepository rentalRepository;
    private final RentalResponseMapper rentalResponseMapper;

    public WhatsAppController(
            WhatsAppGatewayService whatsAppGatewayService,
            RentalRepository rentalRepository,
            RentalResponseMapper rentalResponseMapper
    ) {
        this.whatsAppGatewayService = whatsAppGatewayService;
        this.rentalRepository = rentalRepository;
        this.rentalResponseMapper = rentalResponseMapper;
    }

    @GetMapping("/status")
    @Operation(summary = "Estado de conexión WhatsApp", description = "Obtiene el estado de la sesión Baileys, QR vigente o código de vinculación")
    public ResponseEntity<Map<String, Object>> getStatus() {
        return ResponseEntity.ok(whatsAppGatewayService.getStatus());
    }

    @PostMapping("/connect")
    @Operation(summary = "Generar QR de vinculación", description = "Inicia sesión de Baileys y retorna el código QR en base64 para escanear")
    public ResponseEntity<Map<String, Object>> connectQr(@RequestBody(required = false) Map<String, Object> body) {
        boolean forceReset = body != null && Boolean.TRUE.equals(body.get("forceReset"));
        return ResponseEntity.ok(whatsAppGatewayService.connectQr(forceReset));
    }

    @PostMapping("/pairing-code")
    @Operation(summary = "Vincular con código de 8 dígitos", description = "Genera un código de vinculación para enlazar un número sin usar cámara")
    public ResponseEntity<Map<String, Object>> requestPairingCode(@RequestBody Map<String, Object> body) {
        String phone = body != null && body.get("phone") != null ? String.valueOf(body.get("phone")) : "";
        return ResponseEntity.ok(whatsAppGatewayService.requestPairingCode(phone));
    }

    @PostMapping("/disconnect")
    @Operation(summary = "Desvincular número WhatsApp", description = "Cierra la sesión actual de Baileys y elimina las credenciales locales")
    public ResponseEntity<Map<String, Object>> disconnect() {
        return ResponseEntity.ok(whatsAppGatewayService.disconnect());
    }

    @PostMapping("/test")
    @Operation(summary = "Enviar mensaje de prueba", description = "Envía un mensaje de verificación a un número indicado")
    public ResponseEntity<Map<String, Object>> sendTestMessage(@RequestBody Map<String, Object> body) {
        String phone = body != null && body.get("phone") != null ? String.valueOf(body.get("phone")) : "";
        String message = body != null && body.get("message") != null ? String.valueOf(body.get("message")) : null;
        return ResponseEntity.ok(whatsAppGatewayService.sendTestMessage(phone, message));
    }

    @PostMapping("/send-alert")
    @Operation(summary = "Enviar comunicado o boleta por WhatsApp", description = "Despacha mensajes de confirmación, retiro o devolución usando Baileys o enlace fallback")
    public ResponseEntity<Map<String, Object>> sendAlert(@RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(whatsAppGatewayService.sendAlert(body));
    }

    @PostMapping("/send-receipt/{orderId}")
    @Transactional(readOnly = true)
    @Operation(summary = "Enviar boleta PDF de un contrato", description = "Genera y envía la boleta PDF oficial de un contrato existente al WhatsApp del cliente")
    public ResponseEntity<Map<String, Object>> sendOrderReceipt(@PathVariable Long orderId) {
        Rental rental = rentalRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Contrato no encontrado con ID: " + orderId));
        RentalResponseDTO dto = rentalResponseMapper.toResponse(rental);
        return ResponseEntity.ok(whatsAppGatewayService.sendOrderReceipt(rental, dto));
    }

    @PostMapping("/reminders/run")
    @Transactional(readOnly = true)
    @Operation(summary = "Ejecutar recordatorios de vencimiento ahora", description = "Envía avisos por WhatsApp para contratos que vencen dentro de las próximas 36 horas")
    public ResponseEntity<Map<String, Object>> runRemindersNow() {
        return ResponseEntity.ok(whatsAppGatewayService.sendUpcomingReturnReminders(rentalRepository.findAll()));
    }
}
