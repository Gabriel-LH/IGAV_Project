package com.igav.igav_project.Security;

import com.igav.igav_project.Model.Entity.Client.Client;
import com.igav.igav_project.Model.Entity.Client.ClientStatus;
import com.igav.igav_project.Model.Shared.ValueObjects.NombrePersona;
import com.igav.igav_project.Repository.ClientRepository;
import com.igav.igav_project.Service.ClientReportService;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.usermodel.WorkbookFactory;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.io.ByteArrayInputStream;
import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@DisplayName("Pruebas de Integracion de Seguridad OWASP, JWT y Monitoreo HTTP")
class SecurityIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Test
    @DisplayName("Debe rechazar acceso sin token JWT a reporte de clientes con HTTP 401")
    void rejectsUnauthorizedAccessToClientExcelReport() throws Exception {
        mockMvc.perform(get("/api/v1/customers/report.xlsx"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().exists("X-Correlation-ID"));
    }

    @Test
    @DisplayName("Debe permitir descargar reporte de clientes con token JWT Bearer valido")
    void allowsAuthorizedAccessWithValidJwt() throws Exception {
        String token = jwtTokenProvider.generateToken("admin.saas@igav.pe", "SUPER_ADMIN", 1L, "Admin SaaS");

        mockMvc.perform(get("/api/v1/customers/report.xlsx")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type",
                        containsString("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")));
    }

    @Test
    @DisplayName("Debe rechazar token manipulado en /api/v1/auth/me y validar login incorrecto")
    void validatesAuthEndpointsSecurity() throws Exception {
        mockMvc.perform(get("/api/v1/auth/me")
                        .header("Authorization", "Bearer invalid.jwt.token"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"\",\"password\":\"\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"desconocido@igav.pe\",\"password\":\"clave_incorrecta\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Debe incluir cabeceras de seguridad OWASP y exponer endpoints de monitoreo UP")
    void verifiesOwaspHeadersAndMonitoringEndpoints() throws Exception {
        mockMvc.perform(get("/api/v1/monitoring/summary"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "SAMEORIGIN"))
                .andExpect(header().string("X-Correlation-ID", notNullValue()))
                .andExpect(jsonPath("$.status").value("UP"));

        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));

        mockMvc.perform(get("/actuator/prometheus"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("jvm_memory_used_bytes")));
    }

    @Test
    @DisplayName("ClientReportService debe neutralizar Formula Injection (CWE-1236) al exportar Excel")
    void clientReportServiceNeutralizesExcelFormulaInjection() throws Exception {
        ClientRepository repo = mock(ClientRepository.class);
        Client maliciousClient = Client.builder()
                .id(99L)
                .nombrePersona(NombrePersona.natural("=CMD|' /C calc'!A0", "Test"))
                .email("+malicioso@example.com")
                .telefono("-51999111222")
                .clientStatus(ClientStatus.ACTIVE)
                .build();
        when(repo.findAll()).thenReturn(List.of(maliciousClient));

        byte[] xlsx = new ClientReportService(repo, new SecuritySanitizer()).generateExcelReport();

        try (Workbook wb = WorkbookFactory.create(new ByteArrayInputStream(xlsx))) {
            var row = wb.getSheetAt(0).getRow(1);
            assertEquals("'=CMD|' /C calc'!A0 Test", row.getCell(1).getStringCellValue());
            assertEquals("'+malicioso@example.com", row.getCell(4).getStringCellValue());
            assertEquals("'-51999111222", row.getCell(5).getStringCellValue());
        }
    }
}
