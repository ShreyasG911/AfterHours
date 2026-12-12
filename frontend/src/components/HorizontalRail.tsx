import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface HorizontalRailProps {
  headingId: string;
  eyebrow: string;
  title: string;
  seeAllTo: string;
  seeAllLabel: string;
  children: ReactNode;
}

export function HorizontalRail({
  headingId,
  eyebrow,
  title,
  seeAllTo,
  seeAllLabel,
  children,
}: HorizontalRailProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  function scrollByDirection(direction: -1 | 1) {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 340, behavior: 'smooth' });
  }

  return (
    <section
      aria-labelledby={headingId}
      className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">
            {eyebrow}
          </p>
          <h2 id={headingId} className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
            {title}
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollByDirection(-1)}
              aria-label={`Scroll ${title} left`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-surface text-warmwhite hover:border-white/30 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollByDirection(1)}
              aria-label={`Scroll ${title} right`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-surface text-warmwhite hover:border-white/30 transition-colors"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <Link
            to={seeAllTo}
            className="text-xs font-mono uppercase tracking-wider text-muted hover:text-accent transition-colors"
          >
            {seeAllLabel}
          </Link>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="mt-6 flex gap-5 overflow-x-auto pb-3 snap-x snap-mandatory no-scrollbar"
      >
        {children}
      </div>
    </section>
  );
}
