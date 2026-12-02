import { useMemo } from 'react';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import CalendarDayAgenda from '../components/CalendarDayAgenda';
import CalendarEventInspector from '../components/CalendarEventInspector';
import {
  CalendarEmptyBanner,
  CalendarErrorState,
  CalendarLoadingSkeleton,
} from '../components/CalendarStates';
import CalendarWeekGrid from '../components/CalendarWeekGrid';
import { useCalendarData } from '../hooks/useCalendarData';
import {
  CALENDAR_EVENT_FILTERS,
  formatFullDayLabel,
  formatWeekRangeLabel,
} from '../services/calendarProjection';

/**
 * Screen 24 — Calendar / Timetable (/calendar)
 * Projects canonical study sessions, exams, and task deadlines onto a Monday-first
 * Week / Day timetable with conflict detection (SRS BR-04), event inspector, and quick actions.
 */
export default function CalendarTimetablePage() {
  const {
    anchorDate,
    weekDays,
    selectedDayKey,
    viewMode,
    kindFilter,
    subjectFilter,
    subjects,
    visibleEvents,
    weekConflicts,
    selectedEvent,
    isLoading,
    loadError,
    isMutating,
    actionFeedback,
    setViewMode,
    setKindFilter,
    setSubjectFilter,
    setSelectedEventId,
    clearActionFeedback,
    shiftPeriod,
    jumpToday,
    selectDay,
    reloadCalendar,
    completeEvent,
    rescheduleSession,
  } = useCalendarData();

  const headingLabel = useMemo(() => {
    if (viewMode === 'day') return formatFullDayLabel(anchorDate);
    return formatWeekRangeLabel(weekDays);
  }, [viewMode, anchorDate, weekDays]);

  const todayBadgeLabel = useMemo(() => {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(new Date());
  }, []);

  const hasActiveFilters = kindFilter !== 'all' || subjectFilter !== 'all';

  const handleResetFilters = () => {
    setKindFilter('all');
    setSubjectFilter('all');
  };

  const handleSelectEvent = (event) => {
    if (!event) return;
    setSelectedEventId(event.id);
    clearActionFeedback();
  };

  const handleInspectConflict = (conflict) => {
    if (!conflict?.firstEvent) return;
    if (conflict.firstEvent.startDate) {
      selectDay(conflict.firstEvent.startDate);
    }
    setSelectedEventId(conflict.firstEvent.id);
    clearActionFeedback();
  };

  return (
    <WorkspaceLayout
      pageTitle="Calendar & Timetable"
      pageSubtitle="Study Sessions, Exams & Deadlines"
      mainClassName="max-w-[1280px] px-4 sm:px-6 lg:px-8 py-6 gap-5"
    >
      {/* Calendar Toolbar */}
      <section
        aria-label="Calendar controls"
        className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between"
      >
        <div className="flex flex-wrap items-center gap-3">
          {/* Period Navigation Controls */}
          <div className="inline-flex items-center rounded border border-border bg-surface overflow-hidden">
            <button
              type="button"
              onClick={() => shiftPeriod(-1)}
              aria-label={viewMode === 'week' ? 'Previous week' : 'Previous day'}
              className="inline-flex items-center justify-center w-9 h-9 text-text-secondary hover:bg-surface-subtle hover:text-primary-navy transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                chevron_left
              </span>
            </button>
            <button
              type="button"
              onClick={jumpToday}
              className="h-9 px-3 border-x border-border font-label text-label-md text-primary-navy hover:bg-surface-subtle transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shiftPeriod(1)}
              aria-label={viewMode === 'week' ? 'Next week' : 'Next day'}
              className="inline-flex items-center justify-center w-9 h-9 text-text-secondary hover:bg-surface-subtle hover:text-primary-navy transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                chevron_right
              </span>
            </button>
          </div>

          {/* Current Period Heading + Today Pill */}
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-headline text-title-lg text-primary-navy tabular-nums">
              {headingLabel}
            </h1>
            <span className="px-2.5 py-0.5 rounded bg-soft-teal text-primary-navy font-label text-label-md">
              Today: {todayBadgeLabel}
            </span>
          </div>
        </div>

        {/* Right Controls: Conflict Pill, Filters, Week/Day Switcher */}
        <div className="flex flex-wrap items-center gap-2.5">
          {weekConflicts.length > 0 && (
            <button
              type="button"
              onClick={() => handleInspectConflict(weekConflicts[0])}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded bg-soft-red border border-error/30 text-on-soft-red font-label text-label-md hover:opacity-90 transition-opacity cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-error" aria-hidden="true">
                warning
              </span>
              <span className="tabular-nums">
                {weekConflicts.length}{' '}
                {weekConflicts.length === 1 ? 'conflict' : 'conflicts'}
              </span>
            </button>
          )}

          {/* Event Type Filter */}
          <label className="inline-flex items-center">
            <span className="sr-only">Filter by event type</span>
            <select
              aria-label="Filter by event type"
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value)}
              className="h-9 pl-3 pr-8 rounded border border-border bg-surface font-label text-label-md text-primary-navy focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary cursor-pointer"
            >
              {CALENDAR_EVENT_FILTERS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          {/* Subject Filter */}
          {subjects.length > 0 && (
            <label className="inline-flex items-center">
              <span className="sr-only">Filter by subject</span>
              <select
                aria-label="Filter by subject"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="h-9 pl-3 pr-8 rounded border border-border bg-surface font-label text-label-md text-primary-navy max-w-[190px] truncate focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary cursor-pointer"
              >
                <option value="all">All subjects</option>
                {subjects.map((subj) => (
                  <option key={subj.id} value={subj.id}>
                    {subj.code ? `${subj.code} · ${subj.name}` : subj.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Desktop Week / Day Switcher */}
          <div
            role="group"
            aria-label="Calendar view mode"
            className="hidden lg:inline-flex items-center rounded border border-border bg-surface p-0.5"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'week'}
              onClick={() => setViewMode('week')}
              className={`h-8 px-3 rounded font-label text-label-md transition-colors cursor-pointer ${
                viewMode === 'week'
                  ? 'bg-primary text-on-primary'
                  : 'text-text-secondary hover:text-primary-navy'
              }`}
            >
              Week
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'day'}
              onClick={() => setViewMode('day')}
              className={`h-8 px-3 rounded font-label text-label-md transition-colors cursor-pointer ${
                viewMode === 'day'
                  ? 'bg-primary text-on-primary'
                  : 'text-text-secondary hover:text-primary-navy'
              }`}
            >
              Day
            </button>
          </div>
        </div>
      </section>

      {/* Dynamic Subject & Event Type Legend */}
      <section
        aria-label="Timetable legend"
        className="bg-surface rounded-md border border-border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {subjects.map((subj) => {
            const isActive = String(subjectFilter) === String(subj.id);
            return (
              <button
                key={`legend-${subj.id}`}
                type="button"
                onClick={() => setSubjectFilter(isActive ? 'all' : subj.id)}
                aria-pressed={isActive}
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-label text-label-md transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-soft-teal text-primary-navy ring-1 ring-primary'
                    : 'text-text-secondary hover:text-primary-navy hover:bg-surface-subtle'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: subj.colorHex || '#0D9488' }}
                  aria-hidden="true"
                />
                <span>{subj.code || subj.name}</span>
              </button>
            );
          })}

          <div className="inline-flex items-center gap-1.5 font-label text-label-md text-text-secondary">
            <span
              className="inline-flex items-center justify-center w-4 h-4 rounded bg-primary-navy text-on-primary-navy"
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-[11px]">school</span>
            </span>
            <span>Examination</span>
          </div>

          <div className="inline-flex items-center gap-1.5 font-label text-label-md text-text-secondary">
            <span
              className="material-symbols-outlined text-[15px] text-primary"
              aria-hidden="true"
            >
              flag
            </span>
            <span>Task Deadline</span>
          </div>

          <div className="inline-flex items-center gap-1.5 font-label text-label-md text-text-secondary">
            <span className="w-2.5 h-2.5 rounded-sm bg-soft-red border border-error shrink-0" />
            <span>Conflict</span>
          </div>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="font-label text-label-md text-primary hover:underline cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </section>

      {/* Main Content Area: Loading / Error / 12-Column Timetable + Inspector */}
      {isLoading ? (
        <CalendarLoadingSkeleton />
      ) : loadError ? (
        <CalendarErrorState error={loadError} onRetry={reloadCalendar} />
      ) : (
        <>
          {visibleEvents.length === 0 && (
            <CalendarEmptyBanner
              hasActiveFilters={hasActiveFilters}
              onResetFilters={handleResetFilters}
            />
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left 8-Column Timetable View */}
            <div className="lg:col-span-8 flex flex-col gap-4 min-w-0">
              {viewMode === 'week' ? (
                <>
                  <div className="hidden lg:block">
                    <CalendarWeekGrid
                      weekDays={weekDays}
                      events={visibleEvents}
                      selectedEvent={selectedEvent}
                      onSelectEvent={handleSelectEvent}
                      onSelectDay={(date) => {
                        selectDay(date);
                        setViewMode('day');
                      }}
                    />
                  </div>
                  <div className="lg:hidden">
                    <CalendarDayAgenda
                      weekDays={weekDays}
                      selectedDayKey={selectedDayKey}
                      events={visibleEvents}
                      selectedEvent={selectedEvent}
                      onSelectDay={selectDay}
                      onSelectEvent={handleSelectEvent}
                    />
                  </div>
                </>
              ) : (
                <CalendarDayAgenda
                  weekDays={weekDays}
                  selectedDayKey={selectedDayKey}
                  events={visibleEvents}
                  selectedEvent={selectedEvent}
                  onSelectDay={selectDay}
                  onSelectEvent={handleSelectEvent}
                />
              )}
            </div>

            {/* Right 4-Column Event Details Inspector & Conflict Summary */}
            <CalendarEventInspector
              selectedEvent={selectedEvent}
              weekConflicts={weekConflicts}
              isMutating={isMutating}
              actionFeedback={actionFeedback}
              onClearFeedback={clearActionFeedback}
              onCompleteEvent={completeEvent}
              onRescheduleSession={rescheduleSession}
              onInspectConflict={handleInspectConflict}
            />
          </div>
        </>
      )}
    </WorkspaceLayout>
  );
}
