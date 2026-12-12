import { Calendar, MapPin, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { BookingItem } from '../types';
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
}

/**
 * Generates a deterministic 7x7 visual matrix pattern from bookingReference.
 * Explicitly presented as a decorative reference pattern, never as a validated entry credential.
 */
function VisualReferenceMatrix({ reference }: { reference: string }) {
  const size = 7;
  const cells: boolean[] = [];
  let hash = 2166136261;
  for (let i = 0; i < reference.length; i += 1) {
    hash ^= reference.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const mirrorCol = col < 4 ? col : size - 1 - col;
      const bitIndex = (row * 4 + mirrorCol) % 31;
      const bit = ((hash >>> bitIndex) ^ (row + mirrorCol)) & 1;
      cells.push(Boolean(bit));
    }
  }

  return (
    <svg
      width="76"
      height="76"
      viewBox="0 0 70 70"
      aria-hidden="true"
      className="rounded-lg border border-white/15 bg-canvas p-1.5"
    >
      {cells.map((filled, index) => {
        if (!filled) return null;
        const x = (index % size) * 10;
        const y = Math.floor(index / size) * 10;
        return <rect key={index} x={x} y={y} width="8.5" height="8.5" rx="1.5" fill="#F5F3EE" />;
      })}
    </svg>
  );
}

export function TicketStubCard({ booking, onRequestCancel }: TicketStubCardProps) {
  const past = isEventPast(booking.event.dateTime);
  const canCancel = booking.status === 'confirmed' && !past;

  return (
    <article className="relative overflow-hidden rounded-2xl border border-white/12 bg-surface">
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
          </div>
        </div>

        {/* Perforated Stub Right Panel */}
        <div className="relative md:col-span-4 border-t md:border-t-0 md:border-l border-dashed border-white/15 bg-elevated/45 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-subtle">
                Booking Ref
              </p>
              <p className="mt-1 font-mono text-sm font-bold text-warmwhite break-all">
                {booking.bookingReference}
              </p>
              <p className="mt-2 inline-flex items-center gap-1 text-[11px] text-muted">
                <Ticket className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
                Visual pass identifier only — not a scannable entry credential.
              </p>
            </div>
            <VisualReferenceMatrix reference={booking.bookingReference} />
          </div>

          {canCancel && onRequestCancel && (
            <button
              type="button"
              onClick={() => onRequestCancel(booking)}
              aria-label={`Cancel booking for ${booking.event.name}`}
              className="min-h-[42px] w-full rounded-full border border-danger/40 bg-danger/10 px-4 py-2 text-xs font-semibold text-danger hover:bg-danger/20 transition-colors"
            >
              Cancel Booking
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
