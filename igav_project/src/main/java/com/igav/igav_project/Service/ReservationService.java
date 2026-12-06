package com.igav.igav_project.Service;

import com.igav.igav_project.DTO.CreateReservationRequestDTO;
import com.igav.igav_project.DTO.ReservationItemRequestDTO;
import com.igav.igav_project.DTO.ReservationResponseDTO;
import com.igav.igav_project.Exception.DateCollisionException;
import com.igav.igav_project.Exception.InvalidOrderStateException;
import com.igav.igav_project.Exception.ResourceNotFoundException;
import com.igav.igav_project.Model.Entity.Catalog.Product.ProductVariant.ProductVariant;
import com.igav.igav_project.Model.Entity.Client.Client;
import com.igav.igav_project.Model.Entity.Commerce.Operation.CustomerMode;
import com.igav.igav_project.Model.Entity.Commerce.Operation.Operation;
import com.igav.igav_project.Model.Entity.Commerce.Operation.OperationStatus;
import com.igav.igav_project.Model.Entity.Commerce.Operation.OperationType;
import com.igav.igav_project.Model.Entity.Commerce.Operation.PaymentStatus;
import com.igav.igav_project.Model.Entity.Commerce.Rental.RentalStatus;
import com.igav.igav_project.Model.Entity.Commerce.Reservation.Reservation;
import com.igav.igav_project.Model.Entity.Commerce.Reservation.ReservationItem;
import com.igav.igav_project.Model.Entity.Commerce.Reservation.ReservationStatus;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryCondition;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryItem;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryStatus;
import com.igav.igav_project.Model.Entity.Organization.Branch.Branch;
import com.igav.igav_project.Model.Entity.Organization.Tenant.Tenant;
import com.igav.igav_project.Model.Entity.User.User;
import com.igav.igav_project.Model.Shared.ValueObjects.AuditMetadata;
import com.igav.igav_project.Model.Shared.ValueObjects.Moneda;
import com.igav.igav_project.Model.Shared.ValueObjects.TipoMoneda;
import com.igav.igav_project.Repository.BranchRepository;
import com.igav.igav_project.Repository.ClientRepository;
import com.igav.igav_project.Repository.InventoryRepository;
import com.igav.igav_project.Repository.RentalRepository;
import com.igav.igav_project.Repository.ReservationRepository;
import com.igav.igav_project.Repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Servicio de gestión de reservas de prendas para alquiler.
 * Crea la Operación asociada, valida disponibilidad y colisiones de fechas,
 * y permite cancelar reservas confirmadas.
 *
 * @author IGAV Development Team
 */
@Service
public class ReservationService {

    private static final List<RentalStatus> BLOCKING_RENTAL_STATUSES = List.of(
            RentalStatus.ALQUILADO,
            RentalStatus.ATRASADO,
            RentalStatus.RESERVADO_FISICO);

    private final ReservationRepository reservationRepository;
    private final RentalRepository rentalRepository;
    private final InventoryRepository inventoryRepository;
    private final ClientRepository clientRepository;
    private final BranchRepository branchRepository;
    private final UserRepository userRepository;
    private final OperationService operationService;
    private final ReservationResponseMapper responseMapper;

    public ReservationService(
            ReservationRepository reservationRepository,
            RentalRepository rentalRepository,
            InventoryRepository inventoryRepository,
            ClientRepository clientRepository,
            BranchRepository branchRepository,
            UserRepository userRepository,
            OperationService operationService,
            ReservationResponseMapper responseMapper) {
        this.reservationRepository = reservationRepository;
        this.rentalRepository = rentalRepository;
        this.inventoryRepository = inventoryRepository;
        this.clientRepository = clientRepository;
        this.branchRepository = branchRepository;
        this.userRepository = userRepository;
        this.operationService = operationService;
        this.responseMapper = responseMapper;
    }

    /**
     * Crea una nueva reserva confirmada con sus prendas serializadas.
     *
     * @param request Datos de la reserva (cliente, sucursal, periodo e ítems).
     * @return DTO de la reserva creada.
     */
    @Transactional
    public ReservationResponseDTO createReservation(CreateReservationRequestDTO request) {
        if (request == null) {
            throw new IllegalArgumentException("La solicitud de reserva es obligatoria.");
        }
        if (request.branchId() == null || request.clientId() == null || request.userId() == null) {
            throw new IllegalArgumentException("Sucursal, cliente y usuario responsable son obligatorios.");
        }
        if (request.startDate() == null || request.endDate() == null) {
            throw new IllegalArgumentException("Las fechas de inicio y fin son obligatorias.");
        }
        if (!request.endDate().isAfter(request.startDate())) {
            throw new IllegalArgumentException("La fecha de fin debe ser posterior a la fecha de inicio.");
        }
        if (request.items() == null || request.items().isEmpty()) {
            throw new IllegalArgumentException("La reserva requiere al menos una prenda.");
        }

        Client client = clientRepository.findById(request.clientId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Cliente no encontrado con ID: " + request.clientId()));
        Branch branch = branchRepository.findById(request.branchId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Sucursal no encontrada con ID: " + request.branchId()));
        User user = userRepository.findById(request.userId())
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Usuario no encontrado con ID: " + request.userId()));
        Tenant tenant = branch.getTenant();
        TipoMoneda currency = parseCurrency(request.moneda());

        Date startDate = toDate(request.startDate());
        Date endDate = toDate(request.endDate());

        List<InventoryItem> lockedItems = new ArrayList<>();
        List<BigDecimal> prices = new ArrayList<>();
        Set<Long> seenItems = new HashSet<>();
        BigDecimal subtotal = BigDecimal.ZERO;
        for (ReservationItemRequestDTO itemRequest : request.items()) {
            InventoryItem lockedItem = resolveInventoryItem(
                    itemRequest != null ? itemRequest.inventoryItemId() : null,
                    itemRequest != null ? itemRequest.serialCode() : null);
            if (!seenItems.add(lockedItem.getId())) {
                throw new IllegalArgumentException("La prenda " + lockedItem.getSerialCode()
                        + " está repetida en la solicitud.");
            }
            validateItemForReservation(lockedItem, request.startDate(), request.endDate());
            BigDecimal price = resolveItemPrice(itemRequest, lockedItem);
            lockedItems.add(lockedItem);
            prices.add(price);
            subtotal = subtotal.add(price);
        }

        Moneda total = new Moneda(subtotal, currency);
        Operation operation = operationService.create(
                OperationType.RESERVA,
                OperationStatus.PENDIENTE,
                CustomerMode.CLIENTEREGISTRADO,
                PaymentStatus.PENDIENTE,
                tenant,
                branch,
                user,
                client,
                total,
                Moneda.zero(currency),
                total,
                request.createdBy());

        Reservation reservation = Reservation.builder()
                .tenant(tenant)
                .operation(operation)
                .client(client)
                .branch(branch)
                .startDate(startDate)
                .endDate(endDate)
                .hour(request.hour())
                .status(ReservationStatus.CONFIRMADO)
                .operationType(OperationType.RESERVA)
                .notes(request.notes() != null ? request.notes() : "")
                .auditMetadata(AuditMetadata.create(request.createdBy()))
                .build();

        for (int i = 0; i < lockedItems.size(); i++) {
            reservation.getReservationItems().add(buildReservationItem(
                    reservation, lockedItems.get(i), prices.get(i), currency, request.createdBy()));
        }

        return responseMapper.toResponse(reservationRepository.save(reservation));
    }

    @Transactional(readOnly = true)
    public List<ReservationResponseDTO> getAllReservations() {
        return reservationRepository.findAll().stream().map(responseMapper::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<ReservationResponseDTO> getReservationsByBranch(Long branchId) {
        return reservationRepository.findByBranchId(branchId).stream()
                .map(responseMapper::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<ReservationResponseDTO> getReservationsByClient(Long clientId) {
        return reservationRepository.findByClientId(clientId).stream()
                .map(responseMapper::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public ReservationResponseDTO getReservation(Long reservationId) {
        return responseMapper.toResponse(findReservation(reservationId));
    }

    /**
     * Cancela una reserva confirmada. Las prendas no modifican su estado de
     * inventario porque la reserva no lo altera.
     *
     * @param reservationId ID de la reserva.
     * @param cancelledBy   Usuario que cancela.
     * @return DTO de la reserva cancelada.
     */
    @Transactional
    public ReservationResponseDTO cancelReservation(Long reservationId, String cancelledBy) {
        Reservation reservation = reservationRepository.findByIdForUpdate(reservationId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Reserva no encontrada con ID: " + reservationId));
        if (reservation.getStatus() != ReservationStatus.CONFIRMADO) {
            throw new InvalidOrderStateException(
                    "Solo se pueden cancelar reservas confirmadas. Estado actual: "
                            + reservation.getStatus());
        }
        reservation.setStatus(ReservationStatus.CANCELADO);
        AuditMetadata audit = reservation.getAuditMetadata() != null
                ? reservation.getAuditMetadata().update(cancelledBy)
                : AuditMetadata.create(cancelledBy);
        reservation.setAuditMetadata(audit);
        return responseMapper.toResponse(reservationRepository.save(reservation));
    }

    private Reservation findReservation(Long reservationId) {
        return reservationRepository.findById(reservationId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Reserva no encontrada con ID: " + reservationId));
    }

    private ReservationItem buildReservationItem(
            Reservation reservation,
            InventoryItem lockedItem,
            BigDecimal price,
            TipoMoneda currency,
            String createdBy) {
        ProductVariant variant = lockedItem.getProductVariant();
        Moneda priceAtMoment = new Moneda(price, currency);
        return ReservationItem.builder()
                .reservation(reservation)
                .product(variant.getProduct())
                .productVariant(variant)
                .inventoryItem(lockedItem)
                .quantity(1f)
                .priceAtMoment(priceAtMoment)
                .listPrice(priceAtMoment)
                .totalDiscount(Moneda.zero(currency))
                .reservationStatus(ReservationStatus.CONFIRMADO)
                .isSerial(true)
                .auditMetadata(AuditMetadata.create(createdBy))
                .build();
    }

    private InventoryItem resolveInventoryItem(Long inventoryItemId, String serialCode) {
        if (inventoryItemId != null) {
            return inventoryRepository.findByIdForUpdate(inventoryItemId)
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Prenda de inventario no encontrada: " + inventoryItemId));
        }
        if (serialCode != null && !serialCode.isBlank()) {
            InventoryItem item = inventoryRepository.findBySerialCode(serialCode.trim())
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "Prenda no encontrada con serie: " + serialCode));
            return inventoryRepository.findByIdForUpdate(item.getId()).orElse(item);
        }
        throw new IllegalArgumentException("Cada prenda debe indicar inventoryItemId o serialCode.");
    }

    private void validateItemForReservation(
            InventoryItem lockedItem, LocalDateTime startDate, LocalDateTime endDate) {
        if (!lockedItem.isForRent()) {
            throw new IllegalArgumentException("La prenda " + lockedItem.getSerialCode()
                    + " no está habilitada para alquiler.");
        }
        if (lockedItem.getInventoryCondition() == InventoryCondition.Dañado
                || lockedItem.getInventoryCondition() == InventoryCondition.Obsoleto) {
            throw new DateCollisionException("La prenda " + lockedItem.getSerialCode()
                    + " está dañada u obsoleta y no puede reservarse.");
        }
        if (lockedItem.getInventoryStatus() == InventoryStatus.EnLavanderia
                && (lockedItem.getAvailableAt() == null || lockedItem.getAvailableAt().isAfter(startDate))) {
            throw new DateCollisionException("La prenda " + lockedItem.getSerialCode()
                    + " seguirá en lavandería al inicio de la reserva.");
        }
        if (lockedItem.getInventoryStatus() != InventoryStatus.Disponible
                && lockedItem.getInventoryStatus() != InventoryStatus.Reservado
                && lockedItem.getInventoryStatus() != InventoryStatus.EnLavanderia) {
            throw new DateCollisionException("La prenda " + lockedItem.getSerialCode()
                    + " no está disponible; estado actual: " + lockedItem.getInventoryStatus());
        }

        boolean rentalCollision = rentalRepository.existsOverlappingRental(
                lockedItem.getId(), startDate, endDate, BLOCKING_RENTAL_STATUSES);
        boolean reservationCollision = reservationRepository.existsOverlappingConfirmedReservation(
                lockedItem.getId(), toDate(startDate), toDate(endDate), ReservationStatus.CONFIRMADO);
        if (rentalCollision || reservationCollision) {
            throw new DateCollisionException("La prenda " + lockedItem.getSerialCode()
                    + " ya está reservada o alquilada durante ese periodo.");
        }
    }

    private BigDecimal resolveItemPrice(ReservationItemRequestDTO itemRequest, InventoryItem lockedItem) {
        BigDecimal price = itemRequest != null && itemRequest.price() != null
                ? itemRequest.price()
                : lockedItem.getProductVariant().getPriceRent();
        if (price == null || price.signum() <= 0) {
            throw new IllegalArgumentException("La prenda " + lockedItem.getSerialCode()
                    + " no tiene precio de alquiler; indique uno en la solicitud.");
        }
        return price;
    }

    private TipoMoneda parseCurrency(String moneda) {
        if (moneda == null || moneda.isBlank()) {
            return TipoMoneda.PEN;
        }
        try {
            return TipoMoneda.fromCodigo(moneda.trim());
        } catch (IllegalStateException exception) {
            throw new IllegalArgumentException("Código de moneda no válido: " + moneda);
        }
    }

    private Date toDate(LocalDateTime date) {
        return Date.from(date.atZone(ZoneId.systemDefault()).toInstant());
    }
}
