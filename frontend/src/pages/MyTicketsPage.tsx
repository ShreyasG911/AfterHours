import { Ticket } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { cancelBookingApi, getMyBookingsApi } from '../api/bookingsApi';
import { getApiErrorMessage } from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { TicketSkeleton } from '../components/Skeletons';
import { TicketStubCard } from '../components/TicketStubCard';
import { useToast } from '../context/ToastContext';
import type { BookingItem } from '../types';
import { isEventPast } from '../utils/format';

type TicketTab = 'upcoming' | 'past' | 'cancelled';

export function MyTicketsPage() {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TicketTab>('upcoming');

  const [pendingCancel, setPendingCancel] = useState<BookingItem | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    document.title = 'My Tickets | AFTERHOURS';
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadBookings() {
      setLoading(true);
      setError(null);
      try {
        const list = await getMyBookingsApi();
        if (!cancelled) {
          setBookings(list);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getApiErrorMessage(err, 'Unable to load your bookings.'));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadBookings();
    return () => {
      cancelled = true;
    };
  }, []);

  const categorized = useMemo(() => {
    const upcoming: BookingItem[] = [];
    const past: BookingItem[] = [];
    const cancelledList: BookingItem[] = [];

    for (const item of bookings) {
      if (item.status === 'cancelled') {
        cancelledList.push(item);
      } else if (isEventPast(item.event.dateTime)) {
        past.push(item);
      } else {
        upcoming.push(item);
      }
    }

    return { upcoming, past, cancelled: cancelledList };
  }, [bookings]);

  const currentList = categorized[activeTab];

  async function handleConfirmCancel() {
    if (!pendingCancel) return;
    setCancelling(true);
    try {
      const updated = await cancelBookingApi(pendingCancel.id);
      setBookings((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setPendingCancel(null);
      showToast(
        `Booking ${updated.bookingReference} cancelled and seats restored.`,
        'success'
      );
    } catch (err) {
      setPendingCancel(null);
      showToast(getApiErrorMessage(err, 'Unable to cancel booking'), 'error');
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-white/10 pb-6">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">
          Ticket Wallet
        </p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-warmwhite">
          My Tickets
        </h1>
        <p className="mt-1 text-sm text-muted">
          Review your confirmed passes, past attendance, and cancelled reservations.
        </p>

        <div role="tablist" aria-label="Booking categories" className="mt-6 flex flex-wrap gap-2">
          {(
            [
              { key: 'upcoming', label: 'Upcoming', count: categorized.upcoming.length },
              { key: 'past', label: 'Past', count: categorized.past.length },
              { key: 'cancelled', label: 'Cancelled', count: categorized.cancelled.length },
            ] as const
          ).map((tab) => {
            const selected = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.key)}
                className={`min-h-[42px] inline-flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
                  selected
                    ? 'bg-accent text-canvas'
                    : 'border border-white/10 bg-surface text-warmwhite/80 hover:border-white/25'
                }`}
              >
                {tab.label}
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-xs ${
                    selected ? 'bg-canvas/20 text-canvas' : 'bg-elevated text-muted'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-8 space-y-5">
        {loading ? (
          Array.from({ length: 3 }).map((_, idx) => <TicketSkeleton key={idx} />)
        ) : error ? (
          <EmptyState
            icon={<Ticket className="h-6 w-6" aria-hidden="true" />}
            title="Could not load tickets"
            description={error}
            actionLabel="Explore Events"
            actionTo="/discover"
          />
        ) : currentList.length === 0 ? (
          <EmptyState
            icon={<Ticket className="h-6 w-6" aria-hidden="true" />}
            title={
              activeTab === 'upcoming'
                ? 'No upcoming passes yet'
                : activeTab === 'past'
                  ? 'No past events on record'
                  : 'No cancelled bookings'
            }
            description={
              activeTab === 'upcoming'
                ? 'Discover live music, tech talks, comedy nights, and workshops happening near you.'
                : 'Bookings in this status will appear here.'
            }
            actionLabel="Discover Live Events"
            actionTo="/discover"
          />
        ) : (
          currentList.map((booking) => (
            <TicketStubCard
              key={booking.id}
              booking={booking}
              onRequestCancel={(target) => setPendingCancel(target)}
              onEmailResent={(bookingId, delivery) =>
                setBookings((prev) =>
                  prev.map((item) =>
                    item.id === bookingId ? { ...item, emailDelivery: delivery } : item
                  )
                )
              }
            />
          ))
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(pendingCancel)}
        title="Cancel this booking?"
        description={
          pendingCancel
            ? `Cancelling ${pendingCancel.tickets} ticket(s) for ${pendingCancel.event.name} (${pendingCancel.bookingReference}) will return those seats to availability immediately.`
            : ''
        }
        confirmLabel="Confirm Cancellation"
        cancelLabel="Keep Tickets"
        destructive
        isBusy={cancelling}
        onConfirm={handleConfirmCancel}
        onClose={() => {
          if (!cancelling) setPendingCancel(null);
        }}
      />
    </div>
  );
}
