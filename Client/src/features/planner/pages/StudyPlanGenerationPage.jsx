import { useLocation, useParams } from 'react-router-dom';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import {
  GenerationErrorCard,
  GenerationIdleCard,
  GenerationLoadingCard,
  GenerationResultCard,
  PreservedInputsStrip,
} from '../components/GenerationStatusStates';
import { usePlanGeneration } from '../hooks/usePlanGeneration';

const LIFECYCLE_PILLS = [
  { key: 'loading', label: 'Generating' },
  { key: 'error', label: 'Error' },
  { key: 'result', label: 'Result' },
];

/**
 * Screen 28 — AI Study Plan Generation States (/planner/generate, /planner/generate/:jobId)
 * Handles real backend generation initiation, pending/processing status & progress tracking,
 * timeout/error/cancellation recovery, duplicate request prevention, and draft review/acceptance.
 */
export default function StudyPlanGenerationPage() {
  const location = useLocation();
  const { jobId: routeJobId } = useParams();

  const initialConfig = location.state?.plannerConfig || null;
  const autoStart = Boolean(location.state?.autoStart);

  const {
    config,
    lifecycleState,
    jobId,
    requestId,
    backendStage,
    stageMessage,
    progressPercent,
    draft,
    error,
    isAccepting,
    isDiscarding,
    isAccepted,
    actionError,
    startGeneration,
    cancelGeneration,
    retryGeneration,
    acceptDraft,
    discardDraft,
  } = usePlanGeneration({ initialConfig, autoStart, routeJobId });

  const activePillKey =
    lifecycleState === 'pending' || lifecycleState === 'processing'
      ? 'loading'
      : lifecycleState === 'failed' || lifecycleState === 'canceled'
        ? 'error'
        : lifecycleState === 'succeeded'
          ? 'result'
          : null;

  return (
    <WorkspaceLayout
      pageTitle="Study Planner"
      pageSubtitle="AI Plan Generation"
      hideHeaderSearch
      mainClassName="max-w-4xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading & Live Lifecycle Indicator */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-border">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-primary-navy">
            AI Study Plan Generation
          </h1>
          <p className="font-body text-body-md text-text-secondary">
            Prepare, verify, and review suggested study sessions before saving to your timetable.
          </p>
        </div>

        {/* Real Lifecycle Status Pill Bar (Reflects actual backend state; never fakes results) */}
        <div
          className="inline-flex items-center p-1 rounded bg-surface-subtle border border-border self-start sm:self-end shrink-0"
          role="status"
          aria-label="Current generation state"
        >
          {LIFECYCLE_PILLS.map((pill) => {
            const isActive = activePillKey === pill.key;
            return (
              <span
                key={pill.key}
                aria-current={isActive ? 'step' : undefined}
                className={`px-3 py-1.5 rounded font-label text-label-md transition-colors duration-state-change ${
                  isActive
                    ? pill.key === 'error'
                      ? 'bg-error text-on-error'
                      : 'bg-primary text-on-primary'
                    : 'text-text-secondary'
                }`}
              >
                {pill.label}
              </span>
            );
          })}
        </div>
      </section>

      {/* Preserved User Inputs Strip */}
      <PreservedInputsStrip
        config={config}
        jobId={jobId}
        requestId={requestId}
        planId={draft?.id}
      />

      {/* Active Real State Panel */}
      {lifecycleState === 'pending' || lifecycleState === 'processing' ? (
        <GenerationLoadingCard
          lifecycleState={lifecycleState}
          backendStage={backendStage}
          stageMessage={stageMessage}
          progressPercent={progressPercent}
          onCancel={cancelGeneration}
        />
      ) : lifecycleState === 'failed' || lifecycleState === 'canceled' ? (
        <GenerationErrorCard
          error={error}
          hasConfig={Boolean(config)}
          onRetry={retryGeneration}
        />
      ) : lifecycleState === 'succeeded' && draft ? (
        <GenerationResultCard
          draft={draft}
          isAccepting={isAccepting}
          isDiscarding={isDiscarding}
          isAccepted={isAccepted}
          actionError={actionError}
          onAccept={acceptDraft}
          onDiscard={discardDraft}
        />
      ) : (
        <GenerationIdleCard
          hasConfig={Boolean(config)}
          onStart={() => startGeneration({ forceNewKey: true })}
        />
      )}
    </WorkspaceLayout>
  );
}
