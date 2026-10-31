package com.igav.igav_project.DAO;

import com.igav.igav_project.Model.Entity.Client.Client;
import java.util.List;
import java.util.Optional;

/**
 * Patron DAO para la administracion y persistencia de clientes finales.
 *
 * @author IGAV Development Team
 */
public interface ClientDAO {
    Optional<Client> findById(Long id);
    Optional<Client> findByDocumentoAndTenantId(String documentoNumero, String tenantId);
    List<Client> findAll();
    List<Client> findByTenantId(String tenantId);
    Client save(Client client);
}