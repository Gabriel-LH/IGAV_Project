package com.igav.igav_project.DAO;

import com.igav.igav_project.Model.Entity.Client.Client;
import com.igav.igav_project.Repository.ClientRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Implementacion concreta del DAO de Clientes.
 *
 * @author IGAV Development Team
 */
@Repository
public class ClientDAOImpl implements ClientDAO {

    private final ClientRepository clientRepository;

    public ClientDAOImpl(ClientRepository clientRepository) {
        this.clientRepository = clientRepository;
    }

    @Override
    public Optional<Client> findById(Long id) {
        return clientRepository.findById(id);
    }

    @Override
    public Optional<Client> findByDocumentoAndTenantId(String documentoNumero, String tenantId) {
        return clientRepository.findByDocumentoIdentidadNumeroAndTenantId(documentoNumero, tenantId);
    }

    @Override
    public List<Client> findAll() {
        return clientRepository.findAll();
    }

    @Override
    public List<Client> findByTenantId(String tenantId) {
        return clientRepository.findByTenantId(tenantId);
    }

    @Override
    public Client save(Client client) {
        return clientRepository.save(client);
    }
}