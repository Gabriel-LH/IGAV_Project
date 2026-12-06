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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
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

    @Test
    @DisplayName("Debe crear usuario con contraseña, requerir activación en primer ingreso y validar credenciales")
    void createsUserAndEnforcesFirstLoginActivation() throws Exception {
        String createUserJson = """
                {
                  "username": "elena.sastre",
                  "nombres": "Elena",
                  "apellidos": "Quispe",
                  "email": "elena.quispe@igav.pe",
                  "rol": "VENDEDOR",
                  "storeId": 1,
                  "password": "TempPass2026!",
                  "requirePasswordChange": true
                }
                """;

        mockMvc.perform(post("/api/v1/users")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createUserJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username", is("elena.sastre")))
                .andExpect(jsonPath("$.rol", is("VENDEDOR")))
                .andExpect(jsonPath("$.mustChangePassword", is(true)));

        // Login con contraseña incorrecta debe retornar 401
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"elena.sastre\",\"password\":\"Incorrecta123\"}"))
                .andExpect(status().isUnauthorized());

        // Login con contraseña temporal debe retornar mustChangePassword = true y token JWT
        MvcResult loginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"elena.sastre\",\"password\":\"TempPass2026!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword", is(true)))
                .andExpect(jsonPath("$.token", notNullValue()))
                .andReturn();

        String tempToken = objectMapper.readTree(loginRes.getResponse().getContentAsString()).get("token").asText();

        // Activar cuenta cambiando contraseña temporal
        mockMvc.perform(post("/api/v1/auth/activate-password")
                        .header("Authorization", "Bearer " + tempToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"TempPass2026!\",\"newPassword\":\"NuevaClave2026!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword", is(false)))
                .andExpect(jsonPath("$.token", notNullValue()));

        // Login con contraseña temporal antigua ahora debe fallar (401)
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"elena.quispe@igav.pe\",\"password\":\"TempPass2026!\"}"))
                .andExpect(status().isUnauthorized());

        // Login con nueva contraseña debe responder mustChangePassword = false
        MvcResult finalLoginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"elena.quispe@igav.pe\",\"password\":\"NuevaClave2026!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword", is(false)))
                .andExpect(jsonPath("$.rol", is("VENDEDOR")))
                .andReturn();

        String activeToken = objectMapper.readTree(finalLoginRes.getResponse().getContentAsString()).get("token").asText();

        // Usuario inexistente o alias genérico NO debe poder iniciar sesión (401)
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"cualquier.usuario\",\"password\":\"admin123\"}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"admin123\"}"))
                .andExpect(status().isUnauthorized());

        // /api/v1/auth/me debe validar usuario activo en BD
        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + activeToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer fake-token"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Debe persistir prendas, clientes, sedes y fichas de sastrería en la base de datos")
    void persistsGarmentsCustomersStoresAndTailoring() throws Exception {
        // 1. Prenda y operaciones PATCH
        String garmentJson = """
                {
                  "codigoUnico": "SKU-TEST-991",
                  "nombre": "Vestido Prueba Persistencia",
                  "descripcion": "Vestido elegante para prueba de integración",
                  "color": "Borgoña",
                  "talla": "M",
                  "precioAlquiler": 290.00,
                  "precioVenta": 1500.00,
                  "categoryName": "Vestidos de Gala",
                  "storeId": 1
                }
                """;
        MvcResult garmentRes = mockMvc.perform(post("/api/v1/garments")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(garmentJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.codigoUnico", is("SKU-TEST-991")))
                .andExpect(jsonPath("$.estado", is("DISPONIBLE")))
                .andReturn();
        long garmentId = objectMapper.readTree(garmentRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(get("/api/v1/garments/store/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + garmentId + ")].codigoUnico", hasSize(1)));

        mockMvc.perform(patch("/api/v1/garments/" + garmentId + "/release"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado", is("DISPONIBLE")));

        mockMvc.perform(patch("/api/v1/garments/" + garmentId + "/reset-wear"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.usosAcumulados", is(0)));

        mockMvc.perform(patch("/api/v1/garments/" + garmentId + "/retire"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado", is("DADO_DE_BAJA")));

        // 2. Cliente
        String customerJson = """
                {
                  "nombres": "Lucia",
                  "apellidos": "Salazar",
                  "tipoDocumento": "DNI",
                  "numeroDocumento": "74859612",
                  "email": "lucia.salazar@igav.pe",
                  "telefono": "+51988777666",
                  "direccion": "Av. Pardo 400, Miraflores",
                  "branchId": 1
                }
                """;
        mockMvc.perform(post("/api/v1/customers")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(customerJson))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/customers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.documentoIdentidad.numero == '74859612')]", hasSize(1)));

        // 3. Sede
        String storeJson = """
                {
                  "codigoTenant": "TENANT-009-MIRA",
                  "nombreComercial": "Sede Prueba Miraflores",
                  "direccion": "Calle Shell 220",
                  "telefono": "+5114445566",
                  "ciudad": "Lima"
                }
                """;
        mockMvc.perform(post("/api/v1/stores")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(storeJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.nombre", is("Sede Prueba Miraflores")));

        mockMvc.perform(get("/api/v1/stores"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.nombre == 'Sede Prueba Miraflores')]", hasSize(1)));

        // 4. Sastrería
        String tailoringJson = """
                {
                  "orderCodigo": "ALQ-TEST-01",
                  "clienteNombre": "Lucia Salazar",
                  "prendaNombre": "Vestido Prueba Persistencia",
                  "prendaSku": "SKU-TEST-991",
                  "sastreAsignado": "Maestro Carlos",
                  "bastaPantalonCm": 0,
                  "cinturaCm": 66,
                  "talleSacoCm": 0,
                  "largoMangaCm": 0,
                  "hombroCm": 37,
                  "instruccionesSastre": "Entalle en cintura",
                  "fechaPrueba": "2026-12-06T12:00:00",
                  "estado": "PENDIENTE_MEDICION"
                }
                """;
        MvcResult tailRes = mockMvc.perform(post("/api/v1/tailoring")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(tailoringJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.estado", is("PENDIENTE_MEDICION")))
                .andReturn();
        long tailId = objectMapper.readTree(tailRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(patch("/api/v1/tailoring/" + tailId + "/status")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"estado\":\"ENTALLADO_LISTO_ENTREGA\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado", is("ENTALLADO_LISTO_ENTREGA")));
    }
}
