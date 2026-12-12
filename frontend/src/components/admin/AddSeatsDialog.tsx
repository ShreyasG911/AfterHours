import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { getApiErrorMessage } from '../../api/client';
import type { EventItem } from '../../types';

interface AddSeatsDialogProps {
  event: EventItem | null;
  onClose: () => void;
  onSubmit: (eventId: string, additionalSeats: number) => Promise<void>;
}

export function AddSeatsDialog({ event, onClose, onSubmit }: AddSeatsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const [additionalSeats, setAdditionalSeats] = useState('25');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (event && !dialog.open) {
      setAdditionalSeats('25');
      setError(null);
      dialog.showModal();
    } else if (!event && dialog.open) {
      dialog.close();
    }
  }, [event]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!event) return;

    const count = Number(additionalSeats);
    if (!Number.isInteger(count) || count < 1) {
      setError('Additional seats must be a whole number of at least 1.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(event.id, count);
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to add seats.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto"
    >
      <div className="rounded-2xl border border-white/15 bg-surface p-6 shadow-2xl">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">
          Capacity Expansion
        </p>
        <h1 id={titleId} className="mt-1 font-display text-xl font-bold text-warmwhite">
          Add Seats{event ? ` · ${event.name}` : ''}
        </h1>
        {event && (
          <p className="mt-2 font-mono text-xs text-muted">
            Current: {event.availableSeats} available / {event.totalSeats} total
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-danger/40 bg-danger/10 px-4 py-2.5 text-xs text-danger"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-5">
          <div>
            <label htmlFor="additional-seats-input" className="block text-sm font-medium text-warmwhite mb-1.5">
              Additional seats to release
            </label>
            <input
              id="additional-seats-input"
              type="number"
              min={1}
              step={1}
              required
              autoFocus
              value={additionalSeats}
              onChange={(e) => setAdditionalSeats(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-white/15 bg-canvas px-4 font-mono text-base text-warmwhite"
            />
          </div>

          <div className="flex justify-end gap-3">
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
              {submitting ? 'Updating…' : 'Release Seats'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
