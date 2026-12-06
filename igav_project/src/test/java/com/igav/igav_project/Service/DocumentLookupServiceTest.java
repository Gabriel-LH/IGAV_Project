package com.igav.igav_project.Service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.igav.igav_project.DTO.DocumentLookupResponseDTO;
import com.igav.igav_project.Model.Entity.Client.Client;
import com.igav.igav_project.Model.Entity.Client.ClientStatus;
import com.igav.igav_project.Model.Shared.ValueObjects.DocumentoIdentidad;
import com.igav.igav_project.Model.Shared.ValueObjects.NombrePersona;
import com.igav.igav_project.Model.Shared.ValueObjects.TipoDocumento;
import com.igav.igav_project.Repository.ClientRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@DisplayName("Pruebas Unitarias - Consulta Automática DNI/RUC Perú")
class DocumentLookupServiceTest {

    private ClientRepository clientRepository;
    private ObjectMapper objectMapper;
    private DocumentLookupService lookupService;

    @BeforeEach
    void setUp() {
        clientRepository = mock(ClientRepository.class);
        objectMapper = new ObjectMapper();
        lookupService = new DocumentLookupService(clientRepository, objectMapper, "decolecta", "");
    }

    @Test
    @DisplayName("Debe retornar datos de base de datos local cuando el DNI ya está registrado")
    void returnsLocalClientWhenAlreadyRegistered() {
        Client seeded = Client.builder()
                .id(1L)
                .documentoIdentidad(new DocumentoIdentidad(TipoDocumento.DNI, "72839104"))
                .nombrePersona(NombrePersona.natural("Mariana Sofia", "Valdivia Pastor"))
                .email("marianavaldivia@gala.pe")
                .telefono("+51981234567")
                .clientStatus(ClientStatus.ACTIVE)
                .build();
        when(clientRepository.findAll()).thenReturn(List.of(seeded));

        DocumentLookupResponseDTO res = lookupService.lookup("DNI", "72839104");

        assertTrue(res.found());
        assertTrue(res.alreadyRegistered());
        assertEquals(1L, res.existingCustomerId());
        assertEquals("BASE_LOCAL", res.source());
        assertEquals("Mariana Sofia", res.nombres());
        assertEquals("Valdivia Pastor", res.apellidos());
    }

    @Test
    @DisplayName("Debe validar longitud de DNI, RUC y rechazar tipos no soportados")
    void validatesDocumentFormatsAndUnsupportedTypes() {
        assertThrows(IllegalArgumentException.class, () -> lookupService.lookup("DNI", "123"));
        assertThrows(IllegalArgumentException.class, () -> lookupService.lookup("RUC", "20601234"));
        assertThrows(IllegalArgumentException.class, () -> lookupService.lookup("PASAPORTE", "P123456"));
    }

    @Test
    @DisplayName("Debe parsear correctamente payloads JSON de DNI (RENIEC) y RUC (SUNAT)")
    void parsesExternalDniAndRucPayloadsCorrectly() throws Exception {
        JsonNode dniJson = objectMapper.readTree("""
                {
                  "nombres": "JONY JAVIER",
                  "apellidoPaterno": "GONZALES",
                  "apellidoMaterno": "GONZALES",
                  "numeroDocumento": "70123456"
                }
                """);
        DocumentLookupResponseDTO dniDto = lookupService.parseExternalPayload("DNI", "70123456", dniJson, "DECOLECTA");
        assertNotNull(dniDto);
        assertTrue(dniDto.found());
        assertFalse(dniDto.alreadyRegistered());
        assertEquals("Jony Javier", dniDto.nombres());
        assertEquals("Gonzales Gonzales", dniDto.apellidos());
        assertEquals("Jony Javier Gonzales Gonzales", dniDto.nombreCompleto());

        JsonNode rucJson = objectMapper.readTree("""
                {
                  "razonSocial": "TEXTILES SAN ISIDRO S.A.C.",
                  "direccion": "AV CONQUISTADORES 780",
                  "distrito": "SAN ISIDRO",
                  "provincia": "LIMA",
                  "departamento": "LIMA",
                  "estado": "ACTIVO",
                  "condicion": "HABIDO"
                }
                """);
        DocumentLookupResponseDTO rucDto = lookupService.parseExternalPayload("RUC", "20601234567", rucJson, "APIS_NET_PE");
        assertNotNull(rucDto);
        assertTrue(rucDto.found());
        assertEquals("RUC", rucDto.tipoDocumento());
        assertEquals("Textiles San Isidro S.A.C.", rucDto.nombreCompleto());
        assertEquals("ACTIVO", rucDto.estadoSunat());
        assertTrue(rucDto.direccion().contains("San Isidro"));
    }
}
