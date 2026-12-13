import { ChevronDown, LogOut, Menu, Search, Shield, Ticket, User as UserIcon, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { EVENT_CATEGORIES } from '../types';
import { BrandMark } from './BrandMark';

export function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const categoriesRef = useRef<HTMLDivElement>(null);
  const mobileMenuId = useId();
  const navigate = useNavigate();

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (categoriesRef.current && !categoriesRef.current.contains(event.target as Node)) {
        setCategoriesOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    setMobileMenuOpen(false);
    navigate(trimmed ? `/discover?q=${encodeURIComponent(trimmed)}` : '/discover');
  }

  function handleLogout() {
    logout();
    setMobileMenuOpen(false);
    navigate('/');
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors whitespace-nowrap ${
      isActive ? 'text-accent' : 'text-warmwhite/80 hover:text-warmwhite'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 lg:gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4 lg:gap-6">
          <Link to="/" aria-label="AFTERHOURS Home" className="shrink-0">
            <BrandMark />
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-3.5 lg:gap-5">
            <NavLink to="/" end className={navLinkClass}>
              Discover
            </NavLink>
            <NavLink to="/discover" className={navLinkClass}>
              Browse All
            </NavLink>

            <div ref={categoriesRef} className="relative">
              <button
                type="button"
                aria-expanded={categoriesOpen}
                onClick={() => setCategoriesOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 text-sm font-medium text-warmwhite/80 hover:text-warmwhite transition-colors"
              >
                Categories
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${categoriesOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {categoriesOpen && (
                <div className="absolute left-0 top-full mt-3 w-56 rounded-xl border border-white/10 bg-surface p-2 shadow-2xl">
                  <ul className="grid grid-cols-1 gap-0.5">
                    {EVENT_CATEGORIES.map((category) => (
                      <li key={category}>
                        <Link
                          to={`/discover?category=${encodeURIComponent(category)}`}
                          onClick={() => setCategoriesOpen(false)}
                          className="block rounded-lg px-3 py-2 text-sm text-warmwhite/85 hover:bg-elevated hover:text-accent transition-colors"
                        >
                          {category}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {isAuthenticated && (
              <NavLink to="/my-tickets" className={navLinkClass}>
                My Tickets
              </NavLink>
            )}
            {isAdmin && (
              <NavLink to="/admin" className={navLinkClass}>
                Admin
              </NavLink>
            )}
          </nav>
        </div>

        <div className="hidden md:block flex-1 max-w-[180px] lg:max-w-xs">
          <form role="search" onSubmit={handleSearchSubmit} className="relative">
            <label htmlFor="nav-search-input" className="visually-hidden">
              Search events or venues
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="nav-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search artists, events, venues…"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="h-10 w-full rounded-full border border-white/10 bg-surface pl-9 pr-4 text-sm text-warmwhite placeholder:text-subtle focus:border-accent/60 focus:outline-none"
            />
          </form>
        </div>

        <div className="hidden md:flex items-center gap-3">
          {isAuthenticated && user ? (
            <>
              <Link
                to="/my-tickets"
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/10 bg-surface px-3.5 py-1.5 text-sm text-warmwhite hover:border-white/25 transition-colors"
              >
                {isAdmin ? (
                  <Shield className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                ) : (
                  <UserIcon className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                )}
                <span className="max-w-[130px] truncate">{user.name}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Log out"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/10 px-3.5 py-1.5 text-xs font-medium text-muted hover:text-warmwhite hover:border-white/25 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Log out
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="min-h-[40px] inline-flex items-center rounded-full px-4 py-1.5 text-sm font-medium text-warmwhite/85 hover:text-warmwhite transition-colors"
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="min-h-[40px] inline-flex items-center rounded-full bg-accent px-5 py-1.5 text-sm font-semibold text-canvas hover:bg-accent-hover transition-colors"
              >
                Register
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          aria-expanded={mobileMenuOpen}
          aria-controls={mobileMenuId}
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 text-warmwhite hover:bg-surface"
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileMenuOpen && (
        <div
          id={mobileMenuId}
          className="md:hidden border-t border-white/10 bg-surface px-4 py-4 space-y-4"
        >
          <form role="search" onSubmit={handleSearchSubmit} className="relative">
            <label htmlFor="mobile-nav-search" className="visually-hidden">
              Search events or venues
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="mobile-nav-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events or venues…"
              className="h-11 w-full rounded-full border border-white/10 bg-canvas pl-9 pr-4 text-sm text-warmwhite placeholder:text-subtle"
            />
          </form>

          <nav aria-label="Mobile" className="flex flex-col gap-1">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-warmwhite hover:bg-elevated"
            >
              Discover
            </Link>
            <Link
              to="/discover"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-medium text-warmwhite hover:bg-elevated"
            >
              Browse & Filter
            </Link>
            {isAuthenticated && (
              <Link
                to="/my-tickets"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-warmwhite hover:bg-elevated"
              >
                <Ticket className="h-4 w-4 text-accent" aria-hidden="true" />
                My Tickets
              </Link>
            )}
            {isAdmin && (
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-accent hover:bg-elevated"
              >
                <Shield className="h-4 w-4" aria-hidden="true" />
                Admin Console
              </Link>
            )}
          </nav>

          <div className="border-t border-white/10 pt-3 flex items-center justify-between gap-3">
            {isAuthenticated && user ? (
              <>
                <span className="text-sm text-muted truncate">{user.email}</span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-warmwhite"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 text-center rounded-full border border-white/15 py-2.5 text-sm font-medium text-warmwhite"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 text-center rounded-full bg-accent py-2.5 text-sm font-semibold text-canvas"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
