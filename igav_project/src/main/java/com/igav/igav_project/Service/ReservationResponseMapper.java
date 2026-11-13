package com.igav.igav_project.Service;

import com.igav.igav_project.DTO.ReservationItemResponseDTO;
import com.igav.igav_project.DTO.ReservationResponseDTO;
import com.igav.igav_project.Model.Entity.Client.Client;
import com.igav.igav_project.Model.Entity.Commerce.Reservation.Reservation;
import com.igav.igav_project.Model.Entity.Commerce.Reservation.ReservationItem;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;

/**
 * Mapper que transforma la entidad {@link Reservation} a su DTO de respuesta.
 *
 * @author IGAV Development Team
 */
@Component
public class ReservationResponseMapper {

    public ReservationResponseDTO toResponse(Reservation reservation) {
        List<ReservationItemResponseDTO> items = new ArrayList<>();
        for (ReservationItem item : reservation.getReservationItems()) {
            items.add(new ReservationItemResponseDTO(
                    item.getId(),
                    item.getInventoryItem() != null ? item.getInventoryItem().getId() : null,
                    item.getInventoryItem() != null ? item.getInventoryItem().getSerialCode() : null,
                    item.getProduct() != null ? item.getProduct().getNombre() : null,
                    item.getPriceAtMoment() != null ? item.getPriceAtMoment().monto() : null));
        }

        Client client = reservation.getClient();
        return new ReservationResponseDTO(
                reservation.getId(),
                "RES-%06d".formatted(reservation.getId()),
                client != null ? client.getId() : null,
                client != null && client.getNombrePersona() != null
                        ? client.getNombrePersona().nombreCompleto()
                        : null,
                reservation.getBranch() != null ? reservation.getBranch().getId() : null,
                reservation.getStatus(),
                toLocalDateTime(reservation.getStartDate()),
                toLocalDateTime(reservation.getEndDate()),
                reservation.getHour(),
                reservation.getNotes(),
                items);
    }

    private LocalDateTime toLocalDateTime(Date date) {
        return date != null
                ? date.toInstant().atZone(ZoneId.systemDefault()).toLocalDateTime()
                : null;
    }
}
