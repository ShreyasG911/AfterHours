import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Minus,
  Plus,
  Ticket,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { bookTicketsApi } from '../api/bookingsApi';
import { getApiErrorMessage } from '../api/client';
import { getEventByIdApi } from '../api/eventsApi';
import { EmptyState } from '../components/EmptyState';
import { EventCard } from '../components/EventCard';
import { EventImage } from '../components/EventImage';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { EventItem } from '../types';
import {
  formatEventDate,
  formatEventTime,
  formatPrice,
  isEventPast,
} from '../utils/format';

export function EventDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [relatedEvents, setRelatedEvents] = useState<EventItem[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<{
    bookingReference: string;
    passesCount: number;
    recipient?: string;
    emailStatus?: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadEvent() {
      if (!id) return;
      setLoading(true);
      setError(null);
      setConfirmedBooking(null);
      setQuantity(1);

      try {
        const data = await getEventByIdApi(id);
        if (!cancelled) {
          setEvent(data.event);
          setRelatedEvents(data.relatedEvents);
          document.title = `${data.event.name} | AFTERHOURS`;
        }
      } catch (err) {
        if (!cancelled) {
          setError(getApiErrorMessage(err, 'Could not load this event.'));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadEvent();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
        <div className="h-[380px] animate-pulse rounded-3xl border border-white/10 bg-surface" />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="h-64 animate-pulse rounded-2xl bg-surface lg:col-span-7" />
          <div className="h-64 animate-pulse rounded-2xl bg-surface lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <EmptyState
          icon={<Ticket className="h-6 w-6" aria-hidden="true" />}
          title="Event not found"
          description={error || 'This event may have been removed or the link is incorrect.'}
          actionLabel="Back to Discover"
          actionTo="/discover"
        />
      </div>
    );
  }

  const past = isEventPast(event.dateTime);
  const soldOut = event.availableSeats <= 0;
  const unavailable = past || soldOut;
  const maxSelectable = Math.max(1, event.availableSeats);
  const clampedQuantity = Math.min(Math.max(1, quantity), maxSelectable);
  const totalPrice = Math.round(event.ticketPrice * clampedQuantity * 100) / 100;
  const seatFillPercent =
    event.totalSeats > 0
      ? Math.min(100, Math.round(((event.totalSeats - event.availableSeats) / event.totalSeats) * 100))
      : 0;

  async function handleBookTickets() {
    if (!event) return;
    if (!isAuthenticated) {
      navigate(`/login?redirect=${encodeURIComponent(`/events/${event.id}`)}`);
      return;
    }

    setBookingBusy(true);
    try {
      const booking = await bookTicketsApi(event.id, clampedQuantity);
      setEvent((prev) =>
        prev
          ? {
              ...prev,
              availableSeats: Math.max(0, prev.availableSeats - clampedQuantity),
              ticketsSold: prev.ticketsSold + clampedQuantity,
            }
          : prev
      );
      setQuantity(1);
      setConfirmedBooking({
        bookingReference: booking.bookingReference,
        passesCount: booking.passes?.length || booking.tickets,
        recipient: booking.emailDelivery?.recipient,
        emailStatus: booking.emailDelivery?.status,
      });
      showToast(
        `Tickets booked! Reference ${booking.bookingReference} (${booking.passes?.length || booking.tickets} unique QR pass${booking.tickets > 1 ? 'es' : ''} generated)`,
        'success'
      );
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Unable to complete booking'), 'error');
      try {
        const refreshed = await getEventByIdApi(event.id);
        setEvent(refreshed.event);
        setRelatedEvents(refreshed.relatedEvents);
      } catch {
        // Retain prior view state if background availability refresh fails
      }
    } finally {
      setBookingBusy(false);
    }
  }

  return (
    <div className="pb-16">
      {/* Editorial Cover Banner */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <Link
          to="/discover"
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-muted hover:text-accent transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to events
        </Link>

        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-surface">
          <div className="relative min-h-[340px] sm:min-h-[420px] flex flex-col justify-end">
            <EventImage
              src={event.coverImage}
              alt={event.name}
              loading="eager"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/70 to-canvas/15" />

            <div className="relative z-10 p-6 sm:p-10 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-accent/40 bg-canvas/80 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em] text-accent backdrop-blur-sm">
                  {event.category}
                </span>
                <span className="rounded-full border border-white/15 bg-canvas/80 px-3 py-1 font-mono text-[11px] text-muted backdrop-blur-sm">
                  {event.eventCode}
                </span>
                {event.moods.map((mood) => (
                  <span
                    key={mood}
                    className="rounded-full border border-white/10 bg-surface/80 px-3 py-1 text-xs text-warmwhite/80"
                  >
                    {mood}
                  </span>
                ))}
              </div>

              <h1 className="max-w-4xl font-display text-3xl sm:text-5xl font-extrabold leading-tight tracking-tight text-warmwhite">
                {event.name}
              </h1>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-warmwhite/90">
                <span className="inline-flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-accent" aria-hidden="true" />
                  {formatEventDate(event.dateTime)}
                </span>
                <span className="inline-flex items-center gap-2">
                  <Clock className="h-4 w-4 text-accent" aria-hidden="true" />
                  {formatEventTime(event.dateTime)}
                </span>
                <span className="inline-flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-accent" aria-hidden="true" />
                  {event.venue}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content + Booking Panel */}
      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-8">
            <div className="rounded-2xl border border-white/10 bg-surface p-6 sm:p-8 space-y-4">
              <h2 className="font-display text-xl font-bold text-warmwhite">About this experience</h2>
              <p className="whitespace-pre-line text-base leading-relaxed text-warmwhite/85">
                {event.description}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-surface p-6 sm:p-8 space-y-4">
              <h2 className="font-display text-xl font-bold text-warmwhite">Venue & Capacity</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-canvas p-4">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Location
                  </p>
                  <p className="mt-1 text-sm font-medium text-warmwhite">{event.venue}</p>
                  {event.city && <p className="mt-0.5 text-xs text-subtle">{event.city}</p>}
                </div>
                <div className="rounded-xl border border-white/10 bg-canvas p-4">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Room Capacity
                  </p>
                  <p className="mt-1 font-mono text-sm font-medium text-warmwhite tabular-nums">
                    {event.availableSeats} of {event.totalSeats} seats available
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                    <div
                      className="h-full rounded-full bg-accent transition-all"
                      style={{ width: `${seatFillPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Booking Console */}
          <aside className="lg:col-span-5">
            <div className="sticky top-24 rounded-2xl border border-white/15 bg-surface p-6 sm:p-7 space-y-6">
              <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-5">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
                    Ticket Price
                  </p>
                  <p className="mt-1 font-mono text-3xl font-bold text-warmwhite tabular-nums">
                    {formatPrice(event.ticketPrice)}
                  </p>
                </div>

                {past ? (
                  <span className="rounded-full border border-white/15 bg-elevated px-3 py-1 font-mono text-xs text-muted">
                    Past Event
                  </span>
                ) : soldOut ? (
                  <span className="rounded-full border border-danger/40 bg-danger/10 px-3 py-1 font-mono text-xs font-semibold text-danger">
                    Sold Out
                  </span>
                ) : event.availableSeats <= 10 ? (
                  <span className="rounded-full border border-warning/40 bg-warning/10 px-3 py-1 font-mono text-xs font-semibold text-warning">
                    Only {event.availableSeats} left
                  </span>
                ) : (
                  <span className="rounded-full border border-accent/35 bg-accent/10 px-3 py-1 font-mono text-xs font-semibold text-accent">
                    Available
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 text-muted">
                  <Users className="h-4 w-4 text-accent" aria-hidden="true" />
                  Remaining seats
                </span>
                <span
                  data-testid="remaining-seats"
                  className="font-mono font-semibold text-warmwhite tabular-nums"
                >
                  {event.availableSeats}
                </span>
              </div>

              {!unavailable && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span id="qty-label" className="text-sm font-medium text-warmwhite">
                      Select quantity
                    </span>
                    <div
                      role="group"
                      aria-labelledby="qty-label"
                      className="inline-flex items-center rounded-full border border-white/15 bg-canvas p-1"
                    >
                      <button
                        type="button"
                        aria-label="Decrease ticket quantity"
                        disabled={clampedQuantity <= 1 || bookingBusy}
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-warmwhite hover:bg-elevated disabled:opacity-40 transition-colors"
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <span
                        data-testid="ticket-quantity"
                        className="min-w-[2.5rem] text-center font-mono text-base font-bold text-warmwhite tabular-nums"
                      >
                        {clampedQuantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase ticket quantity"
                        disabled={clampedQuantity >= maxSelectable || bookingBusy}
                        onClick={() => setQuantity((q) => Math.min(maxSelectable, q + 1))}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-warmwhite hover:bg-elevated disabled:opacity-40 transition-colors"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-white/10 bg-canvas px-4 py-3.5">
                    <span className="text-sm text-muted">Total due</span>
                    <span
                      data-testid="total-price"
                      className="font-mono text-xl font-bold text-accent tabular-nums"
                    >
                      {formatPrice(totalPrice)}
                    </span>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={unavailable || bookingBusy}
                onClick={handleBookTickets}
                className="min-h-[50px] w-full rounded-full bg-accent px-6 py-3 text-sm font-bold text-canvas hover:bg-accent-hover transition-colors disabled:cursor-not-allowed disabled:bg-elevated disabled:text-muted"
              >
                {past
                  ? 'Event Has Ended'
                  : soldOut
                    ? 'Sold Out'
                    : bookingBusy
                      ? 'Confirming Reservation…'
                      : isAuthenticated
                        ? `Book ${clampedQuantity} Ticket${clampedQuantity > 1 ? 's' : ''}`
                        : 'Log in to Book Tickets'}
              </button>

              {confirmedBooking && (
                <div
                  role="status"
                  className="rounded-xl border border-accent/40 bg-accent/10 p-4 space-y-2"
                >
                  <p className="flex items-center gap-2 text-sm font-semibold text-accent">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Booking confirmed: {confirmedBooking.bookingReference}
                  </p>
                  <p className="text-xs text-warmwhite/85">
                    Generated {confirmedBooking.passesCount} unique ticket UUID &amp; QR pass
                    {confirmedBooking.passesCount > 1 ? 'es' : ''}.
                    {confirmedBooking.recipient && (
                      <>
                        {' '}
                        {confirmedBooking.emailStatus === 'sent'
                          ? `Emailed with PDF & QR attachments to ${confirmedBooking.recipient}.`
                          : `Email pass prepared for ${confirmedBooking.recipient}.`}
                      </>
                    )}
                  </p>
                  <Link
                    to="/my-tickets"
                    className="inline-block font-mono text-xs font-semibold uppercase tracking-wider text-accent underline underline-offset-4"
                  >
                    Open My Tickets →
                  </Link>
                </div>
              )}
            </div>
          </aside>
        </div>
      </section>

      {/* Related Events */}
      {relatedEvents.length > 0 && (
        <section aria-labelledby="related-heading" className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
          <h2 id="related-heading" className="font-display text-2xl font-bold text-warmwhite">
            More Like This
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {relatedEvents.map((rel) => (
              <EventCard key={rel.id} event={rel} variant="grid" />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
