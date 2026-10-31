package com.igav.igav_project.Controller;

import com.igav.igav_project.DAO.InventoryDAO;
import com.igav.igav_project.DAO.RentalDAO;
import com.igav.igav_project.DTO.RentalResponseDTO;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryItem;
import com.igav.igav_project.Service.ExcelReportService;
import com.igav.igav_project.Service.RentalResponseMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.List;

/**
 * Controlador REST para la generacion y descarga de reportes ejecutivos en formato Microsoft Excel (.xlsx).
 * Utiliza Apache POI para procesar reportes de alquileres e inventario (RF-14).
 *
 * @author IGAV Development Team
 * @version 1.0.0
 */
@RestController
@RequestMapping("/api/v1/reports")
@Tag(name = "Reportes y Auditoria", description = "Endpoints para exportacion de reportes en Excel (.xlsx) con Apache POI")
public class ReportController {

    private final RentalDAO rentalDAO;
    private final InventoryDAO inventoryDAO;
    private final RentalResponseMapper rentalResponseMapper;
    private final ExcelReportService excelReportService;

    public ReportController(
            RentalDAO rentalDAO,
            InventoryDAO inventoryDAO,
            RentalResponseMapper rentalResponseMapper,
            ExcelReportService excelReportService) {
        this.rentalDAO = rentalDAO;
        this.inventoryDAO = inventoryDAO;
        this.rentalResponseMapper = rentalResponseMapper;
        this.excelReportService = excelReportService;
    }

    /**
     * Descarga el reporte general de contratos de alquiler en formato Microsoft Excel (.xlsx).
     *
     * @return Archivo Excel binario como attachment para descarga directa.
     * @throws IOException Si ocurre un error al generar el archivo.
     */
    @GetMapping("/rentals/excel")
    @Operation(summary = "Exportar alquileres a Excel", description = "Genera un libro Microsoft Excel (.xlsx) con el consolidado de alquileres, mora y garantias con Apache POI")
    public ResponseEntity<byte[]> exportRentalsToExcel() throws IOException {
        List<RentalResponseDTO> rentals = rentalDAO.findAll().stream()
                .map(rentalResponseMapper::toResponse)
                .toList();

        byte[] excelBytes = excelReportService.generateRentalsReport(rentals);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"));
        headers.setContentDispositionFormData("attachment", "reporte_alquileres_igav.xlsx");
        headers.setContentLength(excelBytes.length);

        return ResponseEntity.ok()
                .headers(headers)
                .body(excelBytes);
    }

    /**
     * Descarga el reporte de inventario y estado de rotacion en formato Excel (.xlsx).
     *
     * @return Archivo Excel binario con el inventario de vestidos.
     * @throws IOException Si ocurre un error de I/O.
     */
    @GetMapping("/inventory/excel")
    @Operation(summary = "Exportar inventario a Excel", description = "Genera un libro Microsoft Excel (.xlsx) con el estado de inventario, lavanderia y rotacion")
    public ResponseEntity<byte[]> exportInventoryToExcel() throws IOException {
        List<InventoryItem> items = inventoryDAO.findAll();
        byte[] excelBytes = excelReportService.generateInventoryReport(items);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"));
        headers.setContentDispositionFormData("attachment", "reporte_inventario_igav.xlsx");
        headers.setContentLength(excelBytes.length);

        return ResponseEntity.ok()
                .headers(headers)
                .body(excelBytes);
    }
}