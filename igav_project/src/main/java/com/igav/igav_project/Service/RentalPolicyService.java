package com.igav.igav_project.Service;

import com.google.common.base.Preconditions;
import com.igav.igav_project.Model.Entity.Commerce.Guarantee.Guarantee;
import com.igav.igav_project.Model.Entity.Commerce.Guarantee.GuaranteeStatus;
import com.igav.igav_project.Model.Entity.Commerce.Guarantee.GuaranteeType;
import com.igav.igav_project.Model.Entity.Commerce.Rental.Rental;
import com.igav.igav_project.Model.Entity.Organization.Tenant.Tenant;
import com.igav.igav_project.Model.Entity.Organization.Tenant.TenantPolicy.LateFeeType;
import com.igav.igav_project.Model.Entity.Organization.Tenant.TenantPolicy.RentalsPolicy;
import com.igav.igav_project.Model.Entity.Organization.Tenant.TenantPolicy.TenantPolicy;
import com.igav.igav_project.Repository.TenantPolicyRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDateTime;

/**
 * Servicio de evaluacion de politicas de alquiler, garantias y penalidades por mora.
 * Integra Google Guava Cache para eficiencia de lectura y Preconditions para programacion defensiva.
 *
 * @author IGAV Development Team
 */
@Service
public class RentalPolicyService {

    private static final Logger log = LoggerFactory.getLogger(RentalPolicyService.class);

    private final TenantPolicyRepository tenantPolicyRepository;
    private final RentalPolicyCache rentalPolicyCache;

    public RentalPolicyService(TenantPolicyRepository tenantPolicyRepository) {
        this(tenantPolicyRepository, new RentalPolicyCache());
    }

    @org.springframework.beans.factory.annotation.Autowired
    public RentalPolicyService(TenantPolicyRepository tenantPolicyRepository, RentalPolicyCache rentalPolicyCache) {
        this.tenantPolicyRepository = tenantPolicyRepository;
        this.rentalPolicyCache = rentalPolicyCache != null ? rentalPolicyCache : new RentalPolicyCache();
    }

    /**
     * Obtiene la politica activa de alquileres para el tenant, con cache en memoria (Google Guava).
     *
     * @param tenant Entidad Tenant.
     * @return RentalsPolicy activa o valores por defecto.
     */
    public RentalsPolicy getPolicy(Tenant tenant) {
        if (tenant == null || tenant.getId() == null) {
            return new RentalsPolicy();
        }

        return rentalPolicyCache.get(tenant.getId()).orElseGet(() -> {
            log.debug("Consultando base de datos para politicas de tenant ID: {}", tenant.getId());
            TenantPolicy tenantPolicy = tenantPolicyRepository.findActiveByTenantId(tenant.getId()).orElse(null);
            RentalsPolicy policy = (tenantPolicy != null && tenantPolicy.getRentalsPolicy() != null)
                    ? tenantPolicy.getRentalsPolicy()
                    : new RentalsPolicy();
            rentalPolicyCache.put(tenant.getId(), policy);
            return policy;
        });
    }

    public boolean hasApplicableGuarantee(Rental rental) {
        Preconditions.checkNotNull(rental, "El alquiler no puede ser nulo");
        if (rental.getGuarantees() == null) {
            return false;
        }
        return rental.getGuarantees().stream().anyMatch(guarantee -> {
            if (guarantee.getGuaranteeType() == GuaranteeType.NoAplica
                    || (guarantee.getGuaranteeStatus() != GuaranteeStatus.Custodia
                            && guarantee.getGuaranteeStatus() != GuaranteeStatus.Pendiente)
                    || guarantee.getValue() == null
                    || guarantee.getValue().isBlank()) {
                return false;
            }
            return guarantee.getGuaranteeType() != GuaranteeType.Dinero
                    || parseGuaranteeValue(guarantee).signum() > 0;
        });
    }

    public BigDecimal calculateLateFee(Rental rental, LocalDateTime returnedAt) {
        Preconditions.checkNotNull(rental, "El contrato de alquiler es obligatorio");
        Preconditions.checkNotNull(returnedAt, "La fecha de devolucion fisica es obligatoria");

        RentalsPolicy policy = getPolicy(rental.getTenant());
        long lateHours = Duration.between(rental.getExpectedReturnDate(), returnedAt).toHours();
        long billableHours = lateHours - policy.lateToleranceHours();
        if (billableHours <= 0) {
            return BigDecimal.ZERO;
        }

        long billableDays = (billableHours + 23) / 24;
        BigDecimal rate = BigDecimal.valueOf(policy.lateFeeValue());
        BigDecimal subtotal = rental.getSubTotal().monto();
        if (policy.lateFeeType() == LateFeeType.PERCENTAGEPERDAY) {
            return subtotal.multiply(rate).multiply(BigDecimal.valueOf(billableDays))
                    .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
        }
        if (policy.lateFeeType() == LateFeeType.PERCENTAGEOFTOTALRENTAL) {
            return subtotal.multiply(rate).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
        }
        return rate.multiply(BigDecimal.valueOf(billableDays)).setScale(2, RoundingMode.HALF_UP);
    }

    public BigDecimal getMonetaryGuaranteeBalance(Rental rental) {
        Preconditions.checkNotNull(rental, "El alquiler no puede ser nulo");
        BigDecimal balance = BigDecimal.ZERO;
        if (rental.getGuarantees() == null) {
            return balance;
        }
        for (Guarantee guarantee : rental.getGuarantees()) {
            if (guarantee.getGuaranteeType() == GuaranteeType.Dinero
                    && (guarantee.getGuaranteeStatus() == GuaranteeStatus.Custodia
                            || guarantee.getGuaranteeStatus() == GuaranteeStatus.Pendiente)) {
                balance = balance.add(parseGuaranteeValue(guarantee));
            }
        }
        return balance;
    }

    public void updateGuaranteeStatuses(
            Rental rental, BigDecimal amountRetained, boolean hasDamage, String updatedBy) {
        Preconditions.checkNotNull(rental, "El alquiler no puede ser nulo");
        if (rental.getGuarantees() == null) {
            return;
        }
        BigDecimal retainedRemaining = amountRetained != null ? amountRetained : BigDecimal.ZERO;
        for (Guarantee guarantee : rental.getGuarantees()) {
            BigDecimal guaranteeAmount = guarantee.getGuaranteeType() == GuaranteeType.Dinero
                    ? parseGuaranteeValue(guarantee)
                    : BigDecimal.ZERO;
            if (retainedRemaining.signum() > 0 && guaranteeAmount.signum() > 0) {
                BigDecimal retained = guaranteeAmount.min(retainedRemaining);
                retainedRemaining = retainedRemaining.subtract(retained);
                guarantee.setGuaranteeStatus(GuaranteeStatus.Retenida);
            } else if (hasDamage && guarantee.getGuaranteeType() != GuaranteeType.Dinero) {
                guarantee.setGuaranteeStatus(GuaranteeStatus.Retenida);
            } else {
                guarantee.setGuaranteeStatus(GuaranteeStatus.Devuelta);
            }
            guarantee.setReturnedById(updatedBy);
        }
    }

    private BigDecimal parseGuaranteeValue(Guarantee guarantee) {
        try {
            return new BigDecimal(guarantee.getValue().trim()).max(BigDecimal.ZERO);
        } catch (RuntimeException exception) {
            throw new IllegalStateException("La garantia monetaria " + guarantee.getId()
                    + " tiene un valor que no es numerico.", exception);
        }
    }
}