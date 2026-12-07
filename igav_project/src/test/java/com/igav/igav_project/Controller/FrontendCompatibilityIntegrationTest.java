package com.igav.igav_project.Controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.igav.igav_project.Security.JwtTokenProvider;
import org.junit.jupiter.api.BeforeEach;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@DisplayName("Pruebas de Integracion - Compatibilidad Endpoints Frontend IGAV, RBAC y Seguridad")
class FrontendCompatibilityIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    private String adminToken;
    private String sellerToken;

    @BeforeEach
    void setUpTokens() {
        adminToken = "Bearer " + jwtTokenProvider.generateToken("admin.saas@igav.pe", "SUPER_ADMIN", 1L, "Admin SaaS");
        sellerToken = "Bearer " + jwtTokenProvider.generateToken("gabriel.vendedor@igav.pe", "VENDEDOR", 1L, "Gabriel Vendedor");
    }

    @Test
    @DisplayName("Debe exponer tiendas, prendas, clientes, usuarios, sastreria y conteos con JWT válido")
    void servesSeededDataOnFrontendEndpoints() throws Exception {
        mockMvc.perform(get("/api/v1/stores").header("Authorization", adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(3))))
                .andExpect(jsonPath("$[0].codigoTenant", notNullValue()))
                .andExpect(jsonPath("$[0].nombre", notNullValue()));

        mockMvc.perform(get("/api/v1/garments/store/1").header("Authorization", adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(26))))
                .andExpect(jsonPath("$[0].codigoUnico", startsWith("SKU-GAL-")))
                .andExpect(jsonPath("$[0].estado", is("DISPONIBLE")))
                .andExpect(jsonPath("$[0].imageUrl", startsWith("https://")));

        mockMvc.perform(get("/api/v1/customers").header("Authorization", adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(3))));

        mockMvc.perform(get("/api/v1/users").header("Authorization", adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(3))));

        mockMvc.perform(get("/api/v1/orders").header("Authorization", adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/tailoring").header("Authorization", adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/dashboard/counts").header("Authorization", sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.garmentsCount", greaterThanOrEqualTo(26)))
                .andExpect(jsonPath("$.laundryCount", greaterThanOrEqualTo(2)))
                .andExpect(jsonPath("$.rotationAlertCount", greaterThanOrEqualTo(2)))
                .andExpect(jsonPath("$.customersCount", greaterThanOrEqualTo(3)))
                .andExpect(jsonPath("$.usersCount", greaterThanOrEqualTo(3)));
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
                        .header("Authorization", sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id", notNullValue()))
                .andExpect(jsonPath("$.codigoContrato", startsWith("ALQ-")))
                .andExpect(jsonPath("$.estado", is("EN_ALQUILER")))
                .andReturn();

        JsonNode createdNode = objectMapper.readTree(createdResult.getResponse().getContentAsString());
        long orderId = createdNode.get("id").asLong();

        mockMvc.perform(get("/api/v1/orders").header("Authorization", sellerToken))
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
                        .header("Authorization", sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(returnJson))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.order.estado", is("COMPLETADA")));
    }

    @Test
    @DisplayName("Debe devolver HTTP 404 Not Found con JWT válido para rutas inexistentes y 401 sin token")
    void returns404InsteadOf500ForMissingRoutes() throws Exception {
        mockMvc.perform(get("/api/v1/ruta-que-no-existe")
                        .header("Authorization", adminToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status", is(404)));

        mockMvc.perform(get("/api/v1/users")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/customers")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/orders")).andExpect(status().isUnauthorized());

        // RBAC: VENDEDOR no puede gestionar usuarios
        mockMvc.perform(get("/api/v1/users").header("Authorization", sellerToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status", is(403)));
    }

    @Test
    @DisplayName("Debe crear, editar, restablecer contraseña y activar usuario, bloqueando fuerza bruta con 429")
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

        MvcResult createUserRes = mockMvc.perform(post("/api/v1/users")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createUserJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username", is("elena.sastre")))
                .andExpect(jsonPath("$.rol", is("VENDEDOR")))
                .andExpect(jsonPath("$.mustChangePassword", is(true)))
                .andReturn();

        long createdUserId = objectMapper.readTree(createUserRes.getResponse().getContentAsString()).get("id").asLong();

        // Editar perfil de usuario desde Maestro de Usuarios
        String updateUserJson = """
                {
                  "username": "elena.sastre",
                  "nombres": "Elena Maria",
                  "apellidos": "Quispe Rojas",
                  "email": "elena.quispe@igav.pe",
                  "rol": "ADMIN_TIENDA",
                  "storeId": 2
                }
                """;
        mockMvc.perform(put("/api/v1/users/" + createdUserId)
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(updateUserJson))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombreCompleto", is("Elena Maria Quispe Rojas")))
                .andExpect(jsonPath("$.rol", is("ADMIN_TIENDA")));

        // Restablecer contraseña desde Maestro de Usuarios
        mockMvc.perform(patch("/api/v1/users/" + createdUserId + "/password")
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"newPassword\":\"ResetClave2026!\",\"requirePasswordChange\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword", is(true)));

        // Login con contraseña incorrecta debe retornar 401
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"elena.sastre\",\"password\":\"Incorrecta123\"}"))
                .andExpect(status().isUnauthorized());

        // Login con contraseña restablecida debe retornar mustChangePassword = true y token JWT
        MvcResult loginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"elena.sastre\",\"password\":\"ResetClave2026!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword", is(true)))
                .andExpect(jsonPath("$.token", notNullValue()))
                .andReturn();

        String tempToken = objectMapper.readTree(loginRes.getResponse().getContentAsString()).get("token").asText();

        // Activar cuenta cambiando contraseña temporal
        mockMvc.perform(post("/api/v1/auth/activate-password")
                        .header("Authorization", "Bearer " + tempToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"ResetClave2026!\",\"newPassword\":\"NuevaClave2026!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword", is(false)))
                .andExpect(jsonPath("$.token", notNullValue()));

        // Login con contraseña temporal antigua ahora debe fallar (401)
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"elena.quispe@igav.pe\",\"password\":\"ResetClave2026!\"}"))
                .andExpect(status().isUnauthorized());

        // Login con nueva contraseña debe responder mustChangePassword = false
        MvcResult finalLoginRes = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"elena.quispe@igav.pe\",\"password\":\"NuevaClave2026!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword", is(false)))
                .andExpect(jsonPath("$.rol", is("ADMIN_TIENDA")))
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

        // Rate limiting anti-fuerza bruta: 5 intentos fallidos -> 6to retorna HTTP 429
        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post("/api/v1/auth/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"username\":\"atacante.bruteforce@igav.pe\",\"password\":\"malpass" + i + "\"}"))
                    .andExpect(status().isUnauthorized());
        }
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"atacante.bruteforce@igav.pe\",\"password\":\"otra\"}"))
                .andExpect(status().isTooManyRequests());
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
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(garmentJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.codigoUnico", is("SKU-TEST-991")))
                .andExpect(jsonPath("$.estado", is("DISPONIBLE")))
                .andReturn();
        long garmentId = objectMapper.readTree(garmentRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(get("/api/v1/garments/store/1").header("Authorization", sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + garmentId + ")].codigoUnico", hasSize(1)));

        mockMvc.perform(patch("/api/v1/garments/" + garmentId + "/release").header("Authorization", sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado", is("DISPONIBLE")));

        mockMvc.perform(patch("/api/v1/garments/" + garmentId + "/reset-wear").header("Authorization", adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.usosAcumulados", is(0)));

        mockMvc.perform(patch("/api/v1/garments/" + garmentId + "/retire").header("Authorization", adminToken))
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
                        .header("Authorization", sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(customerJson))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/customers").header("Authorization", sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.documentoIdentidad.numero == '74859612')]", hasSize(1)));

        // 3. Sede (adminToken requerido)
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
                        .header("Authorization", adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(storeJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.nombre", is("Sede Prueba Miraflores")));

        mockMvc.perform(get("/api/v1/stores").header("Authorization", sellerToken))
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
                        .header("Authorization", sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(tailoringJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.estado", is("PENDIENTE_MEDICION")))
                .andReturn();
        long tailId = objectMapper.readTree(tailRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(patch("/api/v1/tailoring/" + tailId + "/status")
                        .header("Authorization", sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"estado\":\"ENTALLADO_LISTO_ENTREGA\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado", is("ENTALLADO_LISTO_ENTREGA")));

        // 5. Consulta rápida de DNI/RUC
        mockMvc.perform(get("/api/v1/customers/lookup")
                        .param("tipo", "DNI")
                        .param("numero", "72839104"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/customers/lookup")
                        .header("Authorization", sellerToken)
                        .param("tipo", "DNI")
                        .param("numero", "72839104"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.found", is(true)))
                .andExpect(jsonPath("$.alreadyRegistered", is(true)))
                .andExpect(jsonPath("$.source", is("BASE_LOCAL")))
                .andExpect(jsonPath("$.nombreCompleto", containsString("Mariana")));

        mockMvc.perform(get("/api/v1/customers/lookup")
                        .header("Authorization", sellerToken)
                        .param("tipo", "DNI")
                        .param("numero", "123"))
                .andExpect(status().isBadRequest());

        // 6. WhatsApp Baileys Gateway & RBAC
        mockMvc.perform(get("/api/v1/whatsapp/status")
                        .header("Authorization", adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.engine", is("BAILEYS")));

        mockMvc.perform(post("/api/v1/whatsapp/connect")
                        .header("Authorization", sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Debe recomendar calzado y accesorios compatibles para vestido y para terno (Completa el Look)")
    void recommendsComplementsForDressAndSuit() throws Exception {
        MvcResult garmentsRes = mockMvc.perform(get("/api/v1/garments/store/1").header("Authorization", sellerToken))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode garmentsNode = objectMapper.readTree(garmentsRes.getResponse().getContentAsString());
        Long dressId = null;
        Long suitId = null;
        for (JsonNode g : garmentsNode) {
            String sku = g.path("codigoUnico").asText("");
            if ("SKU-GAL-006".equals(sku)) {
                dressId = g.get("id").asLong();
            } else if ("SKU-GAL-011".equals(sku)) {
                suitId = g.get("id").asLong();
            }
        }
        org.assertj.core.api.Assertions.assertThat(dressId).isNotNull();
        org.assertj.core.api.Assertions.assertThat(suitId).isNotNull();

        mockMvc.perform(get("/api/v1/garments/recommendations")
                        .header("Authorization", sellerToken)
                        .param("garmentIds", String.valueOf(dressId))
                        .param("storeId", "1")
                        .param("limit", "4"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(3))))
                .andExpect(jsonPath("$[*].estado", everyItem(is("DISPONIBLE"))))
                .andExpect(jsonPath("$[*].complementCategory", everyItem(not(emptyOrNullString()))))
                .andExpect(jsonPath("$[*].matchTag", everyItem(not(emptyOrNullString()))))
                .andExpect(jsonPath("$[*].recommendationReason", everyItem(not(emptyOrNullString()))))
                .andExpect(jsonPath("$[?(@.codigoUnico == 'SKU-GAL-024')]", hasSize(0)))
                .andExpect(jsonPath("$[?(@.codigoUnico == 'SKU-GAL-025')]", hasSize(0)));

        mockMvc.perform(get("/api/v1/garments/recommendations")
                        .header("Authorization", sellerToken)
                        .param("garmentIds", String.valueOf(suitId))
                        .param("storeId", "1")
                        .param("limit", "4"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(3))))
                .andExpect(jsonPath("$[*].estado", everyItem(is("DISPONIBLE"))))
                .andExpect(jsonPath("$[?(@.codigoUnico == 'SKU-GAL-021')]", hasSize(0)))
                .andExpect(jsonPath("$[?(@.codigoUnico == 'SKU-GAL-022')]", hasSize(0)));
    }

    @Test
    @DisplayName("Debe soportar ficha de medidas, consulta QR, adelantos, seguro, firma digital y fotos de devolucion")
    void supportsFullRentalLifecycleWithMeasurementsQrSignaturePartialPaymentAndPhotos() throws Exception {
        // 1. Ficha histórica de medidas del cliente
        String measurementsJson = """
                {
                  "bustoCm": 90,
                  "cinturaCm": 67,
                  "caderaCm": 95,
                  "alturaConTaconCm": 170,
                  "notasCalce": "Ajuste fino en bastas"
                }
                """;
        mockMvc.perform(patch("/api/v1/customers/1/measurements")
                        .header("Authorization", sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(measurementsJson))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.metadata", containsString("medidas")))
                .andExpect(jsonPath("$.metadata", containsString("Ajuste fino en bastas")));

        // 2. Consulta QR en estado disponible
        mockMvc.perform(get("/api/v1/garments/qr/IGAV:SKU-GAL-015")
                        .header("Authorization", sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.garment.codigoUnico", is("SKU-GAL-015")))
                .andExpect(jsonPath("$.suggestedAction", is("CHECKOUT")));

        MvcResult qrRes = mockMvc.perform(get("/api/v1/garments/qr/SKU-GAL-015")
                        .header("Authorization", sellerToken))
                .andExpect(status().isOk())
                .andReturn();
        long garmentId = objectMapper.readTree(qrRes.getResponse().getContentAsString())
                .get("garment").get("id").asLong();

        // 3. Crear orden con grupo de evento, adelanto, descuento pack, seguro de daños y firma inicial
        LocalDateTime delivery = LocalDateTime.now().plusHours(2).withNano(0);
        LocalDateTime expectedReturn = delivery.plusDays(4);
        String orderPayload = """
                {
                  "storeId": 1,
                  "customerId": 1,
                  "tipo": "ALQUILER",
                  "fechaEntregaAcordada": "%s",
                  "fechaDevolucionAcordada": "%s",
                  "grupoEvento": "Boda Familia Valdivia",
                  "fechaEvento": "%s",
                  "descuentoPack": 10.00,
                  "seguroDanos": 15.00,
                  "montoAdelanto": 100.00,
                  "firmaClienteDataUrl": "data:image/png;base64,iVBORw0KGgo=",
                  "items": [
                    {
                      "garmentId": %d,
                      "tipoItem": "ALQUILER",
                      "precioAplicado": 195.00,
                      "garantiaAplicada": 97.50
                    }
                  ],
                  "createdBy": "VENDEDOR"
                }
                """.formatted(
                delivery.toString(),
                expectedReturn.toString(),
                delivery.plusDays(2).toLocalDate().toString(),
                garmentId
        );

        MvcResult createdRes = mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orderPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.grupoEvento", is("Boda Familia Valdivia")))
                .andExpect(jsonPath("$.tieneSeguroDanos", is(true)))
                .andExpect(jsonPath("$.montoAdelanto", is(100.0)))
                .andExpect(jsonPath("$.saldoPendiente", greaterThan(0.0)))
                .andExpect(jsonPath("$.firmaClienteDataUrl", startsWith("data:image/png")))
                .andReturn();
        long orderId = objectMapper.readTree(createdRes.getResponse().getContentAsString()).get("id").asLong();

        // 4. Consulta QR ahora debe sugerir RETURN con la orden activa vinculada
        mockMvc.perform(get("/api/v1/garments/qr/SKU-GAL-015")
                        .header("Authorization", sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.suggestedAction", is("RETURN")))
                .andExpect(jsonPath("$.activeOrder.id", is((int) orderId)));

        // 5. Liquidar saldo pendiente
        mockMvc.perform(patch("/api/v1/orders/" + orderId + "/payment")
                        .header("Authorization", sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"liquidarSaldo\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.saldoPendiente", is(0.0)));

        // 6. Actualizar firma digital
        mockMvc.perform(patch("/api/v1/orders/" + orderId + "/signature")
                        .header("Authorization", sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"firmaClienteDataUrl\":\"data:image/png;base64,UPDATEDSIGN=\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firmaClienteDataUrl", is("data:image/png;base64,UPDATEDSIGN=")));

        // 7. Procesar devolución con evidencia fotográfica
        String returnPayload = """
                {
                  "orderId": %d,
                  "montoPenalizacionMora": 0,
                  "incidencias": [],
                  "evidenciaFotos": ["data:image/jpeg;base64,AAAA"],
                  "updatedBy": "Recepción"
                }
                """.formatted(orderId);
        mockMvc.perform(post("/api/v1/orders/return")
                        .header("Authorization", sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(returnPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.order.evidenciaFotos", hasSize(1)))
                .andExpect(jsonPath("$.order.evidenciaFotos[0]", is("data:image/jpeg;base64,AAAA")));
    }

    @Test
    @DisplayName("Debe crear cliente enviando branchId y storeId simultáneamente sin Type definition error")
    void createCustomerAcceptsBothBranchIdAndStoreIdWithoutJacksonError() throws Exception {
        String customerPayload = """
                {
                  "nombres": "Sherina Alexandra",
                  "apellidos": "Panizo Ccente",
                  "tipoDocumento": "DNI",
                  "numeroDocumento": "72485980",
                  "email": "sherialexa.15@gmail.com",
                  "telefono": "+51925900449",
                  "direccion": "Mz 45B lt 10 Ct 32 Urb Nicolas de Pierola",
                  "branchId": 1,
                  "storeId": 1
                }
                """;

        mockMvc.perform(post("/api/v1/customers")
                        .header("Authorization", sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(customerPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.documentoIdentidad.numero", is("72485980")))
                .andExpect(jsonPath("$.nombrePersona.nombres", is("Sherina Alexandra")))
                .andExpect(jsonPath("$.nombrePersona.apellidos", is("Panizo Ccente")));
    }

    @Test
    @DisplayName("Debe registrar compra directa con garantia cero y marcar la prenda como VENDIDO")
    void createDirectSaleOrderMarksGarmentAsVendidoAndWaivesGuarantee() throws Exception {
        MvcResult garmentsRes = mockMvc.perform(get("/api/v1/garments").header("Authorization", sellerToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode garmentsNode = objectMapper.readTree(garmentsRes.getResponse().getContentAsString());
        Long targetGarmentId = null;
        String targetSku = null;
        double salePrice = 1500.0;
        for (JsonNode g : garmentsNode) {
            if ("SKU-GAL-014".equals(g.get("codigoUnico").asText())) {
                targetGarmentId = g.get("id").asLong();
                targetSku = g.get("codigoUnico").asText();
                salePrice = g.has("precioVenta") ? g.get("precioVenta").asDouble(1500.0) : 1500.0;
                break;
            }
        }
        org.assertj.core.api.Assertions.assertThat(targetGarmentId).isNotNull();

        LocalDateTime delivery = LocalDateTime.now().plusHours(1).withNano(0);
        String salePayload = """
                {
                  "storeId": 1,
                  "customerId": 1,
                  "tipo": "VENTA",
                  "fechaEntregaAcordada": "%s",
                  "fechaDevolucionAcordada": "%s",
                  "items": [
                    {
                      "garmentId": %d,
                      "tipoItem": "VENTA",
                      "precioAplicado": %s,
                      "garantiaAplicada": 0
                    }
                  ],
                  "createdBy": "VENDEDOR"
                }
                """.formatted(delivery.toString(), delivery.plusDays(1).toString(), targetGarmentId, salePrice);

        mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(salePayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tipo", is("VENTA")))
                .andExpect(jsonPath("$.estado", is("COMPLETADA")))
                .andExpect(jsonPath("$.montoGarantiaTotal", is(0)))
                .andExpect(jsonPath("$.items[0].tipoItem", is("VENTA")))
                .andExpect(jsonPath("$.items[0].garantiaAplicada", is(0)));

        mockMvc.perform(get("/api/v1/garments/qr/" + targetSku).header("Authorization", sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.garment.estado", is("VENDIDO")));
    }

    @Test
    @DisplayName("Debe convertir un alquiler activo en compra definitiva descontando lo ya pagado")
    void convertActiveRentalToSaleUpdatesGarmentAndCreditsPriorPayment() throws Exception {
        MvcResult garmentsRes = mockMvc.perform(get("/api/v1/garments").header("Authorization", sellerToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode garmentsNode = objectMapper.readTree(garmentsRes.getResponse().getContentAsString());
        Long targetGarmentId = null;
        String targetSku = null;
        double rentalPrice = 300.0;
        double guarantee = 150.0;
        for (JsonNode g : garmentsNode) {
            if ("SKU-GAL-016".equals(g.get("codigoUnico").asText())) {
                targetGarmentId = g.get("id").asLong();
                targetSku = g.get("codigoUnico").asText();
                rentalPrice = g.get("precioAlquiler").asDouble(300.0);
                guarantee = g.get("depositoGarantia").asDouble(150.0);
                break;
            }
        }
        org.assertj.core.api.Assertions.assertThat(targetGarmentId).isNotNull();

        LocalDateTime delivery = LocalDateTime.now().plusHours(2).withNano(0);
        LocalDateTime expectedReturn = delivery.plusDays(3);
        String rentalPayload = """
                {
                  "storeId": 1,
                  "customerId": 1,
                  "tipo": "ALQUILER",
                  "fechaEntregaAcordada": "%s",
                  "fechaDevolucionAcordada": "%s",
                  "items": [
                    {
                      "garmentId": %d,
                      "tipoItem": "ALQUILER",
                      "precioAplicado": %s,
                      "garantiaAplicada": %s
                    }
                  ],
                  "createdBy": "VENDEDOR"
                }
                """.formatted(delivery.toString(), expectedReturn.toString(), targetGarmentId, rentalPrice, guarantee);

        MvcResult createdRes = mockMvc.perform(post("/api/v1/orders")
                        .header("Authorization", sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(rentalPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tipo", is("ALQUILAR")))
                .andReturn();
        long orderId = objectMapper.readTree(createdRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/v1/orders/" + orderId + "/convert-to-sale")
                        .header("Authorization", sellerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"liquidarDiferencia\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(true)))
                .andExpect(jsonPath("$.diferenciaAPagar", greaterThanOrEqualTo(0.0)))
                .andExpect(jsonPath("$.order.tipo", is("VENTA")))
                .andExpect(jsonPath("$.order.estado", is("COMPLETADA")))
                .andExpect(jsonPath("$.order.montoGarantiaTotal", is(0)))
                .andExpect(jsonPath("$.order.items[0].tipoItem", is("VENTA")));

        mockMvc.perform(get("/api/v1/garments/qr/" + targetSku).header("Authorization", sellerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.garment.estado", is("VENDIDO")));
    }
}
