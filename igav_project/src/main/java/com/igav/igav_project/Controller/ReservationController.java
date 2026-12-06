package com.igav.igav_project.Controller;

import com.igav.igav_project.DTO.CreateReservationRequestDTO;
import com.igav.igav_project.DTO.ReservationResponseDTO;
import com.igav.igav_project.Service.ReservationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Controlador REST para la gestión de reservas de prendas para alquiler.
 *
 * @author IGAV Development Team
 */
@RestController
@RequestMapping("/api/v1/reservations")
@Tag(name = "Reservas", description = "Gestión de reservas de prendas para alquiler")
public class ReservationController {

    private final ReservationService reservationService;

    public ReservationController(ReservationService reservationService) {
        this.reservationService = reservationService;
    }

    /**
     * Lista todas las reservas registradas en la plataforma.
     *
     * @return Lista de reservas.
     */
    @GetMapping
    @Operation(summary = "Listar todas las reservas", description = "Obtiene el listado completo de reservas registradas")
    public ResponseEntity<List<ReservationResponseDTO>> getAllReservations() {
        return ResponseEntity.ok(reservationService.getAllReservations());
    }

    /**
     * Lista las reservas de una sucursal específica.
     *
     * @param branchId ID de la sucursal.
     * @return Lista de reservas de la sucursal.
     */
    @GetMapping("/branch/{branchId}")
    @Operation(summary = "Listar reservas por sucursal", description = "Obtiene las reservas pertenecientes a la sucursal indicada")
    public ResponseEntity<List<ReservationResponseDTO>> getReservationsByBranch(@PathVariable Long branchId) {
        return ResponseEntity.ok(reservationService.getReservationsByBranch(branchId));
    }

    /**
     * Lista las reservas de un cliente específico.
     *
     * @param clientId ID del cliente.
     * @return Lista de reservas del cliente.
     */
    @GetMapping("/client/{clientId}")
    @Operation(summary = "Listar reservas por cliente", description = "Obtiene las reservas pertenecientes al cliente indicado")
    public ResponseEntity<List<ReservationResponseDTO>> getReservationsByClient(@PathVariable Long clientId) {
        return ResponseEntity.ok(reservationService.getReservationsByClient(clientId));
    }

    /**
     * Obtiene el detalle de una reserva con sus prendas.
     *
     * @param reservationId ID de la reserva.
     * @return DTO de la reserva.
     */
    @GetMapping("/{reservationId}")
    @Operation(summary = "Consultar reserva", description = "Obtiene el detalle de una reserva con sus prendas")
    public ResponseEntity<ReservationResponseDTO> getReservation(@PathVariable Long reservationId) {
        return ResponseEntity.ok(reservationService.getReservation(reservationId));
    }

    /**
     * Registra una nueva reserva confirmada de prendas para alquiler.
     *
     * @param request Datos de la reserva e ítems.
     * @return DTO de la reserva creada.
     */
    @PostMapping
    @Operation(summary = "Crear reserva", description = "Crea una reserva confirmada validando disponibilidad y colisiones de fechas")
    public ResponseEntity<ReservationResponseDTO> createReservation(@RequestBody CreateReservationRequestDTO request) {
        return new ResponseEntity<>(reservationService.createReservation(request), HttpStatus.CREATED);
    }

    /**
     * Cancela una reserva confirmada.
     *
     * @param reservationId ID de la reserva.
     * @param cancelledBy   Usuario que cancela (query param, por defecto SYSTEM).
     * @return DTO de la reserva cancelada.
     */
    @PostMapping("/{reservationId}/cancel")
    @Operation(summary = "Cancelar reserva", description = "Cancela una reserva en estado CONFIRMADO")
    public ResponseEntity<ReservationResponseDTO> cancelReservation(
            @PathVariable Long reservationId,
            @RequestParam(defaultValue = "SYSTEM") String cancelledBy) {
        return ResponseEntity.ok(reservationService.cancelReservation(reservationId, cancelledBy));
    }
}
