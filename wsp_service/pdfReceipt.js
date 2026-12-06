import PDFDocument from 'pdfkit';

function formatMoney(value) {
    const num = Number(value || 0);
    return `S/ ${Number.isFinite(num) ? num.toFixed(2) : '0.00'}`;
}

function formatDateText(value) {
    if (!value) return '-';
    return String(value).replace('T', ' ').slice(0, 16);
}

/**
 * Genera una boleta/constancia PDF editorial en memoria para enviarla como documento por WhatsApp.
 */
export function generateReceiptPdfBuffer(data) {
    return new Promise((resolve, reject) => {
        try {
            const doc = new PDFDocument({ size: 'A4', margin: 48 });
            const chunks = [];

            doc.on('data', (chunk) => chunks.push(chunk));
            doc.on('end', () => resolve(Buffer.concat(chunks)));
            doc.on('error', reject);

            const contractCode = data.contractCode || 'ALQ-000001';
            const clientName = data.clientName || 'Cliente IGAV';
            const clientDocument = data.clientDocument || '-';
            const storeName = data.storeName || 'Sede Central - San Isidro';
            const eventDate = formatDateText(data.eventDate || data.date);
            const returnDate = formatDateText(data.returnDate || data.date);
            const issuedAt = new Date().toLocaleString('es-PE', { timeZone: 'America/Lima' });

            // Banda superior obsidiana + acento oro florentino
            doc.rect(0, 0, doc.page.width, 112).fill('#141312');
            doc.rect(0, 112, doc.page.width, 4).fill('#C4A47C');

            doc.fillColor('#E5C9A4')
                .font('Times-Bold')
                .fontSize(22)
                .text('I.G.A.V. ATELIER', 48, 34);

            doc.fillColor('#D8D1C5')
                .font('Helvetica')
                .fontSize(9.5)
                .text('SISTEMA INTEGRAL DE ALQUILER DE ALTA COSTURA Y ETIQUETA', 48, 62);

            doc.fillColor('#E5C9A4')
                .font('Helvetica-Bold')
                .fontSize(11)
                .text('BOLETA / CONSTANCIA DE ALQUILER', 330, 38, { align: 'right', width: 217 });

            doc.fillColor('#F6F4EE')
                .font('Courier-Bold')
                .fontSize(13)
                .text(contractCode, 330, 56, { align: 'right', width: 217 });

            doc.fillColor('#A8A096')
                .font('Helvetica')
                .fontSize(8.5)
                .text(`Emitido: ${issuedAt}`, 330, 76, { align: 'right', width: 217 });

            // Datos del cliente y contrato
            let y = 140;
            doc.roundedRect(48, y, 499, 96, 4).fillAndStroke('#FAF8F5', '#D8D1C5');

            doc.fillColor('#85623A').font('Helvetica-Bold').fontSize(8.5)
                .text('CLIENTE', 64, y + 14)
                .text('DOCUMENTO', 310, y + 14)
                .text('SEDE DE ATENCION', 64, y + 52)
                .text('RETIRO / DEVOLUCION', 310, y + 52);

            doc.fillColor('#1A1817').font('Helvetica-Bold').fontSize(10.5)
                .text(clientName, 64, y + 27, { width: 235 });
            doc.font('Courier').fontSize(10.5)
                .text(clientDocument, 310, y + 27, { width: 220 });

            doc.font('Helvetica').fontSize(10)
                .text(storeName, 64, y + 65, { width: 235 })
                .text(`${eventDate}  ->  ${returnDate}`, 310, y + 65, { width: 220 });

            // Detalle de prendas
            y = 258;
            doc.fillColor('#141312').rect(48, y, 499, 26).fill();
            doc.fillColor('#E5C9A4').font('Helvetica-Bold').fontSize(9)
                .text('CODIGO', 60, y + 8)
                .text('PRENDA DE GALA / DETALLE', 150, y + 8)
                .text('IMPORTE', 445, y + 8, { align: 'right', width: 90 });

            y += 26;
            const rawItems = Array.isArray(data.items) && data.items.length > 0
                ? data.items
                : [{
                    garmentSku: contractCode,
                    garmentName: data.garmentName || 'Vestuario de Gala IGAV',
                    precioAplicado: data.subtotal ?? data.totalAmount ?? 0
                }];

            rawItems.forEach((item, idx) => {
                const bg = idx % 2 === 0 ? '#FFFFFF' : '#F6F4EE';
                doc.rect(48, y, 499, 26).fill(bg);
                doc.moveTo(48, y + 26).lineTo(547, y + 26).strokeColor('#E6E0D6').lineWidth(0.5).stroke();

                const sku = item.garmentSku || item.serialCode || `ITEM-${idx + 1}`;
                const name = item.garmentName || item.productName || 'Prenda de Gala';
                const price = item.precioAplicado ?? item.price ?? 0;

                doc.fillColor('#5C564F').font('Courier').fontSize(9)
                    .text(String(sku), 60, y + 8, { width: 82 });
                doc.fillColor('#1A1817').font('Helvetica').fontSize(9.5)
                    .text(String(name), 150, y + 8, { width: 285 });
                doc.fillColor('#1A1817').font('Courier-Bold').fontSize(9.5)
                    .text(formatMoney(price), 445, y + 8, { align: 'right', width: 90 });
                y += 26;
            });

            // Resumen de importes
            y += 18;
            const subtotal = Number(data.subtotal ?? data.totalAmount ?? 0);
            const deposit = Number(data.depositAmount ?? 0);
            const total = Number(data.totalAmount ?? (subtotal + deposit));

            doc.roundedRect(310, y, 237, 86, 4).fillAndStroke('#FAF8F5', '#C4A47C');

            doc.fillColor('#5C564F').font('Helvetica').fontSize(9.5)
                .text('Subtotal Alquiler:', 326, y + 14)
                .text('Garantia en Custodia:', 326, y + 34);

            doc.fillColor('#1A1817').font('Courier').fontSize(10)
                .text(formatMoney(subtotal), 440, y + 14, { align: 'right', width: 92 })
                .text(formatMoney(deposit), 440, y + 34, { align: 'right', width: 92 });

            doc.moveTo(326, y + 54).lineTo(532, y + 54).strokeColor('#D8D1C5').stroke();

            doc.fillColor('#141312').font('Helvetica-Bold').fontSize(10.5)
                .text('TOTAL OPERACION:', 326, y + 62);
            doc.fillColor('#85623A').font('Courier-Bold').fontSize(11)
                .text(formatMoney(total), 440, y + 62, { align: 'right', width: 92 });

            if (data.observations) {
                doc.fillColor('#5C564F').font('Helvetica-Bold').fontSize(8.5)
                    .text('OBSERVACIONES:', 48, y + 6);
                doc.fillColor('#1A1817').font('Helvetica').fontSize(9)
                    .text(String(data.observations), 48, y + 20, { width: 245 });
            }

            // Pie legal / devolución
            const footerY = 710;
            doc.moveTo(48, footerY).lineTo(547, footerY).strokeColor('#C4A47C').lineWidth(1).stroke();
            doc.fillColor('#5C564F').font('Helvetica').fontSize(8.5)
                .text(
                    'Importante: La garantia se reembolsa integramente tras la inspeccion fisica al momento de la devolucion. ' +
                    'Las entregas posteriores a la fecha acordada generan un recargo por mora de S/ 50.00 por dia de retraso (Clausula 2).',
                    48,
                    footerY + 10,
                    { width: 499, align: 'justify' }
                );
            doc.fillColor('#85623A').font('Helvetica-Bold').fontSize(8)
                .text('I.G.A.V. Concierge & Logistics — Documento generado automaticamente', 48, footerY + 46, {
                    width: 499,
                    align: 'center'
                });

            doc.end();
        } catch (err) {
            reject(err);
        }
    });
}
