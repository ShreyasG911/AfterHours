import PDFDocument from 'pdfkit';
import type { BookingDto } from './bookingService';
import { getPassQrPngBuffer } from '../utils/ticketQr';

function formatReadableDate(value: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(value));
}

function formatInr(amount: number): string {
  return amount <= 0 ? 'Free' : `INR ${amount.toFixed(2)}`;
}

export async function generateTicketPdfBuffer(
  booking: BookingDto,
  recipientName: string
): Promise<Buffer> {
  const qrBuffers = await Promise.all(
    booking.passes.map((pass) => getPassQrPngBuffer(pass))
  );

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 42,
      info: {
        Title: `AFTERHOURS E-Tickets — ${booking.bookingReference}`,
        Author: 'AFTERHOURS Live Experiences',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const drawHeader = () => {
      doc.rect(0, 0, doc.page.width, 108).fill('#0B0B0C');
      doc
        .fillColor('#1ED760')
        .font('Helvetica-Bold')
        .fontSize(10)
        .text('AFTERHOURS  •  OFFICIAL ENTRY PASS', 42, 28);

      doc
        .fillColor('#F5F3EE')
        .font('Helvetica-Bold')
        .fontSize(20)
        .text(booking.event.name, 42, 46, { width: 380 });

      doc
        .fillColor('#A1A1AA')
        .font('Courier-Bold')
        .fontSize(10)
        .text(`REF: ${booking.bookingReference}`, doc.page.width - 210, 48, {
          width: 168,
          align: 'right',
        });

      doc
        .fillColor('#D4D4D8')
        .font('Helvetica')
        .fontSize(9.5)
        .text(
          `${formatReadableDate(booking.event.dateTime)}   |   ${booking.event.venue}`,
          42,
          82,
          { width: 510 }
        );
    };

    drawHeader();

    // Summary row on first page
    doc
      .fillColor('#18181B')
      .font('Helvetica-Bold')
      .fontSize(10)
      .text(`Ticket Holder: ${recipientName}`, 42, 124)
      .font('Helvetica')
      .text(
        `Tickets: ${booking.tickets}   |   Total Paid: ${formatInr(booking.totalPrice)}   |   Event Code: ${booking.event.eventCode}`,
        42,
        140
      );

    let yOffset = 172;
    const cardHeight = 186;
    const pageBottom = doc.page.height - 54;

    booking.passes.forEach((pass, idx) => {
      if (yOffset + cardHeight > pageBottom) {
        doc.addPage();
        drawHeader();
        yOffset = 130;
      }

      // Pass card border
      doc
        .roundedRect(42, yOffset, doc.page.width - 84, cardHeight - 14, 10)
        .lineWidth(1)
        .stroke('#D4D4D8');

      doc
        .fillColor('#0B0B0C')
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(`PASS ${pass.ticketNumber} OF ${booking.passes.length}`, 60, yOffset + 18);

      doc
        .fillColor('#15803D')
        .font('Courier-Bold')
        .fontSize(9)
        .text(
          booking.status === 'cancelled'
            ? 'STATUS: CANCELLED'
            : pass.checkedIn
              ? 'STATUS: CHECKED IN'
              : 'STATUS: VALID FOR ENTRY',
          60,
          yOffset + 36
        );

      doc
        .fillColor('#3F3F46')
        .font('Helvetica')
        .fontSize(9)
        .text('UNIQUE TICKET UUID', 60, yOffset + 62)
        .fillColor('#0B0B0C')
        .font('Courier-Bold')
        .fontSize(10)
        .text(pass.ticketId, 60, yOffset + 76, { width: 310 });

      doc
        .fillColor('#52525B')
        .font('Helvetica')
        .fontSize(8.5)
        .text(
          'Present this unique QR code at the venue gate. Each UUID is single-use and verified against AFTERHOURS.',
          60,
          yOffset + 106,
          { width: 300 }
        );

      const qrBuf = qrBuffers[idx];
      doc.image(qrBuf, doc.page.width - 188, yOffset + 16, {
        width: 132,
        height: 132,
      });

      yOffset += cardHeight;
    });

    doc.end();
  });
}
