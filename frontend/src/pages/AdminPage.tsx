import {
  Armchair,
  Calendar,
  Edit3,
  IndianRupee,
  Plus,
  PlusCircle,
  Search,
  Ticket,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getAdminBookingsApi, getAdminOverviewApi } from '../api/adminApi';
import { getApiErrorMessage } from '../api/client';
import {
  addEventSeatsApi,
  createEventApi,
  deleteEventApi,
  listEventsApi,
  updateEventApi,
  type UpsertEventPayload,
} from '../api/eventsApi';
import { AddSeatsDialog } from '../components/admin/AddSeatsDialog';
import { EventFormDialog } from '../components/admin/EventFormDialog';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { useToast } from '../context/ToastContext';
import type { AdminBookingItem, AdminOverview, EventItem } from '../types';
import {
  formatEventDate,
  formatEventShortDate,
  formatEventTime,
  formatPrice,
} from '../utils/format';

type AdminTab = 'events' | 'bookings';

export function AdminPage() {
  const { showToast } = useToast();

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<AdminBookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>('events');

  const [eventQuery, setEventQuery] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState<'' | 'confirmed' | 'cancelled'>('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatsTarget, setSeatsTarget] = useState<EventItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    document.title = 'Admin Console | AFTERHOURS';
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [overviewData, eventsList, bookingsList] = await Promise.all([
        getAdminOverviewApi(),
        listEventsApi({ sort: 'date_asc' }),
        getAdminBookingsApi(),
      ]);
      setOverview(overviewData);
      setEvents(eventsList);
      setBookings(bookingsList);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to load admin dashboard'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const filteredEvents = useMemo(() => {
    const q = eventQuery.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.eventCode.toLowerCase().includes(q) ||
        item.venue.toLowerCase().includes(q)
    );
  }, [events, eventQuery]);

  const filteredBookings = useMemo(() => {
    if (!bookingStatusFilter) return bookings;
    return bookings.filter((b) => b.status === bookingStatusFilter);
  }, [bookings, bookingStatusFilter]);

  async function handleSaveEvent(payload: UpsertEventPayload, editingId?: string) {
    if (editingId) {
      const updated = await updateEventApi(editingId, payload);
      showToast(`Updated "${updated.name}"`, 'success');
    } else {
      const created = await createEventApi(payload);
      showToast(`Published "${created.name}" (${created.eventCode})`, 'success');
    }
    await loadDashboard();
  }

  async function handleAddSeats(eventId: string, additionalSeats: number) {
    const updated = await addEventSeatsApi(eventId, additionalSeats);
    showToast(
      `Added ${additionalSeats} seats to "${updated.name}" (${updated.availableSeats} available)`,
      'success'
    );
    await loadDashboard();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteEventApi(deleteTarget.id);
      showToast(`Deleted "${deleteTarget.name}"`, 'success');
      setDeleteTarget(null);
      await loadDashboard();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Unable to delete event'), 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">
            Operations Console
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-warmwhite">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted">
            Manage live events, release additional seat capacity, and inspect bookings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingEvent(null);
            setFormOpen(true);
          }}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-accent px-6 py-2.5 text-sm font-bold text-canvas hover:bg-accent-hover transition-colors"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Event
        </button>
      </div>

      {/* KPI Metrics */}
      <section aria-label="Platform metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-white/10 bg-surface p-5">
          <div className="flex items-center justify-between text-muted">
            <span className="font-mono text-[11px] uppercase tracking-wider">Events</span>
            <Calendar className="h-4 w-4 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-warmwhite tabular-nums">
            {loading || !overview ? '—' : overview.totalEvents}
          </p>
          <p className="mt-1 text-xs text-subtle">
            {overview ? `${overview.upcomingEvents} upcoming` : 'Loading…'}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-surface p-5">
          <div className="flex items-center justify-between text-muted">
            <span className="font-mono text-[11px] uppercase tracking-wider">Bookings</span>
            <Ticket className="h-4 w-4 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-warmwhite tabular-nums">
            {loading || !overview ? '—' : overview.totalBookings}
          </p>
          <p className="mt-1 text-xs text-subtle">
            {overview ? `${overview.cancelledBookings} cancelled` : 'Confirmed orders'}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-surface p-5">
          <div className="flex items-center justify-between text-muted">
            <span className="font-mono text-[11px] uppercase tracking-wider">Tickets Sold</span>
            <Ticket className="h-4 w-4 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-accent tabular-nums">
            {loading || !overview ? '—' : overview.ticketsSold}
          </p>
          <p className="mt-1 text-xs text-subtle">Across active bookings</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-surface p-5">
          <div className="flex items-center justify-between text-muted">
            <span className="font-mono text-[11px] uppercase tracking-wider">Available Seats</span>
            <Armchair className="h-4 w-4 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-warmwhite tabular-nums">
            {loading || !overview ? '—' : overview.totalAvailableSeats}
          </p>
          <p className="mt-1 text-xs text-subtle">
            {overview ? `of ${overview.totalCapacitySeats} total seats` : 'Loading…'}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-surface p-5">
          <div className="flex items-center justify-between text-muted">
            <span className="font-mono text-[11px] uppercase tracking-wider">Gross Revenue</span>
            <IndianRupee className="h-4 w-4 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-warmwhite tabular-nums">
            {loading || !overview ? '—' : formatPrice(overview.grossRevenue)}
          </p>
          <p className="mt-1 text-xs text-subtle">Confirmed sales total</p>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div role="tablist" aria-label="Admin workspace sections" className="flex gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'events'}
            onClick={() => setActiveTab('events')}
            className={`min-h-[42px] rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'events'
                ? 'bg-accent text-canvas'
                : 'border border-white/10 bg-surface text-warmwhite/80 hover:border-white/25'
            }`}
          >
            Events ({events.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'bookings'}
            onClick={() => setActiveTab('bookings')}
            className={`min-h-[42px] rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
              activeTab === 'bookings'
                ? 'bg-accent text-canvas'
                : 'border border-white/10 bg-surface text-warmwhite/80 hover:border-white/25'
            }`}
          >
            Bookings Ledger ({bookings.length})
          </button>
        </div>

        {activeTab === 'events' ? (
          <div className="relative w-full sm:w-72">
            <label htmlFor="admin-events-filter" className="visually-hidden">
              Filter events
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="admin-events-filter"
              type="search"
              value={eventQuery}
              onChange={(e) => setEventQuery(e.target.value)}
              placeholder="Search code, title, venue…"
              className="min-h-[42px] w-full rounded-full border border-white/15 bg-surface pl-10 pr-4 text-sm text-warmwhite placeholder:text-subtle"
            />
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <label htmlFor="admin-booking-status" className="text-xs font-mono text-muted">
              Status:
            </label>
            <select
              id="admin-booking-status"
              value={bookingStatusFilter}
              onChange={(e) =>
                setBookingStatusFilter(e.target.value as '' | 'confirmed' | 'cancelled')
              }
              className="min-h-[42px] rounded-full border border-white/15 bg-surface px-4 text-sm text-warmwhite"
            >
              <option value="">All Bookings</option>
              <option value="confirmed">Confirmed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        )}
      </div>

      {/* Tab Content */}
      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl border border-white/10 bg-surface" />
      ) : activeTab === 'events' ? (
        filteredEvents.length === 0 ? (
          <EmptyState
            icon={<Calendar className="h-6 w-6" aria-hidden="true" />}
            title="No events match your view"
            description="Create a new live experience or clear the table search filter."
            actionLabel="Add Event"
            onAction={() => {
              setEditingEvent(null);
              setFormOpen(true);
            }}
          />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-surface">
            <table className="w-full min-w-[860px] text-left text-sm">
              <caption className="visually-hidden">Events inventory and seat capacity</caption>
              <thead className="border-b border-white/10 bg-elevated/60 font-mono text-[11px] uppercase tracking-wider text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3.5">Event</th>
                  <th scope="col" className="px-4 py-3.5">Category</th>
                  <th scope="col" className="px-4 py-3.5">Date & Venue</th>
                  <th scope="col" className="px-4 py-3.5">Price</th>
                  <th scope="col" className="px-4 py-3.5">Seats (Avail / Total)</th>
                  <th scope="col" className="px-4 py-3.5">Sold</th>
                  <th scope="col" className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-elevated/40 transition-colors">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-warmwhite">{ev.name}</p>
                      <p className="mt-0.5 font-mono text-xs text-accent">{ev.eventCode}</p>
                    </td>
                    <td className="px-4 py-4 text-muted">{ev.category}</td>
                    <td className="px-4 py-4">
                      <p className="font-mono text-xs text-warmwhite">
                        {formatEventShortDate(ev.dateTime)} · {formatEventTime(ev.dateTime)}
                      </p>
                      <p className="mt-0.5 max-w-[230px] truncate text-xs text-muted">{ev.venue}</p>
                    </td>
                    <td className="px-4 py-4 font-mono text-warmwhite tabular-nums">
                      {formatPrice(ev.ticketPrice)}
                    </td>
                    <td className="px-4 py-4 font-mono tabular-nums">
                      <span
                        className={
                          ev.availableSeats === 0
                            ? 'text-danger font-semibold'
                            : ev.availableSeats <= 10
                              ? 'text-warning font-semibold'
                              : 'text-warmwhite'
                        }
                      >
                        {ev.availableSeats}
                      </span>
                      <span className="text-subtle"> / {ev.totalSeats}</span>
                    </td>
                    <td className="px-4 py-4 font-mono text-accent tabular-nums">
                      {ev.ticketsSold}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          aria-label={`Add seats for ${ev.name}`}
                          onClick={() => setSeatsTarget(ev)}
                          className="inline-flex h-9 items-center gap-1 rounded-full border border-accent/35 bg-accent/10 px-3 text-xs font-semibold text-accent hover:bg-accent/20 transition-colors"
                        >
                          <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Seats
                        </button>
                        <button
                          type="button"
                          aria-label={`Edit ${ev.name}`}
                          onClick={() => {
                            setEditingEvent(ev);
                            setFormOpen(true);
                          }}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-warmwhite hover:bg-elevated transition-colors"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${ev.name}`}
                          onClick={() => setDeleteTarget(ev)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-danger/35 text-danger hover:bg-danger/15 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : filteredBookings.length === 0 ? (
        <EmptyState
          icon={<Ticket className="h-6 w-6" aria-hidden="true" />}
          title="No bookings recorded yet"
          description="Confirmed and cancelled ticket orders will appear here."
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-surface">
          <table className="w-full min-w-[840px] text-left text-sm">
            <caption className="visually-hidden">All customer ticket bookings</caption>
            <thead className="border-b border-white/10 bg-elevated/60 font-mono text-[11px] uppercase tracking-wider text-muted">
              <tr>
                <th scope="col" className="px-5 py-3.5">Booking Ref</th>
                <th scope="col" className="px-4 py-3.5">Attendee</th>
                <th scope="col" className="px-4 py-3.5">Event</th>
                <th scope="col" className="px-4 py-3.5">Tickets</th>
                <th scope="col" className="px-4 py-3.5">Total</th>
                <th scope="col" className="px-4 py-3.5">Booked On</th>
                <th scope="col" className="px-5 py-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredBookings.map((item) => (
                <tr key={item.id} className="hover:bg-elevated/40 transition-colors">
                  <td className="px-5 py-4 font-mono text-xs font-semibold text-warmwhite">
                    {item.bookingReference}
                  </td>
                  <td className="px-4 py-4">
                    <p className="font-medium text-warmwhite">{item.user?.name || 'Unknown'}</p>
                    <p className="text-xs text-muted">{item.user?.email || '—'}</p>
                  </td>
                  <td className="px-4 py-4">
                    <p className="font-medium text-warmwhite">{item.event.name}</p>
                    <p className="font-mono text-xs text-muted">{item.event.eventCode}</p>
                  </td>
                  <td className="px-4 py-4 font-mono tabular-nums text-warmwhite">
                    {item.tickets}
                  </td>
                  <td className="px-4 py-4 font-mono font-semibold tabular-nums text-accent">
                    {formatPrice(item.totalPrice)}
                  </td>
                  <td className="px-4 py-4 font-mono text-xs text-muted">
                    {formatEventDate(item.bookingDate)}
                  </td>
                  <td className="px-5 py-4">
                    {item.status === 'confirmed' ? (
                      <span className="rounded-full border border-accent/35 bg-accent/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase text-accent">
                        Confirmed
                      </span>
                    ) : (
                      <span className="rounded-full border border-danger/35 bg-danger/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase text-danger">
                        Cancelled
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <EventFormDialog
        isOpen={formOpen}
        editingEvent={editingEvent}
        onClose={() => {
          setFormOpen(false);
          setEditingEvent(null);
        }}
        onSubmit={handleSaveEvent}
      />

      <AddSeatsDialog
        event={seatsTarget}
        onClose={() => setSeatsTarget(null)}
        onSubmit={handleAddSeats}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete this event?"
        description={
          deleteTarget
            ? `Deleting "${deleteTarget.name}" (${deleteTarget.eventCode}) removes it permanently from event discovery.`
            : ''
        }
        confirmLabel="Delete Event"
        cancelLabel="Cancel"
        destructive
        isBusy={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
