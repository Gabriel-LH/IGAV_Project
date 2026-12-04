package com.igav.igav_project.Repository;

import com.igav.igav_project.Model.Entity.Organization.Tenant.Tenant;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface TenantRepository extends JpaRepository<Tenant, Long> {

    Optional<Tenant> findBySlug(String slug);

    Optional<Tenant> findByDocumentoIdentidadNumero(String numero);
}
