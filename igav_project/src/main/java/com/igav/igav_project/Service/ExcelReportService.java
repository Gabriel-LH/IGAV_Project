package com.igav.igav_project.Service;

import com.igav.igav_project.DTO.RentalResponseDTO;
import com.igav.igav_project.Model.Entity.Inventory.InventoryItem.InventoryItem;
import com.igav.igav_project.Monitoring.IgavMetricsService;
import com.igav.igav_project.Security.SecuritySanitizer;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFFont;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * Servicio empresarial para generacion y exportacion de reportes en hojas de calculo Microsoft Excel (.xlsx)
 * utilizando Apache POI (HSSF / XSSF / OOXML).
 *
 * Implementa consideraciones rigurosas de seguridad:
 * - Proteccion activa contra CSV/Excel Formula Injection (CWE-1236) mediante {@link SecuritySanitizer}.
 * - Formato contable con moneda peruana (PEN - S/) y fechas ISO.
 * - Diseno estetico ejecutivo con cabeceras estilizadas y filas alternadas.
 *
 * @author IGAV Development Team
 * @version 1.0.0
 */
@Service
public class ExcelReportService {

    private static final Logger log = LoggerFactory.getLogger(ExcelReportService.class);
    private static final DateTimeFormatter DATE_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

    private final SecuritySanitizer securitySanitizer;

    @Autowired(required = false)
    private IgavMetricsService metricsService;

    public ExcelReportService(SecuritySanitizer securitySanitizer) {
        this.securitySanitizer = securitySanitizer;
    }

    /**
     * Genera un reporte completo en formato Microsoft Excel (.xlsx) con los contratos de alquiler registrados.
     *
     * @param rentals Lista de contratos u ordenes.
     * @return Arreglo de bytes del archivo Excel generado.
     * @throws IOException Si ocurre un error al procesar el stream binario.
     */
    public byte[] generateRentalsReport(List<RentalResponseDTO> rentals) throws IOException {
        long startNanos = System.nanoTime();
        log.info("Generando reporte Excel de {} contratos de alquiler con Apache POI...", rentals.size());

        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Contratos de Alquiler IGAV");
            sheet.setDisplayGridlines(true);

            // Estilos
            CellStyle titleStyle = createTitleStyle(workbook);
            CellStyle headerStyle = createHeaderStyle(workbook);
            CellStyle dataStyle = createDataStyle(workbook);
            CellStyle currencyStyle = createCurrencyStyle(workbook);
            CellStyle dateStyle = createDateStyle(workbook);

            // Fila de Titulo Principal
            Row titleRow = sheet.createRow(0);
            Cell titleCell = titleRow.createCell(0);
            titleCell.setCellValue("IGAV SaaS - Reporte General de Contratos de Alquiler y Liquidaciones");
            titleCell.setCellStyle(titleStyle);

            // Fila de Encabezados
            Row headerRow = sheet.createRow(2);
            String[] headers = {
                    "ID Contrato",
                    "Cliente",
                    "Código Contrato",
                    "Sucursal ID",
                    "Fecha Salida",
                    "Fecha Devolucion",
                    "Subtotal (S/)",
                    "Mora Liquidada (S/)",
                    "Garantia Aplicada (S/)",
                    "Estado Actual",
                    "Prendas Alquiladas"
            };

            for (int i = 0; i < headers.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
                cell.setCellStyle(headerStyle);
            }

            // Filas de Datos
            int rowIdx = 3;
            for (RentalResponseDTO rental : rentals) {
                Row row = sheet.createRow(rowIdx++);

                // ID
                Cell c0 = row.createCell(0);
                c0.setCellValue(rental.id() != null ? rental.id() : 0);
                c0.setCellStyle(dataStyle);

                // Cliente (Sanitizado contra Formula Injection)
                Cell c1 = row.createCell(1);
                c1.setCellValue(securitySanitizer.sanitizeForSpreadsheet(rental.clienteNombreCompleto()));
                c1.setCellStyle(dataStyle);

                // Documento (Sanitizado)
                Cell c2 = row.createCell(2);
                c2.setCellValue(securitySanitizer.sanitizeForSpreadsheet(rental.codigoAlquiler()));
                c2.setCellStyle(dataStyle);

                // Sucursal
                Cell c3 = row.createCell(3);
                c3.setCellValue(rental.branchId() != null ? rental.branchId() : 0);
                c3.setCellStyle(dataStyle);

                // Fechas
                Cell c4 = row.createCell(4);
                c4.setCellValue(rental.fechaSalida() != null ? rental.fechaSalida().format(DATE_FORMATTER) : "-");
                c4.setCellStyle(dateStyle);

                Cell c5 = row.createCell(5);
                c5.setCellValue(rental.fechaDevolucionPrevista() != null ? rental.fechaDevolucionPrevista().format(DATE_FORMATTER) : "-");
                c5.setCellStyle(dateStyle);

                // Subtotal
                Cell c6 = row.createCell(6);
                c6.setCellValue(rental.subtotal() != null ? rental.subtotal().doubleValue() : 0.0);
                c6.setCellStyle(currencyStyle);

                // Mora
                Cell c7 = row.createCell(7);
                c7.setCellValue(rental.mora() != null ? rental.mora().doubleValue() : 0.0);
                c7.setCellStyle(currencyStyle);

                // Garantia Aplicada
                Cell c8 = row.createCell(8);
                c8.setCellValue(rental.garantiaAplicada() != null ? rental.garantiaAplicada().doubleValue() : 0.0);
                c8.setCellStyle(currencyStyle);

                // Estado
                Cell c9 = row.createCell(9);
                c9.setCellValue(rental.status() != null ? rental.status().name() : "N/A");
                c9.setCellStyle(dataStyle);

                // Prendas (Conteo / Descripcion)
                Cell c10 = row.createCell(10);
                int itemsCount = rental.items() != null ? rental.items().size() : 0;
                c10.setCellValue(itemsCount + " prenda(s)");
                c10.setCellStyle(dataStyle);
            }

            // Auto-ajustar ancho de columnas
            for (int i = 0; i < headers.length; i++) {
                sheet.autoSizeColumn(i);
                // Dar margen adicional para evitar truncamiento
                sheet.setColumnWidth(i, Math.min(sheet.getColumnWidth(i) + 1200, 10000));
            }

            workbook.write(out);
            log.info("Reporte Excel de alquileres generado exitosamente ({} bytes).", out.size());
            if (metricsService != null) {
                metricsService.recordExcelReport("rentals", (System.nanoTime() - startNanos) / 1_000_000L);
            }
            return out.toByteArray();
        }
    }

    /**
     * Genera un reporte en Microsoft Excel (.xlsx) con el estado del inventario de prendas de gala.
     *
     * @param items Lista de prendas en inventario.
     * @return Arreglo de bytes del archivo Excel generado.
     * @throws IOException Si ocurre un error en el stream.
     */
    public byte[] generateInventoryReport(List<InventoryItem> items) throws IOException {
        long startNanos = System.nanoTime();
        log.info("Generando reporte Excel de {} items de inventario con Apache POI...", items.size());

        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Inventario de Prendas IGAV");
            sheet.setDisplayGridlines(true);

            CellStyle titleStyle = createTitleStyle(workbook);
            CellStyle headerStyle = createHeaderStyle(workbook);
            CellStyle dataStyle = createDataStyle(workbook);

            // Titulo
            Row titleRow = sheet.createRow(0);
            Cell titleCell = titleRow.createCell(0);
            titleCell.setCellValue("IGAV SaaS - Inventario de Prendas de Gala, Rotacion y Mantenimiento");
            titleCell.setCellStyle(titleStyle);

            // Encabezados
            Row headerRow = sheet.createRow(2);
            String[] headers = {
                    "ID",
                    "Codigo Serial",
                    "Estado Inventario",
                    "Condicion Fisica",
                    "Uso Acumulado (Veces)",
                    "Apto Alquiler",
                    "Disponible Desde"
            };

            for (int i = 0; i < headers.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
                cell.setCellStyle(headerStyle);
            }

            // Filas
            int rowIdx = 3;
            for (InventoryItem item : items) {
                Row row = sheet.createRow(rowIdx++);

                Cell c0 = row.createCell(0);
                c0.setCellValue(item.getId() != null ? item.getId() : 0);
                c0.setCellStyle(dataStyle);

                Cell c1 = row.createCell(1);
                c1.setCellValue(securitySanitizer.sanitizeForSpreadsheet(item.getSerialCode()));
                c1.setCellStyle(dataStyle);

                Cell c2 = row.createCell(2);
                c2.setCellValue(item.getInventoryStatus() != null ? item.getInventoryStatus().name() : "N/A");
                c2.setCellStyle(dataStyle);

                Cell c3 = row.createCell(3);
                c3.setCellValue(item.getInventoryCondition() != null ? item.getInventoryCondition().name() : "N/A");
                c3.setCellStyle(dataStyle);

                Cell c4 = row.createCell(4);
                c4.setCellValue(item.getUsageCount());
                c4.setCellStyle(dataStyle);

                Cell c5 = row.createCell(5);
                c5.setCellValue(item.isForRent() ? "SI" : "NO");
                c5.setCellStyle(dataStyle);

                Cell c6 = row.createCell(6);
                c6.setCellValue(item.getAvailableAt() != null ? item.getAvailableAt().format(DATE_FORMATTER) : "Disponible Inmediato");
                c6.setCellStyle(dataStyle);
            }

            for (int i = 0; i < headers.length; i++) {
                sheet.autoSizeColumn(i);
                sheet.setColumnWidth(i, Math.min(sheet.getColumnWidth(i) + 1200, 10000));
            }

            workbook.write(out);
            if (metricsService != null) {
                metricsService.recordExcelReport("inventory", (System.nanoTime() - startNanos) / 1_000_000L);
            }
            return out.toByteArray();
        }
    }

    private CellStyle createTitleStyle(Workbook wb) {
        CellStyle style = wb.createCellStyle();
        XSSFFont font = (XSSFFont) wb.createFont();
        font.setFontName("Calibri");
        font.setFontHeightInPoints((short) 16);
        font.setBold(true);
        font.setColor(IndexedColors.DARK_BLUE.getIndex());
        style.setFont(font);
        return style;
    }

    private CellStyle createHeaderStyle(Workbook wb) {
        CellStyle style = wb.createCellStyle();
        XSSFFont font = (XSSFFont) wb.createFont();
        font.setFontName("Calibri");
        font.setFontHeightInPoints((short) 11);
        font.setBold(true);
        font.setColor(IndexedColors.WHITE.getIndex());
        style.setFont(font);
        style.setFillForegroundColor(IndexedColors.DARK_BLUE.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
        style.setAlignment(HorizontalAlignment.CENTER);
        style.setVerticalAlignment(VerticalAlignment.CENTER);
        style.setBorderBottom(BorderStyle.THIN);
        style.setBorderTop(BorderStyle.THIN);
        style.setBorderLeft(BorderStyle.THIN);
        style.setBorderRight(BorderStyle.THIN);
        return style;
    }

    private CellStyle createDataStyle(Workbook wb) {
        CellStyle style = wb.createCellStyle();
        Font font = wb.createFont();
        font.setFontName("Calibri");
        font.setFontHeightInPoints((short) 10);
        style.setFont(font);
        style.setBorderBottom(BorderStyle.THIN);
        style.setBorderTop(BorderStyle.THIN);
        style.setBorderLeft(BorderStyle.THIN);
        style.setBorderRight(BorderStyle.THIN);
        return style;
    }

    private CellStyle createCurrencyStyle(Workbook wb) {
        CellStyle style = createDataStyle(wb);
        DataFormat format = wb.createDataFormat();
        style.setDataFormat(format.getFormat("\"S/\" #,##0.00"));
        style.setAlignment(HorizontalAlignment.RIGHT);
        return style;
    }

    private CellStyle createDateStyle(Workbook wb) {
        CellStyle style = createDataStyle(wb);
        style.setAlignment(HorizontalAlignment.CENTER);
        return style;
    }
}