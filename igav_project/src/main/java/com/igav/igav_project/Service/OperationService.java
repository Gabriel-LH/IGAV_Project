package com.igav.igav_project.Service;

import com.igav.igav_project.Model.Entity.Client.Client;
import com.igav.igav_project.Model.Entity.Commerce.Operation.CustomerMode;
import com.igav.igav_project.Model.Entity.Commerce.Operation.Operation;
import com.igav.igav_project.Model.Entity.Commerce.Operation.OperationStatus;
import com.igav.igav_project.Model.Entity.Commerce.Operation.OperationType;
import com.igav.igav_project.Model.Entity.Commerce.Operation.PaymentStatus;
import com.igav.igav_project.Model.Entity.Organization.Branch.Branch;
import com.igav.igav_project.Model.Entity.Organization.Tenant.Tenant;
import com.igav.igav_project.Model.Entity.User.User;
import com.igav.igav_project.Model.Shared.ValueObjects.AuditMetadata;
import com.igav.igav_project.Model.Shared.ValueObjects.Moneda;
import com.igav.igav_project.Repository.OperationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Date;

/**
 * Servicio encargado de crear y persistir las Operaciones de negocio que
 * agrupan reservas, alquileres, ventas y pagos.
 *
 * @author IGAV Development Team
 */
@Service
public class OperationService {

    private final OperationRepository operationRepository;

    public OperationService(OperationRepository operationRepository) {
        this.operationRepository = operationRepository;
    }

    /**
     * Crea y persiste una nueva operación con sus totales y metadatos de auditoría.
     *
     * @param operationType  Tipo de operación (RESERVA, ALQUILER, VENTA, etc.).
     * @param operationStatus Estado inicial de la operación.
     * @param customerMode   Modo de cliente (registrado o general).
     * @param paymentStatus  Estado de pago inicial.
     * @param tenant         Tenant propietario.
     * @param branch         Sucursal donde ocurre la operación.
     * @param user           Usuario responsable (vendedor/asesor).
     * @param client         Cliente asociado.
     * @param subTotal       Subtotal de la operación (puede ser null).
     * @param discountAmount Descuento aplicado (puede ser null).
     * @param totalAmount    Total de la operación (obligatorio).
     * @param createdBy      Usuario o sistema creador.
     * @return Operación persistida.
     */
    @Transactional
    public Operation create(
            OperationType operationType,
            OperationStatus operationStatus,
            CustomerMode customerMode,
            PaymentStatus paymentStatus,
            Tenant tenant,
            Branch branch,
            User user,
            Client client,
            Moneda subTotal,
            Moneda discountAmount,
            Moneda totalAmount,
            String createdBy) {
        if (totalAmount == null) {
            throw new IllegalArgumentException("El total de la operación es obligatorio.");
        }
        Operation operation = Operation.builder()
                .tenant(tenant)
                .branch(branch)
                .user(user)
                .operationType(operationType)
                .customerMode(customerMode)
                .client(client)
                .operationStatus(operationStatus)
                .paymentStatus(paymentStatus)
                .subTotal(subTotal)
                .discountAmount(discountAmount)
                .totalAmount(totalAmount)
                .ocurredAt(new Date())
                .configSnapshot("{}")
                .policySnapshot("{}")
                .auditMetadata(AuditMetadata.create(createdBy))
                .build();
        return operationRepository.save(operation);
    }
}
