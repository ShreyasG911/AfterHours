import nodemailer, { type SendMailOptions } from 'nodemailer';
import { loadConfig } from '../config/env';
import type { EmailDeliveryInfo } from '../models/Booking';
import { getPassQrPngBuffer } from '../utils/ticketQr';
import type { BookingDto } from './bookingService';
import { generateTicketPdfBuffer } from './ticketPdfService';

export interface TicketEmailParams {
  recipientName: string;
  recipientEmail: string;
  booking: BookingDto;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatEventLine(date: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(date));
}

export async function buildTicketEmailPayload({
  recipientName,
  recipientEmail,
  booking,
}: TicketEmailParams): Promise<SendMailOptions> {
  const config = loadConfig();

  const [pdfBuffer, qrPngBuffers] = await Promise.all([
    generateTicketPdfBuffer(booking, recipientName),
    Promise.all(booking.passes.map((pass) => getPassQrPngBuffer(pass))),
  ]);

  const passCardsHtml = booking.passes
    .map(
      (pass) => `
      <div style="margin:16px 0;padding:18px;border:1px solid #27272a;border-radius:12px;background:#141416;">
        <div style="font-family:monospace;font-size:11px;letter-spacing:1.5px;color:#1ED760;text-transform:uppercase;">
          Pass ${pass.ticketNumber} of ${booking.passes.length}
        </div>
        <div style="margin-top:8px;font-family:monospace;font-size:13px;color:#F5F3EE;word-break:break-all;">
          <strong>Ticket ID:</strong> ${escapeHtml(pass.ticketId)}
        </div>
        <div style="margin-top:14px;">
          <img
            src="cid:qr-${escapeHtml(pass.ticketId)}"
            alt="Unique QR code for ticket ${escapeHtml(pass.ticketId)}"
            width="160"
            height="160"
            style="display:block;border-radius:8px;background:#ffffff;padding:6px;"
          />
        </div>
      </div>`
    )
    .join('');

  const html = `
  <div style="background:#0B0B0C;color:#F5F3EE;font-family:Inter,Arial,sans-serif;padding:28px;">
    <div style="max-width:600px;margin:0 auto;border:1px solid #27272a;border-radius:16px;padding:28px;background:#0F0F12;">
      <p style="margin:0;font-family:monospace;font-size:12px;letter-spacing:2px;color:#1ED760;">AFTERHOURS • LIVE CULTURE, CURATED</p>
      <h1 style="margin:12px 0 6px;font-size:24px;color:#F5F3EE;">Your tickets are confirmed</h1>
      <p style="margin:0 0 20px;color:#A1A1AA;font-size:14px;">
        Hi ${escapeHtml(recipientName)}, attached are your PDF e-ticket pass and individual QR codes for <strong>${escapeHtml(booking.event.name)}</strong>.
      </p>
      <div style="padding:14px 16px;border-radius:10px;background:#141416;border:1px solid #27272a;font-size:13px;line-height:1.6;">
        <div><strong>Booking Reference:</strong> <span style="font-family:monospace;color:#1ED760;">${escapeHtml(booking.bookingReference)}</span></div>
        <div><strong>Venue:</strong> ${escapeHtml(booking.event.venue)}</div>
        <div><strong>When:</strong> ${escapeHtml(formatEventLine(booking.event.dateTime))}</div>
        <div><strong>Quantity & Total:</strong> ${booking.tickets} ticket(s) — INR ${booking.totalPrice.toFixed(2)}</div>
      </div>
      ${passCardsHtml}
      <p style="margin-top:20px;font-size:12px;color:#71717A;">
        Each ticket pass carries a unique UUID and signed QR code valid for single entry.
      </p>
    </div>
  </div>`;

  const attachments: NonNullable<SendMailOptions['attachments']> = [
    {
      filename: `afterhours-tickets-${booking.bookingReference}.pdf`,
      content: pdfBuffer,
      contentType: 'application/pdf',
    },
    ...booking.passes.map((pass, index) => ({
      filename: `ticket-${pass.ticketNumber}-${pass.ticketId.slice(0, 8)}.png`,
      content: qrPngBuffers[index],
      contentType: 'image/png',
      cid: `qr-${pass.ticketId}`,
    })),
  ];

  return {
    from: config.smtp.from,
    to: recipientEmail,
    subject: `Your AFTERHOURS Tickets — ${booking.event.name} (${booking.bookingReference})`,
    text: `Hi ${recipientName},\n\nYour booking ${booking.bookingReference} for ${booking.event.name} (${formatEventLine(booking.event.dateTime)}) at ${booking.event.venue} is confirmed.\n\nUnique Ticket IDs:\n${booking.passes.map((p) => `- Pass ${p.ticketNumber}: ${p.ticketId}`).join('\n')}\n\nYour PDF e-ticket and unique QR code PNGs are attached.`,
    html,
    attachments,
  };
}

export async function sendBookingTicketsEmail(
  params: TicketEmailParams
): Promise<EmailDeliveryInfo> {
  const config = loadConfig();
  const mailOptions = await buildTicketEmailPayload(params);
  const attachmentCount = mailOptions.attachments?.length || 0;

  try {
    if (config.smtp.host && config.smtp.user && config.smtp.pass) {
      const transporter = nodemailer.createTransport({
        host: config.smtp.host,
        port: config.smtp.port,
        secure: config.smtp.secure,
        auth: {
          user: config.smtp.user,
          pass: config.smtp.pass,
        },
      });

      const info = await transporter.sendMail(mailOptions);
      return {
        status: 'sent',
        recipient: params.recipientEmail,
        messageId: info.messageId,
        attachmentCount,
        sentAt: new Date(),
      };
    }

    if (config.nodeEnv !== 'test' && config.smtp.ethereal) {
      const testAccount = await nodemailer.createTestAccount();
      const transporter = nodemailer.createTransport({
        host: testAccount.smtp.host,
        port: testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
      const info = await transporter.sendMail(mailOptions);
      const previewUrl = nodemailer.getTestMessageUrl(info) || undefined;
      return {
        status: 'preview',
        recipient: params.recipientEmail,
        messageId: info.messageId,
        previewUrl,
        attachmentCount,
        sentAt: new Date(),
      };
    }

    const previewTransport = nodemailer.createTransport({ jsonTransport: true });
    const info = await previewTransport.sendMail(mailOptions);
    return {
      status: 'preview',
      recipient: params.recipientEmail,
      messageId: info.messageId,
      attachmentCount,
      sentAt: new Date(),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Email delivery error';
    return {
      status: 'failed',
      recipient: params.recipientEmail,
      attachmentCount,
      error: message,
    };
  }
}
