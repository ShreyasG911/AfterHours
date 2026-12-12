import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { getApiErrorMessage } from '../../api/client';
import type { UpsertEventPayload } from '../../api/eventsApi';
import {
  EVENT_CATEGORIES,
  EVENT_MOODS,
  type EventCategory,
  type EventItem,
  type EventMood,
} from '../../types';
import { formatDateTimeInputValue } from '../../utils/format';

interface EventFormDialogProps {
  isOpen: boolean;
  editingEvent: EventItem | null;
  onClose: () => void;
  onSubmit: (payload: UpsertEventPayload, editingId?: string) => Promise<void>;
}

const DEFAULT_COVER_IMAGE =
  'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1400&q=80';

function defaultFutureLocalInput(): string {
  const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  future.setHours(20, 0, 0, 0);
  return formatDateTimeInputValue(future.toISOString());
}

export function EventFormDialog({
  isOpen,
  editingEvent,
  onClose,
  onSubmit,
}: EventFormDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<EventCategory>('Music');
  const [venue, setVenue] = useState('');
  const [city, setCity] = useState('');
  const [dateTimeLocal, setDateTimeLocal] = useState(defaultFutureLocalInput);
  const [ticketPrice, setTicketPrice] = useState('999');
  const [totalSeats, setTotalSeats] = useState('100');
  const [coverImage, setCoverImage] = useState(DEFAULT_COVER_IMAGE);
  const [description, setDescription] = useState('');
  const [moods, setMoods] = useState<EventMood[]>(['Live Music']);
  const [featured, setFeatured] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      if (editingEvent) {
        setEventCode(editingEvent.eventCode);
        setName(editingEvent.name);
        setCategory(editingEvent.category);
        setVenue(editingEvent.venue);
        setCity(editingEvent.city || '');
        setDateTimeLocal(formatDateTimeInputValue(editingEvent.dateTime));
        setTicketPrice(String(editingEvent.ticketPrice));
        setTotalSeats(String(editingEvent.totalSeats));
        setCoverImage(editingEvent.coverImage);
        setDescription(editingEvent.description);
        setMoods(editingEvent.moods || []);
        setFeatured(Boolean(editingEvent.featured));
      } else {
        setEventCode('');
        setName('');
        setCategory('Music');
        setVenue('');
        setCity('');
        setDateTimeLocal(defaultFutureLocalInput());
        setTicketPrice('999');
        setTotalSeats('100');
        setCoverImage(DEFAULT_COVER_IMAGE);
        setDescription('');
        setMoods(['Live Music']);
        setFeatured(false);
      }
      setError(null);
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen, editingEvent]);

  function toggleMood(mood: EventMood) {
    setMoods((prev) =>
      prev.includes(mood) ? prev.filter((item) => item !== mood) : [...prev, mood]
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const parsedPrice = Number(ticketPrice);
    const parsedSeats = Number(totalSeats);
    const parsedDate = new Date(dateTimeLocal);

    if (eventCode.trim().length < 2) {
      setError('Event code must be at least 2 characters.');
      return;
    }
    if (name.trim().length < 2) {
      setError('Event name must be at least 2 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Description must be at least 10 characters.');
      return;
    }
    if (Number.isNaN(parsedDate.getTime())) {
      setError('Please enter a valid date and time.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError('Ticket price must be zero or greater.');
      return;
    }
    if (!Number.isInteger(parsedSeats) || parsedSeats < 1) {
      setError('Total seats must be a whole number of at least 1.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          eventCode: eventCode.trim().toUpperCase(),
          name: name.trim(),
          description: description.trim(),
          venue: venue.trim(),
          city: city.trim(),
          category,
          moods,
          dateTime: parsedDate.toISOString(),
          ticketPrice: parsedPrice,
          totalSeats: parsedSeats,
          coverImage: coverImage.trim(),
          featured,
        },
        editingEvent?.id
      );
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save event.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto max-w-2xl w-[94vw]"
    >
      <div className="max-h-[90vh] overflow-y-auto rounded-2xl border border-white/15 bg-surface p-6 sm:p-7 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">
              Event Management
            </p>
            <h1 id={titleId} className="mt-1 font-display text-2xl font-bold text-warmwhite">
              {editingEvent ? `Edit ${editingEvent.name}` : 'Create New Event'}
            </h1>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-medium text-muted hover:text-warmwhite"
          >
            Close
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="admin-event-code" className="block text-xs font-medium text-muted mb-1">
                Event code *
              </label>
              <input
                id="admin-event-code"
                type="text"
                required
                value={eventCode}
                onChange={(e) => setEventCode(e.target.value)}
                placeholder="AH-MUS-204"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-canvas px-3.5 font-mono text-sm uppercase text-warmwhite"
              />
            </div>

            <div>
              <label htmlFor="admin-event-category" className="block text-xs font-medium text-muted mb-1">
                Category *
              </label>
              <select
                id="admin-event-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as EventCategory)}
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-canvas px-3.5 text-sm text-warmwhite"
              >
                {EVENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="admin-event-name" className="block text-xs font-medium text-muted mb-1">
              Event title *
            </label>
            <input
              id="admin-event-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Midnight Analog Sessions"
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-canvas px-3.5 text-sm text-warmwhite"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="admin-event-venue" className="block text-xs font-medium text-muted mb-1">
                Venue *
              </label>
              <input
                id="admin-event-venue"
                type="text"
                required
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="High Spirits Courtyard, Pune"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-canvas px-3.5 text-sm text-warmwhite"
              />
            </div>

            <div>
              <label htmlFor="admin-event-city" className="block text-xs font-medium text-muted mb-1">
                City
              </label>
              <input
                id="admin-event-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Pune"
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-canvas px-3.5 text-sm text-warmwhite"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="admin-event-datetime" className="block text-xs font-medium text-muted mb-1">
                Date & time *
              </label>
              <input
                id="admin-event-datetime"
                type="datetime-local"
                required
                value={dateTimeLocal}
                onChange={(e) => setDateTimeLocal(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-canvas px-3 text-sm text-warmwhite"
              />
            </div>

            <div>
              <label htmlFor="admin-event-price" className="block text-xs font-medium text-muted mb-1">
                Ticket price (₹) *
              </label>
              <input
                id="admin-event-price"
                type="number"
                min={0}
                step="0.01"
                required
                value={ticketPrice}
                onChange={(e) => setTicketPrice(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-canvas px-3.5 font-mono text-sm text-warmwhite"
              />
            </div>

            <div>
              <label htmlFor="admin-event-seats" className="block text-xs font-medium text-muted mb-1">
                Total seats *
              </label>
              <input
                id="admin-event-seats"
                type="number"
                min={1}
                step={1}
                required
                value={totalSeats}
                onChange={(e) => setTotalSeats(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-white/15 bg-canvas px-3.5 font-mono text-sm text-warmwhite"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-event-cover" className="block text-xs font-medium text-muted mb-1">
              Cover image URL *
            </label>
            <input
              id="admin-event-cover"
              type="text"
              required
              value={coverImage}
              onChange={(e) => setCoverImage(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-white/15 bg-canvas px-3.5 text-sm text-warmwhite"
            />
          </div>

          <div>
            <label htmlFor="admin-event-desc" className="block text-xs font-medium text-muted mb-1">
              Description *
            </label>
            <textarea
              id="admin-event-desc"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the lineup, doors open time, and venue vibe…"
              className="w-full rounded-xl border border-white/15 bg-canvas px-3.5 py-2.5 text-sm text-warmwhite"
            />
          </div>

          <fieldset className="rounded-xl border border-white/10 bg-canvas/60 p-3.5">
            <legend className="px-1 font-mono text-[11px] uppercase tracking-wider text-muted">
              Mood Tags
            </legend>
            <div className="mt-1 flex flex-wrap gap-3">
              {EVENT_MOODS.map((mood) => {
                const checked = moods.includes(mood);
                return (
                  <label
                    key={mood}
                    className="inline-flex items-center gap-2 text-xs text-warmwhite cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleMood(mood)}
                      className="h-4 w-4 accent-[#1ED760]"
                    />
                    {mood}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <label className="inline-flex items-center gap-2.5 text-sm text-warmwhite cursor-pointer">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="h-4 w-4 accent-[#1ED760]"
            />
            Feature in homepage editorial hero
          </label>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="min-h-[44px] rounded-full border border-white/15 px-5 py-2 text-sm font-medium text-warmwhite hover:bg-elevated"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] rounded-full bg-accent px-6 py-2 text-sm font-bold text-canvas hover:bg-accent-hover disabled:opacity-60"
            >
              {submitting
                ? 'Saving…'
                : editingEvent
                  ? 'Save Changes'
                  : 'Publish Event'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
