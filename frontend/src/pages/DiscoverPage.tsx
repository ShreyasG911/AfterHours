import { Compass, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getApiErrorMessage } from '../api/client';
import { searchEventsApi, type EventSortOption } from '../api/eventsApi';
import { EmptyState } from '../components/EmptyState';
import { EventCard } from '../components/EventCard';
import { EventCardSkeleton } from '../components/Skeletons';
import {
  CURATED_COLLECTIONS,
  EVENT_CATEGORIES,
  EVENT_MOODS,
  type CollectionSlug,
  type EventItem,
} from '../types';

export function DiscoverPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const urlQ = searchParams.get('q') || '';
  const urlVenue = searchParams.get('venue') || '';
  const urlCategory = searchParams.get('category') || '';
  const urlMood = searchParams.get('mood') || '';
  const urlCollection = (searchParams.get('collection') || '') as CollectionSlug | '';
  const urlFrom = searchParams.get('from') || '';
  const urlTo = searchParams.get('to') || '';
  const urlMinPrice = searchParams.get('minPrice') || '';
  const urlMaxPrice = searchParams.get('maxPrice') || '';
  const urlSort = (searchParams.get('sort') || 'date_asc') as EventSortOption;

  const [qInput, setQInput] = useState(urlQ);
  const [venueInput, setVenueInput] = useState(urlVenue);
  const [minPriceInput, setMinPriceInput] = useState(urlMinPrice);
  const [maxPriceInput, setMaxPriceInput] = useState(urlMaxPrice);

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Discover Events | AFTERHOURS';
  }, []);

  useEffect(() => {
    setQInput(urlQ);
    setVenueInput(urlVenue);
    setMinPriceInput(urlMinPrice);
    setMaxPriceInput(urlMaxPrice);
  }, [urlQ, urlVenue, urlMinPrice, urlMaxPrice]);

  useEffect(() => {
    let cancelled = false;

    async function fetchFiltered() {
      setLoading(true);
      setError(null);
      try {
        const list = await searchEventsApi({
          q: urlQ,
          venue: urlVenue,
          category: urlCategory,
          mood: urlMood,
          collection: urlCollection,
          from: urlFrom,
          to: urlTo,
          minPrice: urlMinPrice,
          maxPrice: urlMaxPrice,
          sort: urlSort,
        });
        if (!cancelled) {
          setEvents(list);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getApiErrorMessage(err, 'Unable to fetch events matching those filters.'));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchFiltered();
    return () => {
      cancelled = true;
    };
  }, [urlQ, urlVenue, urlCategory, urlMood, urlCollection, urlFrom, urlTo, urlMinPrice, urlMaxPrice, urlSort]);

  const updateParams = useCallback(
    (updates: Record<string, string>) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(updates)) {
        if (value.trim() === '') {
          next.delete(key);
        } else {
          next.set(key, value.trim());
        }
      }
      setSearchParams(next);
    },
    [searchParams, setSearchParams]
  );

  function handleApplySearch(event: FormEvent) {
    event.preventDefault();
    updateParams({
      q: qInput,
      venue: venueInput,
      minPrice: minPriceInput,
      maxPrice: maxPriceInput,
    });
  }

  function handleClearFilters() {
    setQInput('');
    setVenueInput('');
    setMinPriceInput('');
    setMaxPriceInput('');
    setSearchParams({});
  }

  const activeCollection = useMemo(
    () => CURATED_COLLECTIONS.find((c) => c.slug === urlCollection),
    [urlCollection]
  );

  const hasActiveFilters = Boolean(
    urlQ ||
      urlVenue ||
      urlCategory ||
      urlMood ||
      urlCollection ||
      urlFrom ||
      urlTo ||
      urlMinPrice ||
      urlMaxPrice ||
      urlSort !== 'date_asc'
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-white/10 pb-6">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">
          {activeCollection ? activeCollection.eyebrow : 'Event Directory'}
        </p>
        <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-warmwhite">
              {activeCollection
                ? activeCollection.title
                : urlCategory
                  ? `${urlCategory} Events`
                  : urlMood
                    ? `${urlMood}`
                    : 'Discover Live Events'}
            </h1>
            <p className="mt-1 text-sm text-muted">
              {activeCollection
                ? activeCollection.subtitle
                : 'Search by event name, venue, mood, date window, or ticket price.'}
            </p>
          </div>
          <p className="font-mono text-xs text-muted">
            {loading ? 'Loading…' : `${events.length} event${events.length === 1 ? '' : 's'} found`}
          </p>
        </div>
      </div>

      {/* Filters Panel */}
      <div className="mt-6">
        <form
          role="search"
          onSubmit={handleApplySearch}
          className="rounded-2xl border border-white/10 bg-surface p-5 space-y-5"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="md:col-span-5">
              <label htmlFor="discover-q" className="block text-xs font-medium text-muted mb-1.5">
                Event name or keyword
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  id="discover-q"
                  name="q"
                  type="search"
                  value={qInput}
                  onChange={(e) => setQInput(e.target.value)}
                  placeholder="e.g., Vinyl, Summit, Comedy…"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="min-h-[44px] w-full rounded-xl border border-white/10 bg-canvas pl-10 pr-3 text-sm text-warmwhite placeholder:text-subtle"
                />
              </div>
            </div>

            <div className="md:col-span-4">
              <label htmlFor="discover-venue" className="block text-xs font-medium text-muted mb-1.5">
                Venue or city
              </label>
              <input
                id="discover-venue"
                name="venue"
                type="text"
                value={venueInput}
                onChange={(e) => setVenueInput(e.target.value)}
                placeholder="e.g., Pune, Mumbai, antiSOCIAL"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-canvas px-3.5 text-sm text-warmwhite placeholder:text-subtle"
              />
            </div>

            <div className="md:col-span-3">
              <label htmlFor="discover-sort" className="block text-xs font-medium text-muted mb-1.5">
                Sort by
              </label>
              <select
                id="discover-sort"
                name="sort"
                value={urlSort}
                onChange={(e) => updateParams({ sort: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-canvas px-3.5 text-sm text-warmwhite"
              >
                <option value="date_asc">Soonest First</option>
                <option value="date_desc">Latest First</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="trending">Trending (Most Booked)</option>
                <option value="recent">Recently Added</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <div>
              <label htmlFor="discover-category" className="block text-xs font-medium text-muted mb-1.5">
                Category
              </label>
              <select
                id="discover-category"
                name="category"
                value={urlCategory}
                onChange={(e) => updateParams({ category: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-canvas px-3 text-sm text-warmwhite"
              >
                <option value="">All Categories</option>
                {EVENT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="discover-mood" className="block text-xs font-medium text-muted mb-1.5">
                Mood
              </label>
              <select
                id="discover-mood"
                name="mood"
                value={urlMood}
                onChange={(e) => updateParams({ mood: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-canvas px-3 text-sm text-warmwhite"
              >
                <option value="">Any Mood</option>
                {EVENT_MOODS.map((mood) => (
                  <option key={mood} value={mood}>
                    {mood}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="discover-from" className="block text-xs font-medium text-muted mb-1.5">
                From date
              </label>
              <input
                id="discover-from"
                name="from"
                type="date"
                value={urlFrom}
                onChange={(e) => updateParams({ from: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-canvas px-3 text-sm text-warmwhite"
              />
            </div>

            <div>
              <label htmlFor="discover-to" className="block text-xs font-medium text-muted mb-1.5">
                To date
              </label>
              <input
                id="discover-to"
                name="to"
                type="date"
                value={urlTo}
                onChange={(e) => updateParams({ to: e.target.value })}
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-canvas px-3 text-sm text-warmwhite"
              />
            </div>

            <div>
              <label htmlFor="discover-min-price" className="block text-xs font-medium text-muted mb-1.5">
                Min price (₹)
              </label>
              <input
                id="discover-min-price"
                name="minPrice"
                type="number"
                min={0}
                value={minPriceInput}
                onChange={(e) => setMinPriceInput(e.target.value)}
                placeholder="0"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-canvas px-3 text-sm text-warmwhite placeholder:text-subtle"
              />
            </div>

            <div>
              <label htmlFor="discover-max-price" className="block text-xs font-medium text-muted mb-1.5">
                Max price (₹)
              </label>
              <input
                id="discover-max-price"
                name="maxPrice"
                type="number"
                min={0}
                value={maxPriceInput}
                onChange={(e) => setMaxPriceInput(e.target.value)}
                placeholder="5000"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-canvas px-3 text-sm text-warmwhite placeholder:text-subtle"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <SlidersHorizontal className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Filters sync with the page URL for sharing</span>
            </div>

            <div className="flex items-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-warmwhite hover:bg-elevated transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear filters
                </button>
              )}
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-accent px-6 py-2 text-sm font-semibold text-canvas hover:bg-accent-hover transition-colors"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Results Grid */}
      <div className="mt-8">
        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <EventCardSkeleton key={idx} />
            ))}
          </div>
        ) : error ? (
          <EmptyState
            icon={<Compass className="h-6 w-6" aria-hidden="true" />}
            title="Search unavailable"
            description={error}
            actionLabel="Reset filters"
            onAction={handleClearFilters}
          />
        ) : events.length === 0 ? (
          <EmptyState
            icon={<Compass className="h-6 w-6" aria-hidden="true" />}
            title="No matching events found"
            description="Try clearing your price limits, broadening the date range, or searching another city."
            actionLabel="Clear all filters"
            onAction={handleClearFilters}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} variant="grid" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
