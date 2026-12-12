import { ArrowUpRight, Flame, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { EventItem } from '../types';
import {
  formatEventShortDate,
  formatEventTime,
  formatPrice,
  isEventPast,
} from '../utils/format';
import { EventImage } from './EventImage';

interface EventCardProps {
  event: EventItem;
  variant?: 'rail' | 'grid' | 'compact';
  rank?: number;
}

function SeatStatusBadge({ event }: { event: EventItem }) {
  if (isEventPast(event.dateTime)) {
    return (
      <span className="font-mono text-[11px] uppercase tracking-wider text-subtle">
        Ended
      </span>
    );
  }
  if (event.availableSeats === 0) {
    return (
      <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-danger">
        Sold Out
      </span>
    );
  }
  if (event.availableSeats <= 10) {
    return (
      <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-warning">
        Only {event.availableSeats} left
      </span>
    );
  }
  return (
    <span className="font-mono text-[11px] text-muted tabular-nums">
      {event.availableSeats} seats left
    </span>
  );
}

export function EventCard({ event, variant = 'grid', rank }: EventCardProps) {
  if (variant === 'compact') {
    return (
      <Link
        to={`/events/${event.id}`}
        className="group flex items-center gap-4 rounded-xl border border-white/10 bg-surface p-3 hover:border-white/25 hover:bg-elevated/70 transition-colors"
      >
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg">
          <EventImage
            src={event.coverImage}
            alt={event.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[11px] uppercase tracking-wider text-accent">
            {formatEventShortDate(event.dateTime)} · {formatEventTime(event.dateTime)}
          </p>
          <h3 className="mt-0.5 truncate font-display text-base font-bold text-warmwhite group-hover:text-accent transition-colors">
            {event.name}
          </h3>
          <p className="mt-0.5 truncate text-xs text-muted">{event.venue}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-mono text-sm font-semibold text-warmwhite tabular-nums">
            {formatPrice(event.ticketPrice)}
          </p>
          <SeatStatusBadge event={event} />
        </div>
      </Link>
    );
  }

  if (variant === 'rail') {
    return (
      <Link
        to={`/events/${event.id}`}
        className="group relative flex w-[280px] sm:w-[300px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface hover:border-white/25 transition-colors"
      >
        <div className="relative aspect-[16/10] overflow-hidden">
          <EventImage
            src={event.coverImage}
            alt={event.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/20 to-transparent" />

          {typeof rank === 'number' && (
            <span className="absolute left-3 top-3 rounded-md bg-canvas/85 px-2 py-0.5 font-mono text-xs font-semibold text-accent backdrop-blur-sm">
              {String(rank).padStart(2, '0')}
            </span>
          )}

          {event.ticketsSold > 0 && (
            <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-canvas/85 px-2.5 py-0.5 font-mono text-[11px] text-warmwhite backdrop-blur-sm">
              <Flame className="h-3 w-3 text-accent" aria-hidden="true" />
              {event.ticketsSold} booked
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col justify-between p-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-accent">
              {event.category} · {formatEventShortDate(event.dateTime)}
            </p>
            <h3 className="mt-1.5 line-clamp-2 font-display text-lg font-bold leading-snug text-warmwhite group-hover:text-accent transition-colors">
              {event.name}
            </h3>
            <p className="mt-1.5 flex items-center gap-1.5 truncate text-xs text-muted">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-subtle" aria-hidden="true" />
              <span className="truncate">{event.venue}</span>
            </p>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
            <span className="font-mono text-sm font-semibold text-warmwhite tabular-nums">
              {formatPrice(event.ticketPrice)}
            </span>
            <SeatStatusBadge event={event} />
          </div>
        </div>
      </Link>
    );
  }

  // variant === 'grid'
  return (
    <Link
      to={`/events/${event.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface hover:border-accent/40 transition-colors"
    >
      <div className="relative aspect-[16/10] overflow-hidden">
        <EventImage
          src={event.coverImage}
          alt={event.name}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-surface via-transparent to-transparent" />
        <span className="absolute left-3 top-3 rounded-full border border-white/15 bg-canvas/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-warmwhite backdrop-blur-sm">
          {event.category}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <p className="font-mono text-xs text-accent">
            {formatEventShortDate(event.dateTime)} · {formatEventTime(event.dateTime)}
          </p>
          <h3 className="mt-1.5 font-display text-lg font-bold leading-snug text-warmwhite group-hover:text-accent transition-colors">
            {event.name}
          </h3>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-subtle" aria-hidden="true" />
            <span className="truncate">{event.venue}</span>
          </p>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-3.5">
          <div>
            <p className="font-mono text-base font-bold text-warmwhite tabular-nums">
              {formatPrice(event.ticketPrice)}
            </p>
            <SeatStatusBadge event={event} />
          </div>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-warmwhite group-hover:border-accent group-hover:bg-accent group-hover:text-canvas transition-colors">
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}
