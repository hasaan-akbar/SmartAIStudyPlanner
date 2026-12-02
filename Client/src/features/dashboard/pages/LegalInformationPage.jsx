import { useCallback, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LEGAL_DOCUMENTS,
  LEGAL_DOCUMENT_ORDER,
  LEGAL_DOC_KEYS,
  filterLegalSections,
  resolveLegalDocumentFromLocation,
} from '../../../app/constants/legal';
import { PUBLIC_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import PublicLayout from '../../../components/layout/PublicLayout';
import { useAuth } from '../../auth/hooks/useAuth';

/**
 * Screen 54 — Legal Information Page (`/legal`, `/legal#privacy`, `/legal#terms`).
 * Displays centrally managed Privacy Policy and Terms of Service structures with
 * accessible document tabs, sticky table of contents, and in-document search.
 * Explicitly discloses pending legal review rather than presenting fabricated wording as official.
 */
export default function LegalInformationPage({ defaultDoc = LEGAL_DOC_KEYS.PRIVACY }) {
  const { hash, search } = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const activeDocKey = useMemo(
    () => resolveLegalDocumentFromLocation({ hash, search, defaultDoc }),
    [hash, search, defaultDoc]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const tabRefs = useRef(new Map());

  const activeDocument = LEGAL_DOCUMENTS[activeDocKey] || LEGAL_DOCUMENTS[LEGAL_DOC_KEYS.PRIVACY];

  const visibleSections = useMemo(
    () => filterLegalSections(activeDocument.sections, searchQuery),
    [activeDocument.sections, searchQuery]
  );

  const selectDocument = useCallback(
    (docKey) => {
      const targetHash = docKey === LEGAL_DOC_KEYS.TERMS ? '#terms' : '#privacy';
      navigate(`${PUBLIC_ROUTES.LEGAL}${targetHash}`, { replace: true });
    },
    [navigate]
  );

  const handleTabKeyDown = useCallback(
    (event, currentKey) => {
      const currentIdx = LEGAL_DOCUMENT_ORDER.indexOf(currentKey);
      if (currentIdx === -1) return;

      let nextIdx = null;
      if (event.key === 'ArrowRight') {
        nextIdx = (currentIdx + 1) % LEGAL_DOCUMENT_ORDER.length;
      } else if (event.key === 'ArrowLeft') {
        nextIdx = (currentIdx - 1 + LEGAL_DOCUMENT_ORDER.length) % LEGAL_DOCUMENT_ORDER.length;
      } else if (event.key === 'Home') {
        nextIdx = 0;
      } else if (event.key === 'End') {
        nextIdx = LEGAL_DOCUMENT_ORDER.length - 1;
      }

      if (nextIdx !== null) {
        event.preventDefault();
        const nextKey = LEGAL_DOCUMENT_ORDER[nextIdx];
        selectDocument(nextKey);
        const targetTab = tabRefs.current.get(nextKey);
        if (targetTab && typeof targetTab.focus === 'function') {
          targetTab.focus();
        }
      }
    },
    [selectDocument]
  );

  return (
    <PublicLayout>
      {/* Legal Document Header */}
      <section className="bg-surface border-b border-border">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 flex flex-col gap-6">
          {/* Document Switcher Tabs & Optional Workspace Return */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Legal documents"
              className="inline-flex self-start p-1 rounded-md bg-background border border-border gap-1"
            >
              {LEGAL_DOCUMENT_ORDER.map((docKey) => {
                const doc = LEGAL_DOCUMENTS[docKey];
                const isSelected = activeDocKey === docKey;
                return (
                  <button
                    key={docKey}
                    ref={(node) => {
                      if (node) {
                        tabRefs.current.set(docKey, node);
                      } else {
                        tabRefs.current.delete(docKey);
                      }
                    }}
                    id={`tab-${docKey}`}
                    role="tab"
                    type="button"
                    tabIndex={isSelected ? 0 : -1}
                    aria-selected={isSelected}
                    aria-controls={`panel-${docKey}`}
                    onClick={() => selectDocument(docKey)}
                    onKeyDown={(event) => handleTabKeyDown(event, docKey)}
                    className={
                      isSelected
                        ? 'px-4 py-1.5 rounded bg-primary-navy text-on-primary-navy font-label text-label-lg transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer'
                        : 'px-4 py-1.5 rounded text-text-secondary hover:text-on-surface font-label text-label-lg transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer'
                    }
                  >
                    {doc.tabLabel}
                  </button>
                );
              })}
            </div>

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

          {/* Document Title, Approval Status Badge & In-Document Search */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-2.5 py-0.5 rounded-full bg-soft-amber text-on-soft-amber font-label text-label-md">
                  {activeDocument.approvalBadge}
                </span>
              </div>
              <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-primary-navy">
                {activeDocument.title}
              </h1>
              <p className="font-body text-body-md text-text-secondary tabular-nums">
                Status: {activeDocument.lastUpdatedLabel}
              </p>
            </div>

            {/* In-Document Search */}
            <div className="w-full md:w-72 shrink-0">
              <label htmlFor="doc-search" className="sr-only">
                Search within this legal document
              </label>
              <div className="relative">
                <span
                  className="material-symbols-outlined text-[18px] text-text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  id="doc-search"
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search within document..."
                  className="w-full pl-9 pr-9 py-2 rounded border border-border bg-background font-body text-body-md text-on-surface placeholder:text-text-muted focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear document search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-6 h-6 rounded text-text-secondary hover:text-primary-navy hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      close
                    </span>
                  </button>
                ) : null}
              </div>
              <p className="sr-only" role="status" aria-live="polite">
                {visibleSections.length} {visibleSections.length === 1 ? 'section' : 'sections'}{' '}
                shown in {activeDocument.title}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Document Body + Sticky Table of Contents */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Sticky Table of Contents */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 flex flex-col gap-4">
            <div className="bg-surface border border-border rounded-md p-5 flex flex-col gap-3">
              <h2 className="font-label text-label-md text-text-secondary uppercase tracking-wider">
                Table of Contents
              </h2>

              <nav
                aria-label={`${activeDocument.title} sections`}
                className="flex flex-col gap-1.5"
              >
                {activeDocument.sections.map((section) => (
                  <div key={section.id} className="flex flex-col gap-1">
                    <a
                      href={`#${section.id}`}
                      onClick={() => {
                        if (searchQuery) setSearchQuery('');
                      }}
                      className="font-body text-body-sm text-on-surface hover:text-primary py-1 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
                    >
                      {section.tocLabel}
                    </a>

                    {Array.isArray(section.subsections) && section.subsections.length > 0 ? (
                      <div className="flex flex-col gap-1">
                        {section.subsections.map((sub) => (
                          <a
                            key={sub.id}
                            href={`#${sub.id}`}
                            onClick={() => {
                              if (searchQuery) setSearchQuery('');
                            }}
                            className="font-body text-body-sm text-text-secondary hover:text-primary py-0.5 pl-4 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
                          >
                            {sub.tocLabel}
                          </a>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </nav>
            </div>

            {/* Support Inquiry Shortcut */}
            <div className="bg-surface border border-border rounded-md p-5 flex flex-col gap-2">
              <h3 className="font-headline text-title-sm text-primary-navy">
                Need legal or privacy assistance?
              </h3>
              <p className="font-body text-body-sm text-text-secondary text-pretty">
                Contact our support team for questions about data handling, exports, or account
                deletion.
              </p>
              <Link
                to={PUBLIC_ROUTES.CONTACT}
                className="mt-1 inline-flex items-center gap-1.5 font-label text-label-md text-primary hover:underline w-fit"
              >
                <span>Contact Support</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>
          </aside>

          {/* Main Readable Legal Document Column */}
          <div className="lg:col-span-8 min-w-0">
            <article
              id={`panel-${activeDocument.key}`}
              role="tabpanel"
              aria-labelledby={`tab-${activeDocument.key}`}
              className="bg-surface border border-border rounded-md p-6 sm:p-10 flex flex-col gap-8"
            >
              {/* Honest Missing Legal Approval Disclosure */}
              {!activeDocument.isApproved ? (
                <div
                  role="note"
                  className="p-4 rounded bg-soft-amber/40 border border-warning/35 flex items-start gap-3"
                >
                  <span
                    className="material-symbols-outlined text-[20px] text-warning shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    gavel
                  </span>
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-primary-navy">
                      Final legal copy pending review
                    </span>
                    <p className="font-body text-body-sm text-text-secondary text-pretty">
                      {activeDocument.pendingNotice}
                    </p>
                  </div>
                </div>
              ) : null}

              {visibleSections.length > 0 ? (
                visibleSections.map((section, index) => (
                  <section
                    key={section.id}
                    id={section.id}
                    className={`flex flex-col gap-3 max-w-prose scroll-mt-24 ${
                      index > 0 ? 'pt-6 border-t border-border' : ''
                    }`}
                  >
                    <h2 className="font-headline text-headline-md text-primary-navy">
                      {section.heading}
                    </h2>
                    <p className="font-body text-body-md text-text-secondary leading-relaxed text-pretty">
                      {section.requiredContentSummary}
                    </p>

                    {Array.isArray(section.subsections) && section.subsections.length > 0 ? (
                      <div className="flex flex-col gap-4 pt-1">
                        {section.subsections.map((sub) => (
                          <div
                            key={sub.id}
                            id={sub.id}
                            className="pl-4 border-l-2 border-border flex flex-col gap-2 scroll-mt-24"
                          >
                            <h3 className="font-headline text-title-md text-primary-navy">
                              {sub.heading}
                            </h3>
                            <p className="font-body text-body-md text-text-secondary leading-relaxed text-pretty">
                              {sub.requiredContentSummary}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </section>
                ))
              ) : (
                <div
                  role="status"
                  className="py-8 text-center flex flex-col items-center gap-3"
                >
                  <span
                    className="material-symbols-outlined text-[24px] text-text-secondary"
                    aria-hidden="true"
                  >
                    search_off
                  </span>
                  <p className="font-body text-body-md text-text-secondary">
                    No sections in this document match your search query.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="h-9 px-4 inline-flex items-center justify-center rounded border border-border bg-background text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
                  >
                    Clear search
                  </button>
                </div>
              )}
            </article>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
