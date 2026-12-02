import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

function getPillToneClass(tone) {
  if (tone === 'teal') return 'bg-soft-teal text-primary-navy';
  if (tone === 'error') return 'bg-soft-red text-on-soft-red';
  if (tone === 'amber') return 'bg-soft-amber text-on-soft-amber';
  if (tone === 'success') return 'bg-soft-green text-on-soft-green';
  return 'bg-surface-subtle text-on-surface-subtle';
}

function getPlainToneClass(tone, isSelected) {
  if (tone === 'primary') return 'text-primary';
  if (tone === 'success') return 'text-success';
  if (tone === 'error') return 'text-error';
  return isSelected ? 'text-primary-navy' : 'text-text-secondary';
}

/**
 * Renders grouped student search results matching Stitch Global Search styling,
 * including keyboard selection highlight and keyboard shortcut footer.
 */
export default function SearchResultList({
  visibleGroups,
  visibleCount,
  selectedIndex,
  onSelectIndex,
}) {
  const rowRefs = useRef(new Map());

  useEffect(() => {
    if (selectedIndex < 0) return;
    const node = rowRefs.current.get(selectedIndex);
    if (node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  return (
    <section
      id="search-results-container"
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
      aria-label="Search results"
    >
      {visibleGroups.map((group, groupIdx) => {
        const isLastGroup = groupIdx === visibleGroups.length - 1;
        return (
          <div
            key={group.key}
            className={`result-group ${isLastGroup ? '' : 'border-b border-border'}`}
            data-group={group.key}
          >
            <div className="px-4 py-2.5 bg-surface-subtle/60 border-b border-border flex items-center justify-between">
              <span className="font-label text-label-md text-text-secondary">{group.label}</span>
              <span className="group-count font-label text-label-sm text-text-secondary tabular-nums">
                {group.items.length}
              </span>
            </div>

            <div className="divide-y divide-border" role="listbox" aria-label={group.label}>
              {group.items.map((item, itemIdx) => {
                const flatIndex = group.startIndex + itemIdx;
                const isSelected = flatIndex === selectedIndex;

                return (
                  <Link
                    key={`${item.group}-${item.id}`}
                    ref={(el) => {
                      if (el) {
                        rowRefs.current.set(flatIndex, el);
                      } else {
                        rowRefs.current.delete(flatIndex);
                      }
                    }}
                    to={item.route}
                    role="option"
                    aria-selected={isSelected}
                    data-selected={isSelected ? 'true' : undefined}
                    onMouseEnter={() => onSelectIndex(flatIndex)}
                    onFocus={() => onSelectIndex(flatIndex)}
                    className={`search-result-row px-4 py-3 flex items-center justify-between gap-3 transition-colors duration-state-change focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary ${
                      isSelected
                        ? 'bg-soft-teal/35 hover:bg-soft-teal/40 focus:bg-soft-teal/40'
                        : 'hover:bg-surface-subtle focus:bg-surface-subtle'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {item.dotClass ? (
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${item.dotClass} shrink-0`}
                          aria-hidden="true"
                        />
                      ) : (
                        <span
                          className={`material-symbols-outlined text-[18px] ${item.iconClass} shrink-0`}
                          aria-hidden="true"
                        >
                          {item.icon}
                        </span>
                      )}

                      <div className="min-w-0 flex flex-col">
                        <span className="font-body text-body-md font-medium text-primary-navy truncate">
                          {item.title}
                        </span>
                        <span className="font-body text-body-sm text-text-secondary truncate">
                          {item.subtitle}
                        </span>
                      </div>
                    </div>

                    {item.badgeVariant === 'pill' ? (
                      <span
                        className={`px-2 py-0.5 rounded-full font-label text-label-sm tabular-nums shrink-0 ${getPillToneClass(
                          item.badgeTone
                        )}`}
                      >
                        {item.badgeLabel}
                      </span>
                    ) : (
                      <span
                        className={`font-label text-label-sm shrink-0 ${getPlainToneClass(
                          item.badgeTone,
                          isSelected
                        )}`}
                      >
                        {item.badgeLabel}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Keyboard Navigation Footer */}
      <div className="px-4 py-2.5 bg-surface-subtle/60 border-t border-border flex flex-wrap items-center justify-between gap-2 font-label text-label-sm text-text-secondary">
        <span>
          Use <strong className="text-primary-navy">↑ ↓</strong> to navigate ·{' '}
          <strong className="text-primary-navy">↵</strong> to open ·{' '}
          <strong className="text-primary-navy">Esc</strong> to clear
        </span>
        <span id="total-results-count" className="tabular-nums">
          {visibleCount} {visibleCount === 1 ? 'matching result' : 'matching results'}
        </span>
      </div>
    </section>
  );
}
