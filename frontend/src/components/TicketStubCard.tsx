import {
  Calendar,
  CheckCircle2,
  Download,
  Mail,
  MapPin,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { downloadBookingPdfApi, resendBookingEmailApi } from '../api/bookingsApi';
import { getApiErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { BookingItem, EmailDeliveryInfo } from '../types';
import {
  formatEventDate,
  formatEventTime,
  formatPrice,
  isEventPast,
} from '../utils/format';
import { EventImage } from './EventImage';

interface TicketStubCardProps {
  booking: BookingItem;
  onRequestCancel?: (booking: BookingItem) => void;
  onEmailResent?: (bookingId: string, delivery: EmailDeliveryInfo) => void;
}

export function TicketStubCard({
  booking,
  onRequestCancel,
  onEmailResent,
}: TicketStubCardProps) {
  const { showToast } = useToast();
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);

  const past = isEventPast(booking.event.dateTime);
  const canCancel = booking.status === 'confirmed' && !past;
  const passes = booking.passes || [];

  async function handleDownloadPdf() {
    setDownloadingPdf(true);
    try {
      await downloadBookingPdfApi(booking.id, booking.bookingReference);
      showToast(`Downloaded PDF pass for ${booking.bookingReference}`, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to download PDF ticket'), 'error');
    } finally {
      setDownloadingPdf(false);
    }
  }

  async function handleResendEmail() {
    setResendingEmail(true);
    try {
      const delivery = await resendBookingEmailApi(booking.id);
      onEmailResent?.(booking.id, delivery);
      if (delivery.status === 'failed') {
        showToast(delivery.error || 'Email delivery failed', 'error');
      } else if (delivery.status === 'sent') {
        showToast(`E-ticket emailed to ${delivery.recipient}`, 'success');
      } else {
        showToast(
          `Ticket email prepared for ${delivery.recipient} (${delivery.attachmentCount} attachments)`,
          'info'
        );
      }
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to resend ticket email'), 'error');
    } finally {
      setResendingEmail(false);
    }
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-white/12 bg-surface">
      <div className="grid grid-cols-1 md:grid-cols-12">
        {/* Left main pass body */}
        <div className="md:col-span-8 p-5 sm:p-6 flex flex-col sm:flex-row gap-5">
          <Link
            to={`/events/${booking.event.id}`}
            className="h-32 sm:h-auto sm:w-36 shrink-0 overflow-hidden rounded-xl border border-white/10"
          >
            <EventImage
              src={booking.event.coverImage}
              alt={booking.event.name}
              className="h-full w-full object-cover"
            />
          </Link>

          <div className="flex-1 min-w-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs uppercase tracking-[0.14em] text-accent">
                {booking.event.category} · {booking.event.eventCode}
              </span>
              {booking.status === 'cancelled' ? (
                <span className="rounded-full border border-danger/40 bg-danger/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase text-danger">
                  Cancelled
                </span>
              ) : past ? (
                <span className="rounded-full border border-white/15 bg-elevated px-2.5 py-0.5 font-mono text-[11px] uppercase text-muted">
                  Past
                </span>
              ) : (
                <span className="rounded-full border border-accent/40 bg-accent/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase text-accent">
                  Confirmed
                </span>
              )}
            </div>

            <h2 className="font-display text-xl font-bold text-warmwhite">
              <Link
                to={`/events/${booking.event.id}`}
                className="hover:text-accent transition-colors"
              >
                {booking.event.name}
              </Link>
            </h2>

            <div className="space-y-1 text-xs text-muted">
              <p className="flex items-center gap-2">
                <Calendar className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
                {formatEventDate(booking.event.dateTime)} · {formatEventTime(booking.event.dateTime)}
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
                {booking.event.venue}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/10 pt-3 font-mono text-xs">
              <span>
                <span className="text-subtle">QTY </span>
                <strong className="text-warmwhite tabular-nums">
                  {booking.tickets} ticket{booking.tickets > 1 ? 's' : ''}
                </strong>
              </span>
              <span>
                <span className="text-subtle">UNIT </span>
                <strong className="text-warmwhite tabular-nums">
                  {formatPrice(booking.ticketPriceAtBooking)}
                </strong>
              </span>
              <span>
                <span className="text-subtle">TOTAL </span>
                <strong className="text-accent tabular-nums">
                  {formatPrice(booking.totalPrice)}
                </strong>
              </span>
              <span>
                <span className="text-subtle">BOOKED </span>
                <span className="text-muted">{formatEventDate(booking.bookingDate)}</span>
              </span>
            </div>

            {booking.emailDelivery && booking.emailDelivery.recipient && (
              <p className="inline-flex items-center gap-1.5 text-xs text-muted">
                <Mail className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
                {booking.emailDelivery.status === 'sent'
                  ? `Ticket PDF & QR codes emailed to ${booking.emailDelivery.recipient}`
                  : booking.emailDelivery.status === 'failed'
                    ? `Email delivery failed for ${booking.emailDelivery.recipient}`
                    : `Ticket email package (${booking.emailDelivery.attachmentCount} files) prepared for ${booking.emailDelivery.recipient}`}
              </p>
            )}
          </div>
        </div>

        {/* Perforated Stub Right Panel */}
        <div className="md:col-span-4 border-t md:border-t-0 md:border-l border-dashed border-white/15 bg-elevated/45 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-subtle">
              Booking Ref
            </p>
            <p className="mt-1 font-mono text-sm font-bold text-warmwhite break-all">
              {booking.bookingReference}
            </p>
            <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-accent">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Verified entry pass — unique UUID &amp; signed QR per ticket.
            </p>
          </div>

          <div className="space-y-2">
            {passes.length > 0 && (
              <button
                type="button"
                disabled={downloadingPdf}
                onClick={handleDownloadPdf}
                aria-label={`Download PDF tickets for ${booking.event.name}`}
                className="min-h-[40px] w-full inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-canvas px-4 py-2 text-xs font-semibold text-warmwhite hover:border-accent/60 hover:text-accent transition-colors disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {downloadingPdf ? 'Generating PDF…' : 'Download PDF E-Tickets'}
              </button>
            )}

            {booking.status === 'confirmed' && passes.length > 0 && (
              <button
                type="button"
                disabled={resendingEmail}
                onClick={handleResendEmail}
                aria-label={`Resend ticket email for ${booking.event.name}`}
                className="min-h-[40px] w-full inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-surface px-4 py-2 text-xs font-medium text-warmwhite hover:border-white/30 transition-colors disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                {resendingEmail ? 'Sending Email…' : 'Resend Ticket Email'}
              </button>
            )}

            {canCancel && onRequestCancel && (
              <button
                type="button"
                onClick={() => onRequestCancel(booking)}
                aria-label={`Cancel booking for ${booking.event.name}`}
                className="min-h-[40px] w-full rounded-full border border-danger/40 bg-danger/10 px-4 py-2 text-xs font-semibold text-danger hover:bg-danger/20 transition-colors"
              >
                Cancel Booking
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Individual Unique Ticket QR Passes */}
      {passes.length > 0 && (
        <div className="border-t border-white/10 bg-canvas/55 px-5 py-4 sm:px-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted mb-3">
            Individual Ticket Passes ({passes.length})
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {passes.map((pass) => (
              <div
                key={pass.ticketId}
                className="flex items-center gap-4 rounded-xl border border-white/10 bg-surface p-3.5"
              >
                <div className="shrink-0 rounded-lg bg-white p-1.5">
                  <img
                    src={pass.qrCodeDataUrl}
                    alt={`QR code for Pass ${pass.ticketNumber} (${pass.ticketId})`}
                    width={84}
                    height={84}
                    className="h-[84px] w-[84px] block"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-accent">
                      Pass {pass.ticketNumber} of {passes.length}
                    </span>
                    {booking.status === 'cancelled' ? (
                      <span className="font-mono text-[10px] uppercase text-danger">
                        Void
                      </span>
                    ) : pass.checkedIn ? (
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-accent">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        Checked In
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] uppercase text-muted">
                        Valid
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-subtle">
                    Unique Ticket ID
                  </p>
                  <p className="font-mono text-[11px] text-warmwhite break-all select-all">
                    {pass.ticketId}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
