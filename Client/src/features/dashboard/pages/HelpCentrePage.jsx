import { useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FAQ_CATEGORIES,
  FAQ_ITEMS,
  POPULAR_FAQ_SHORTCUTS,
  filterAndGroupFaqItems,
} from '../../../app/constants/faq';
import { PUBLIC_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import PublicLayout from '../../../components/layout/PublicLayout';
import { useAuth } from '../../auth/hooks/useAuth';

function renderAnswerSegments(segments = []) {
  return segments.map((segment, index) =>
    segment.type === 'strong' ? (
      <strong key={index} className="font-semibold text-primary-navy">
        {segment.text}
      </strong>
    ) : (
      <span key={index}>{segment.text}</span>
    )
  );
}

/**
 * Screen 49 — FAQ / Help Centre (`/faq`, `/help`).
 * Public and authenticated knowledge base powered by centrally managed FAQ content,
 * live keyword search, category filtering, popular question jump links, and
 * WAI-ARIA keyboard-accessible accordions.
 */
export default function HelpCentrePage() {
  const { isAuthenticated } = useAuth();

  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState(() => {
    const initial = {};
    for (const item of FAQ_ITEMS) {
      if (item.defaultExpanded) {
        initial[item.id] = true;
      }
    }
    return initial;
  });
  const [feedbackById, setFeedbackById] = useState({});

  const triggerRefs = useRef(new Map());

  const { groups, totalMatches } = useMemo(
    () =>
      filterAndGroupFaqItems({
        items: FAQ_ITEMS,
        categories: FAQ_CATEGORIES,
        activeCategory,
        searchQuery,
      }),
    [activeCategory, searchQuery]
  );

  const visibleItemIds = useMemo(
    () => groups.flatMap((group) => group.items.map((item) => item.id)),
    [groups]
  );

  const toggleItem = useCallback((itemId) => {
    setExpandedIds((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  }, []);

  const handleJumpToPopular = useCallback((itemId) => {
    setActiveCategory('all');
    setSearchQuery('');
    setExpandedIds((prev) => ({
      ...prev,
      [itemId]: true,
    }));

    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        const element = document.getElementById(itemId);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        const trigger = triggerRefs.current.get(itemId);
        if (trigger && typeof trigger.focus === 'function') {
          trigger.focus({ preventScroll: true });
        }
      });
    }
  }, []);

  const handleAccordionKeyDown = useCallback(
    (event, currentId) => {
      const currentIndex = visibleItemIds.indexOf(currentId);
      if (currentIndex === -1 || visibleItemIds.length === 0) return;

      let nextIndex = null;
      if (event.key === 'ArrowDown') {
        nextIndex = (currentIndex + 1) % visibleItemIds.length;
      } else if (event.key === 'ArrowUp') {
        nextIndex = (currentIndex - 1 + visibleItemIds.length) % visibleItemIds.length;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = visibleItemIds.length - 1;
      }

      if (nextIndex !== null) {
        event.preventDefault();
        const targetId = visibleItemIds[nextIndex];
        const targetTrigger = triggerRefs.current.get(targetId);
        if (targetTrigger && typeof targetTrigger.focus === 'function') {
          targetTrigger.focus();
        }
      }
    },
    [visibleItemIds]
  );

  const handleFeedback = useCallback((itemId, value) => {
    setFeedbackById((prev) => ({
      ...prev,
      [itemId]: value,
    }));
  }, []);

  const handleResetFilters = useCallback(() => {
    setActiveCategory('all');
    setSearchQuery('');
  }, []);

  const hasActiveFilter = activeCategory !== 'all' || searchQuery.trim().length > 0;

  return (
    <PublicLayout>
      {/* Knowledge Base Search Header */}
      <section id="help-center" className="bg-surface border-b border-border">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="max-w-2xl flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-md text-primary uppercase tracking-wider">
                Help Center
              </span>
              {isAuthenticated ? (
                <Link
                  to={WORKSPACE_ROUTES.DASHBOARD}
                  className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:text-primary-navy transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    arrow_back
                  </span>
                  <span>Return to Workspace</span>
                </Link>
              ) : null}
            </div>

            <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-primary-navy text-balance">
              Frequently Asked Questions
            </h1>
            <p className="font-body text-body-lg text-text-secondary text-pretty">
              Find clear answers on setting up your subjects, generating AI-assisted study plans,
              tracking sessions, and managing your subscription.
            </p>

            {/* Search Input */}
            <div className="pt-2">
              <label htmlFor="faq-search" className="sr-only">
                Search help articles and questions
              </label>
              <div className="relative">
                <span
                  className="material-symbols-outlined text-[20px] text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  id="faq-search"
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search questions (e.g., AI plan, timetable, Free vs Premium, password)..."
                  className="w-full pl-11 pr-10 py-2.5 rounded-md border border-border bg-background font-body text-body-md text-on-surface placeholder:text-text-muted focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search query"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-7 h-7 rounded text-text-secondary hover:text-primary-navy hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      close
                    </span>
                  </button>
                ) : null}
              </div>
              <p className="sr-only" role="status" aria-live="polite">
                {totalMatches} {totalMatches === 1 ? 'question' : 'questions'} available
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Structured Knowledge Base Layout */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Category Sidebar (3 cols) */}
          <aside className="lg:col-span-3 lg:sticky lg:top-24 flex flex-col gap-3">
            <h2 className="font-label text-label-md text-text-secondary uppercase tracking-wider px-2">
              Categories
            </h2>
            <nav aria-label="FAQ categories" className="flex flex-wrap lg:flex-col gap-1.5">
              {FAQ_CATEGORIES.map((category) => {
                const isSelected = activeCategory === category.key;
                return (
                  <button
                    key={category.key}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setActiveCategory(category.key)}
                    className={
                      isSelected
                        ? 'text-left px-3 py-2 rounded bg-primary-navy text-on-primary-navy font-label text-label-lg transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer'
                        : 'text-left px-3 py-2 rounded bg-surface border border-border lg:border-transparent text-text-secondary hover:bg-surface-subtle hover:text-on-surface font-label text-label-lg transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer'
                    }
                  >
                    {category.label}
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Structured Content Column (9 cols) */}
          <div className="lg:col-span-9 flex flex-col gap-10 min-w-0">
            {/* Popular Questions Strip */}
            <section
              aria-label="Popular questions"
              className="bg-surface border border-border rounded-md p-5 sm:p-6 flex flex-col gap-4"
            >
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                  star
                </span>
                <h2 className="font-headline text-title-md text-primary-navy">Popular questions</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {POPULAR_FAQ_SHORTCUTS.map((shortcut) => (
                  <button
                    key={shortcut.itemId}
                    type="button"
                    onClick={() => handleJumpToPopular(shortcut.itemId)}
                    className="p-3 rounded border border-border bg-background hover:border-primary transition-colors duration-state-change flex items-center justify-between gap-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
                  >
                    <span className="font-body text-body-md text-on-surface">{shortcut.label}</span>
                    <span
                      className="material-symbols-outlined text-[18px] text-text-secondary shrink-0"
                      aria-hidden="true"
                    >
                      arrow_forward
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* Accordion FAQ List or Empty Search State */}
            {groups.length > 0 ? (
              <div className="flex flex-col gap-8">
                {groups.map((group) => (
                  <section
                    key={group.key}
                    aria-labelledby={`faq-group-${group.key}`}
                    className="flex flex-col gap-3"
                  >
                    <h2
                      id={`faq-group-${group.key}`}
                      className="font-headline text-headline-sm text-primary-navy"
                    >
                      {group.label}
                    </h2>

                    <div className="bg-surface border border-border rounded-md divide-y divide-border">
                      {group.items.map((item) => {
                        const isExpanded = Boolean(expandedIds[item.id]);
                        const feedbackChoice = feedbackById[item.id] || null;
                        const triggerId = `trigger-${item.id}`;
                        const panelId = `ans-${item.id}`;

                        return (
                          <div key={item.id} id={item.id} className="scroll-mt-24">
                            <h3>
                              <button
                                ref={(node) => {
                                  if (node) {
                                    triggerRefs.current.set(item.id, node);
                                  } else {
                                    triggerRefs.current.delete(item.id);
                                  }
                                }}
                                id={triggerId}
                                type="button"
                                aria-expanded={isExpanded}
                                aria-controls={panelId}
                                onClick={() => toggleItem(item.id)}
                                onKeyDown={(event) => handleAccordionKeyDown(event, item.id)}
                                className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 hover:bg-background transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary cursor-pointer"
                              >
                                <span className="font-title text-title-sm text-on-surface">
                                  {item.question}
                                </span>
                                <span
                                  className="material-symbols-outlined text-[20px] text-text-secondary shrink-0"
                                  aria-hidden="true"
                                >
                                  {isExpanded ? 'expand_less' : 'expand_more'}
                                </span>
                              </button>
                            </h3>

                            {isExpanded ? (
                              <div
                                id={panelId}
                                role="region"
                                aria-labelledby={triggerId}
                                className="px-5 pb-5 pt-1 flex flex-col gap-4"
                              >
                                <p className="font-body text-body-md text-text-secondary text-pretty">
                                  {renderAnswerSegments(item.answerSegments)}
                                </p>

                                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
                                  <span className="font-body text-body-sm text-text-secondary">
                                    Was this helpful?
                                  </span>

                                  {feedbackChoice ? (
                                    <div
                                      role="status"
                                      aria-live="polite"
                                      className="flex flex-wrap items-center gap-3"
                                    >
                                      <span className="font-label text-label-md text-primary">
                                        Thanks for your feedback.
                                      </span>
                                      {feedbackChoice === 'no' ? (
                                        <Link
                                          to={PUBLIC_ROUTES.CONTACT}
                                          className="font-label text-label-md text-primary-navy underline hover:text-primary"
                                        >
                                          Contact Support
                                        </Link>
                                      ) : null}
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() => handleFeedback(item.id, 'yes')}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border bg-background font-label text-label-md text-on-surface hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
                                      >
                                        <span
                                          className="material-symbols-outlined text-[16px]"
                                          aria-hidden="true"
                                        >
                                          thumb_up
                                        </span>
                                        <span>Yes</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleFeedback(item.id, 'no')}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border bg-background font-label text-label-md text-on-surface hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
                                      >
                                        <span
                                          className="material-symbols-outlined text-[16px]"
                                          aria-hidden="true"
                                        >
                                          thumb_down
                                        </span>
                                        <span>No</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            ) : (
              <div
                role="status"
                className="bg-surface border border-border rounded-md p-8 text-center flex flex-col items-center gap-3"
              >
                <span
                  className="material-symbols-outlined text-[28px] text-text-secondary"
                  aria-hidden="true"
                >
                  search_off
                </span>
                <h2 className="font-headline text-title-md text-primary-navy">
                  No matching questions found
                </h2>
                <p className="font-body text-body-md text-text-secondary">
                  Try another search term or select &ldquo;All Topics&rdquo; from the category list.
                </p>
                {hasActiveFilter ? (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-1 h-9 px-4 inline-flex items-center justify-center rounded border border-border bg-background text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
                  >
                    Reset search &amp; filters
                  </button>
                ) : null}
              </div>
            )}

            {/* Contact Support CTA */}
            <section
              aria-labelledby="support-cta-heading"
              className="bg-primary-navy text-on-primary-navy rounded-md p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex flex-col gap-1">
                <h2
                  id="support-cta-heading"
                  className="font-headline text-headline-sm text-on-primary-navy"
                >
                  Still have a question?
                </h2>
                <p className="font-body text-body-md text-on-primary-navy/80">
                  Reach out to our support team for help with your workspace, study plans, or
                  account.
                </p>
              </div>
              <Link
                to={PUBLIC_ROUTES.CONTACT}
                className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-surface hover:text-primary-navy transition-colors duration-state-change whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-surface"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  mail
                </span>
                <span>Contact Support</span>
              </Link>
            </section>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
