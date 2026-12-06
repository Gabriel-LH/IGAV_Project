package com.igav.igav_project.Controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDateTime;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@DisplayName("Pruebas de Integracion - Compatibilidad Endpoints Frontend IGAV y Manejo 404")
class FrontendCompatibilityIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    @DisplayName("Debe exponer tiendas, prendas, clientes, usuarios y sastreria desde DataSeeder")
    void servesSeededDataOnFrontendEndpoints() throws Exception {
        mockMvc.perform(get("/api/v1/stores"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(3))))
                .andExpect(jsonPath("$[0].codigoTenant", notNullValue()))
                .andExpect(jsonPath("$[0].nombre", notNullValue()));

        mockMvc.perform(get("/api/v1/garments/store/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(5))))
                .andExpect(jsonPath("$[0].codigoUnico", startsWith("SKU-GAL-")))
                .andExpect(jsonPath("$[0].estado", is("DISPONIBLE")));

        mockMvc.perform(get("/api/v1/customers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(3))));

        mockMvc.perform(get("/api/v1/users"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(3))));

        mockMvc.perform(get("/api/v1/orders"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/tailoring"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Debe crear una orden desde el payload de frontend, listarla y procesar devolucion")
    void createsListsAndReturnsOrderFromFrontendPayload() throws Exception {
        LocalDateTime delivery = LocalDateTime.now().plusHours(1).withNano(0);
        LocalDateTime expectedReturn = delivery.plusDays(3);

        String orderJson = """
                {
                  "storeId": 1,
                  "customerId": 1,
                  "tipo": "ALQUILER",
                  "fechaEntregaAcordada": "%s",
                  "fechaDevolucionAcordada": "%s",
                  "observaciones": "Contrato prueba frontend",
                  "items": [
                    {
                      "garmentId": 1,
                      "tipoItem": "ALQUILER",
                      "precioAplicado": 150.00,
                      "garantiaAplicada": 75.00
                    }
                  ],
                  "createdBy": "SYSTEM"
                }
                """.formatted(delivery.toString(), expectedReturn.toString());

        MvcResult createdResult = mockMvc.perform(post("/api/v1/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id", notNullValue()))
                .andExpect(jsonPath("$.codigoContrato", startsWith("ALQ-")))
                .andExpect(jsonPath("$.estado", is("EN_ALQUILER")))
                .andReturn();

        JsonNode createdNode = objectMapper.readTree(createdResult.getResponse().getContentAsString());
        long orderId = createdNode.get("id").asLong();

        mockMvc.perform(get("/api/v1/orders"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + orderId + ")].codigoContrato", hasSize(1)));

        String returnJson = """
                {
                  "orderId": %d,
                  "montoPenalizacionMora": 0,
                  "incidencias": [],
                  "updatedBy": "SYSTEM"
                }
                """.formatted(orderId);

        mockMvc.perform(post("/api/v1/orders/return")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(returnJson))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.order.estado", is("COMPLETADA")));
    }

    @Test
    @DisplayName("Debe devolver HTTP 404 Not Found y no 500 para rutas inexistentes")
    void returns404InsteadOf500ForMissingRoutes() throws Exception {
        mockMvc.perform(get("/api/v1/ruta-que-no-existe"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status", is(404)));
    }
}
