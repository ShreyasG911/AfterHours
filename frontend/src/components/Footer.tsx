import { Link } from 'react-router-dom';
import { CURATED_COLLECTIONS, EVENT_CATEGORIES } from '../types';
import { BrandMark } from './BrandMark';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-white/10 bg-surface/50">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="space-y-4 md:col-span-2">
            <BrandMark />
            <p className="max-w-md text-sm leading-relaxed text-muted">
              AFTERHOURS is an editorial live-culture discovery and ticketing platform built for
              concerts, underground sound rooms, independent theatre, and builder gatherings.
            </p>
            <p className="font-mono text-xs text-subtle">
              LIVE CULTURE, CURATED • PUNE / MUMBAI / BENGALURU
            </p>
          </div>

          <div>
            <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-warmwhite">
              Categories
            </h2>
            <ul className="mt-4 grid grid-cols-2 gap-2 text-sm text-muted">
              {EVENT_CATEGORIES.map((category) => (
                <li key={category}>
                  <Link
                    to={`/discover?category=${encodeURIComponent(category)}`}
                    className="hover:text-accent transition-colors"
                  >
                    {category}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-warmwhite">
              Curated Edits
            </h2>
            <ul className="mt-4 space-y-2 text-sm text-muted">
              {CURATED_COLLECTIONS.map((col) => (
                <li key={col.slug}>
                  <Link
                    to={`/discover?collection=${col.slug}`}
                    className="hover:text-accent transition-colors"
                  >
                    {col.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-xs text-subtle sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} AFTERHOURS Live Experiences.</p>
          <div className="flex items-center gap-5">
            <Link to="/discover" className="hover:text-warmwhite transition-colors">
              Discover
            </Link>
            <Link to="/my-tickets" className="hover:text-warmwhite transition-colors">
              My Tickets
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
