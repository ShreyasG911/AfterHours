import { ArrowRight, Calendar, Compass, MapPin, Sparkles, Ticket } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { listEventsApi, searchEventsApi } from '../api/eventsApi';
import { EmptyState } from '../components/EmptyState';
import { EventCard } from '../components/EventCard';
import { EventImage } from '../components/EventImage';
import { EventCardSkeleton, HeroSkeleton } from '../components/Skeletons';
import {
  CURATED_COLLECTIONS,
  EVENT_CATEGORIES,
  EVENT_MOODS,
  type EventItem,
  type EventMood,
} from '../types';
import {
  formatEventDate,
  formatEventTime,
  formatPrice,
  isUpcomingWeekendEvent,
} from '../utils/format';

export function HomePage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [recentEvents, setRecentEvents] = useState<EventItem[]>([]);
  const [trendingEvents, setTrendingEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heroIndex, setHeroIndex] = useState(0);

  const [selectedMood, setSelectedMood] = useState<EventMood>(EVENT_MOODS[0]);
  const [moodEvents, setMoodEvents] = useState<EventItem[]>([]);
  const [moodLoading, setMoodLoading] = useState(false);

  useEffect(() => {
    document.title = 'AFTERHOURS — Live culture, curated.';
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadHomepageData() {
      setLoading(true);
      setError(null);
      try {
        const [allUpcoming, trending, recent] = await Promise.all([
          listEventsApi({ sort: 'date_asc', upcoming: true }),
          listEventsApi({ sort: 'trending', upcoming: true }),
          listEventsApi({ sort: 'recent', upcoming: true }),
        ]);

        if (!cancelled) {
          setEvents(allUpcoming);
          setTrendingEvents(trending);
          setRecentEvents(recent);
        }
      } catch {
        if (!cancelled) {
          setError('Unable to load live events right now. Please check your connection.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadHomepageData();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadMoodEvents() {
      setMoodLoading(true);
      try {
        const results = await searchEventsApi({
          mood: selectedMood,
          upcoming: 'true',
          sort: 'trending',
        });
        if (!cancelled) {
          setMoodEvents(results);
        }
      } catch {
        if (!cancelled) {
          setMoodEvents([]);
        }
      } finally {
        if (!cancelled) {
          setMoodLoading(false);
        }
      }
    }

    loadMoodEvents();
    return () => {
      cancelled = true;
    };
  }, [selectedMood]);

  const featuredSlides = useMemo(() => {
    const flagged = events.filter((e) => e.featured);
    return (flagged.length > 0 ? flagged : events).slice(0, 3);
  }, [events]);

  const activeHero = featuredSlides[heroIndex] || featuredSlides[0] || null;

  const weekendEvents = useMemo(
    () => events.filter((event) => isUpcomingWeekendEvent(event.dateTime)),
    [events]
  );

  const spotlightSet = weekendEvents.length > 0 ? weekendEvents : events;

  return (
    <div className="pb-10">
      {/* Editorial Hero */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {loading ? (
          <HeroSkeleton />
        ) : error ? (
          <EmptyState
            icon={<Compass className="h-6 w-6" aria-hidden="true" />}
            title="Could not reach the stage"
            description={error}
            actionLabel="Browse Discover"
            actionTo="/discover"
          />
        ) : activeHero ? (
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-surface">
            <div className="relative min-h-[460px] md:min-h-[540px] flex flex-col justify-end">
              <EventImage
                src={activeHero.coverImage}
                alt={activeHero.name}
                loading="eager"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/70 to-canvas/20"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-canvas/90 via-canvas/45 to-transparent"
              />

              <div className="relative z-10 grid grid-cols-1 items-end gap-8 p-6 sm:p-10 lg:grid-cols-12">
                <div className="lg:col-span-8 space-y-4">
                  <div className="inline-flex items-center gap-2 rounded-full border border-accent/35 bg-canvas/75 px-3 py-1 backdrop-blur-sm">
                    <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
                    <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">
                      Featured · {activeHero.category}
                    </span>
                  </div>

                  <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.04] tracking-tight text-warmwhite">
                    {activeHero.name}
                  </h1>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-xs sm:text-sm text-warmwhite/85">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-accent" aria-hidden="true" />
                      {activeHero.venue}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-accent" aria-hidden="true" />
                      {formatEventDate(activeHero.dateTime)} · {formatEventTime(activeHero.dateTime)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-accent font-semibold">
                      <Ticket className="h-4 w-4" aria-hidden="true" />
                      From {formatPrice(activeHero.ticketPrice)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Link
                      to={`/events/${activeHero.id}`}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-accent px-7 py-3 text-sm font-bold text-canvas hover:bg-accent-hover transition-colors"
                    >
                      Book Tickets
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      to="/discover"
                      className="inline-flex min-h-[48px] items-center rounded-full border border-white/20 bg-canvas/60 px-6 py-3 text-sm font-medium text-warmwhite backdrop-blur-sm hover:border-white/40 transition-colors"
                    >
                      Explore All Events
                    </Link>
                  </div>
                </div>

                {featuredSlides.length > 1 && (
                  <div className="lg:col-span-4 flex flex-col gap-2">
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                      On Rotation
                    </p>
                    {featuredSlides.map((slide, idx) => (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => setHeroIndex(idx)}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                          idx === heroIndex
                            ? 'border-accent/60 bg-canvas/85 text-warmwhite'
                            : 'border-white/10 bg-canvas/50 text-muted hover:text-warmwhite hover:border-white/25'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold">{slide.name}</p>
                          <p className="truncate font-mono text-[10px] text-subtle">
                            {slide.city || slide.category} · {formatPrice(slide.ticketPrice)}
                          </p>
                        </div>
                        <span className="font-mono text-[10px] text-accent">
                          0{idx + 1}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <EmptyState
            icon={<Compass className="h-6 w-6" aria-hidden="true" />}
            title="Fresh live calendar coming soon"
            description="No upcoming events are published yet. Check Discover or sign in as an admin to add new events."
            actionLabel="Open Discover"
            actionTo="/discover"
          />
        )}
      </section>

      {/* Discover Categories */}
      <section aria-labelledby="categories-heading" className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="categories-heading" className="font-display text-xl sm:text-2xl font-bold tracking-tight">
            Browse by Category
          </h2>
          <Link
            to="/discover"
            className="text-xs font-mono uppercase tracking-wider text-muted hover:text-accent transition-colors"
          >
            View all →
          </Link>
        </div>

        <ul className="mt-4 flex flex-wrap gap-2.5">
          {EVENT_CATEGORIES.map((category) => (
            <li key={category}>
              <Link
                to={`/discover?category=${encodeURIComponent(category)}`}
                className="inline-flex min-h-[42px] items-center rounded-full border border-white/10 bg-surface px-5 py-2 text-sm font-medium text-warmwhite/90 hover:border-accent/60 hover:bg-elevated hover:text-accent transition-colors"
              >
                {category}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Trending Events Horizontal Rail */}
      <section aria-labelledby="trending-heading" className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">
              Live Booking Velocity
            </p>
            <h2 id="trending-heading" className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Trending Now
            </h2>
          </div>
          <Link
            to="/discover?sort=trending"
            className="text-xs font-mono uppercase tracking-wider text-muted hover:text-accent transition-colors"
          >
            See chart →
          </Link>
        </div>

        <div className="mt-6 flex gap-5 overflow-x-auto pb-3 snap-x snap-mandatory no-scrollbar">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="w-[280px] sm:w-[300px] shrink-0">
                  <EventCardSkeleton />
                </div>
              ))
            : trendingEvents.slice(0, 8).map((event, idx) => (
                <EventCard key={event.id} event={event} variant="rail" rank={idx + 1} />
              ))}
        </div>
      </section>

      {/* This Weekend Editorial Split */}
      {!loading && spotlightSet.length > 0 && (
        <section aria-labelledby="weekend-heading" className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">
                {weekendEvents.length > 0 ? 'Friday — Sunday' : 'Up Next on Stage'}
              </p>
              <h2 id="weekend-heading" className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
                {weekendEvents.length > 0 ? 'This Weekend' : 'Coming Up Next'}
              </h2>
            </div>
            <Link
              to="/discover?collection=weekend-edit"
              className="text-xs font-mono uppercase tracking-wider text-muted hover:text-accent transition-colors"
            >
              Weekend edit →
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Link
              to={`/events/${spotlightSet[0].id}`}
              className="group relative overflow-hidden rounded-2xl border border-white/10 bg-surface lg:col-span-6 min-h-[320px] flex flex-col justify-end"
            >
              <EventImage
                src={spotlightSet[0].coverImage}
                alt={spotlightSet[0].name}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/60 to-transparent" />
              <div className="relative z-10 p-6">
                <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-accent">
                  Spotlight · {spotlightSet[0].category}
                </span>
                <h3 className="mt-2 font-display text-2xl font-bold text-warmwhite group-hover:text-accent transition-colors">
                  {spotlightSet[0].name}
                </h3>
                <p className="mt-1 text-sm text-warmwhite/80">{spotlightSet[0].venue}</p>
                <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-3 font-mono text-xs">
                  <span className="text-muted">
                    {formatEventDate(spotlightSet[0].dateTime)} · {formatEventTime(spotlightSet[0].dateTime)}
                  </span>
                  <span className="font-semibold text-accent">
                    {formatPrice(spotlightSet[0].ticketPrice)}
                  </span>
                </div>
              </div>
            </Link>

            <div className="lg:col-span-6 flex flex-col justify-between gap-3">
              {spotlightSet.slice(1, 5).map((event) => (
                <EventCard key={event.id} event={event} variant="compact" />
              ))}
              {spotlightSet.length === 1 && (
                <EmptyState
                  title="More shows dropping soon"
                  description="Check the full discovery catalog to explore upcoming weeks."
                  actionLabel="Browse Discover"
                  actionTo="/discover"
                />
              )}
            </div>
          </div>
        </section>
      )}

      {/* Explore by Mood */}
      <section aria-labelledby="mood-heading" className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Tune Your Frequency
            </p>
            <h2 id="mood-heading" className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Explore by Mood
            </h2>
          </div>

          <Link
            to={`/discover?mood=${encodeURIComponent(selectedMood)}`}
            className="text-xs font-mono uppercase tracking-wider text-muted hover:text-accent transition-colors"
          >
            All in {selectedMood} →
          </Link>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5" role="tablist" aria-label="Event moods">
          {EVENT_MOODS.map((mood) => {
            const active = mood === selectedMood;
            return (
              <button
                key={mood}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedMood(mood)}
                className={`min-h-[44px] rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-accent text-canvas'
                    : 'border border-white/10 bg-surface text-warmwhite/80 hover:border-white/25 hover:text-warmwhite'
                }`}
              >
                {mood}
              </button>
            );
          })}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {moodLoading ? (
            Array.from({ length: 3 }).map((_, i) => <EventCardSkeleton key={i} />)
          ) : moodEvents.length > 0 ? (
            moodEvents.slice(0, 3).map((event) => (
              <EventCard key={event.id} event={event} variant="grid" />
            ))
          ) : (
            <div className="sm:col-span-2 lg:col-span-3">
              <EmptyState
                title={`No upcoming "${selectedMood}" events yet`}
                description="Switch moods above or browse the full calendar."
                actionLabel="Browse All Events"
                actionTo="/discover"
              />
            </div>
          )}
        </div>
      </section>

      {/* Curated Collections */}
      <section aria-labelledby="collections-heading" className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">
            Editorial Playlists
          </p>
          <h2 id="collections-heading" className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Curated Collections
          </h2>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CURATED_COLLECTIONS.map((col) => (
            <Link
              key={col.slug}
              to={`/discover?collection=${col.slug}`}
              className="group relative aspect-[4/5] overflow-hidden rounded-2xl border border-white/10 bg-surface flex flex-col justify-end p-5 hover:border-white/30 transition-colors"
            >
              <EventImage
                src={col.coverImage}
                alt={col.title}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/65 to-canvas/10" />
              <div className="relative z-10 space-y-1.5">
                <span
                  className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em]"
                  style={{ color: col.accentColor }}
                >
                  {col.eyebrow}
                </span>
                <h3 className="font-display text-xl font-bold text-warmwhite group-hover:text-accent transition-colors">
                  {col.title}
                </h3>
                <p className="text-xs leading-relaxed text-muted">{col.subtitle}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Recently Added */}
      {!loading && recentEvents.length > 0 && (
        <section aria-labelledby="recent-heading" className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">
                Fresh Drops
              </p>
              <h2 id="recent-heading" className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Recently Added
              </h2>
            </div>
            <Link
              to="/discover?sort=recent"
              className="text-xs font-mono uppercase tracking-wider text-muted hover:text-accent transition-colors"
            >
              Explore newest →
            </Link>
          </div>

          <div className="mt-6 flex gap-5 overflow-x-auto pb-3 snap-x snap-mandatory no-scrollbar">
            {recentEvents.slice(0, 8).map((event) => (
              <EventCard key={event.id} event={event} variant="rail" />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
