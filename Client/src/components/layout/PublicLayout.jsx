import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  AUTH_ROUTES,
  PUBLIC_FOOTER_GROUPS,
  PUBLIC_NAV_ITEMS,
  PUBLIC_ROUTES,
} from '../../app/constants/routes';
import BrandMark from '../shared/BrandMark';

export default function PublicLayout({ children }) {
  const { pathname } = useLocation();
  const [openMenuPath, setOpenMenuPath] = useState(null);
  const mobileMenuOpen = openMenuPath === pathname;

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpenMenuPath(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const toggleMobileMenu = () => {
    setOpenMenuPath((prev) => (prev === pathname ? null : pathname));
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background font-body">
      {/* Skip link for keyboard navigation */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded focus:bg-primary-navy focus:text-on-primary-navy focus:font-label focus:text-label-lg"
      >
        Skip to main content
      </a>

      {/* Public Editorial Navigation Header */}
      <header className="sticky top-0 z-30 bg-surface border-b border-border">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <BrandMark size="md" asLink to={PUBLIC_ROUTES.HOME} />

          {/* Desktop Nav Links */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
            {PUBLIC_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `font-label text-label-lg transition-colors duration-state-change whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded ${
                    isActive
                      ? 'text-primary'
                      : 'text-text-secondary hover:text-primary'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Auth & Primary CTA */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <Link
              to={AUTH_ROUTES.LOGIN}
              className="px-3 py-2 rounded font-label text-label-lg text-on-surface hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change whitespace-nowrap"
            >
              Login
            </Link>
            <Link
              to={AUTH_ROUTES.REGISTER}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change whitespace-nowrap"
            >
              <span className="font-label text-label-lg">Get Started</span>
            </Link>
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="public-mobile-menu"
            onClick={toggleMobileMenu}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded border border-border bg-surface text-on-surface hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>

        {/* Mobile Navigation Panel */}
        {mobileMenuOpen && (
          <div
            id="public-mobile-menu"
            className="md:hidden border-t border-border bg-surface px-4 py-4 flex flex-col gap-3"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {PUBLIC_NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `px-3 py-2 rounded font-label text-label-lg transition-colors duration-state-change ${
                      isActive
                        ? 'bg-soft-teal text-primary-navy'
                        : 'text-text-secondary hover:bg-surface-subtle hover:text-on-surface'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="pt-3 border-t border-border flex items-center gap-3">
              <Link
                to={AUTH_ROUTES.LOGIN}
                className="flex-1 text-center px-4 py-2 rounded border border-border bg-surface font-label text-label-lg text-on-surface hover:bg-surface-subtle transition-colors duration-state-change"
              >
                Login
              </Link>
              <Link
                to={AUTH_ROUTES.REGISTER}
                className="flex-1 text-center px-4 py-2 rounded bg-primary font-label text-label-lg text-on-primary hover:bg-primary-navy transition-colors duration-state-change"
              >
                Get Started
              </Link>
            </div>
          </div>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      {/* Comprehensive Editorial Footer */}
      <footer className="bg-surface border-t border-border">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col gap-10">
          <div className="grid grid-cols-2 md:grid-cols-12 gap-8">
            <div className="col-span-2 md:col-span-5 flex flex-col gap-3">
              <BrandMark size="sm" asLink={false} />
              <p className="font-body text-body-sm text-text-secondary max-w-sm text-pretty">
                Personalized academic planning, deadline management, and study session analytics
                for university students.
              </p>
            </div>

            {PUBLIC_FOOTER_GROUPS.map((group) => (
              <div key={group.heading} className={`${group.colSpanClass} flex flex-col gap-2.5`}>
                <span className="font-label text-label-md text-on-surface">{group.heading}</span>
                {group.links.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    className="font-body text-body-sm text-text-secondary hover:text-primary transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded w-fit"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            ))}
          </div>

          <div className="pt-6 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="font-body text-body-sm text-text-muted">
              © 2026 Smart AI Study Planner. All rights reserved.
            </span>
            <span className="font-body text-body-sm text-text-muted">
              Designed for academic focus.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
