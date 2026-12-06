package com.igav.igav_project.Service;

import com.igav.igav_project.DTO.RentalResponseDTO;
import com.igav.igav_project.Model.Entity.Commerce.Rental.RentalStatus;
import com.igav.igav_project.Security.SecuritySanitizer;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("Pruebas Unitarias - Exportacion de Reportes Excel (Apache POI)")
class ExcelReportServiceTest {

    private ExcelReportService excelReportService;

    @BeforeEach
    void setUp() {
        excelReportService = new ExcelReportService(new SecuritySanitizer());
    }

    @Test
    @DisplayName("Debe generar libro Excel valido (.xlsx) con contratos y estilos empresariales")
    void testGenerateRentalsReport() throws IOException {
        RentalResponseDTO sampleRental = new RentalResponseDTO(
                1L,
                "ALQ-001",
                10L,
                "Camila Torres",
                1L,
                "ALQUILER",
                LocalDateTime.now().minusDays(2),
                LocalDateTime.now().plusDays(2),
                null,
                new BigDecimal("250.00"),
                BigDecimal.ZERO,
                new BigDecimal("100.00"),
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                RentalStatus.ALQUILADO,
                List.of()
        );

        byte[] bytes = excelReportService.generateRentalsReport(List.of(sampleRental));

        assertNotNull(bytes);
        assertTrue(bytes.length > 0);

        try (Workbook wb = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
            Sheet sheet = wb.getSheetAt(0);
            assertNotNull(sheet);
            assertEquals("Contratos de Alquiler IGAV", sheet.getSheetName());
            assertEquals("IGAV SaaS - Reporte General de Contratos de Alquiler y Liquidaciones",
                    sheet.getRow(0).getCell(0).getStringCellValue());
            assertEquals("Código Contrato", sheet.getRow(2).getCell(2).getStringCellValue());
        }
    }
}