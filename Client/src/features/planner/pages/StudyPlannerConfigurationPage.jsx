import { useNavigate } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import PlannerConfigInputs from '../components/PlannerConfigInputs';
import {
  PlannerGenerateErrorBanner,
  PlannerGeneratedDraftBanner,
  PlannerLoadErrorState,
  PlannerLoadingSkeleton,
} from '../components/PlannerStates';
import PlannerSummaryPanel from '../components/PlannerSummaryPanel';
import { usePlannerConfiguration } from '../hooks/usePlannerConfiguration';
import { plannerGenerationStorage } from '../services/plannerService';
import { createGenerationIdempotencyKey } from '../validations/plannerConfigValidation';

/**
 * Screen 27 — Study Planner Configuration (/planner)
 * Aggregates persisted academic profile, subjects, tasks, exams, weekly availability,
 * and schedule preferences to configure and submit an AI study plan draft request.
 */
export default function StudyPlannerConfigurationPage() {
  const navigate = useNavigate();
  const {
    academicProfile,
    subjects,
    tasks,
    exams,
    availabilitySummary,
    timezone,
    horizonPreset,
    startDate,
    endDate,
    selectedSubjectIds,
    selectedTaskIds,
    selectedExamIds,
    dailyCapacityHours,
    sessionDurationMinutes,
    priorityMode,
    constraintResult,
    isLoading,
    loadError,
    isGenerating,
    generateError,
    generatedDraft,
    setDailyCapacityHours,
    setSessionDurationMinutes,
    setPriorityMode,
    handleSelectHorizonPreset,
    handleStartDateChange,
    handleEndDateChange,
    toggleSubject,
    toggleAllSubjects,
    toggleTask,
    toggleExam,
    generateStudyPlan,
    reloadInputs,
  } = usePlannerConfiguration();

  const handleLaunchGeneration = () => {
    if (!constraintResult.canGenerate) return;
    const selectedSet = new Set(selectedSubjectIds.map(String));
    const subjectLabels = subjects
      .filter((s) => selectedSet.has(String(s.id)))
      .map((s) => s.code || s.name);

    const plannerConfig = {
      horizonPreset,
      startDate,
      endDate,
      selectedSubjectIds,
      selectedTaskIds,
      selectedExamIds,
      subjectLabels,
      dailyCapacityHours,
      sessionDurationMinutes,
      priorityMode,
      timezone,
      idempotencyKey: createGenerationIdempotencyKey(),
    };

    plannerGenerationStorage.save({
      config: plannerConfig,
      idempotencyKey: plannerConfig.idempotencyKey,
      lifecycleState: 'pending',
      draft: null,
    });

    navigate(WORKSPACE_ROUTES.PLANNER_GENERATE, {
      state: { plannerConfig, autoStart: true },
    });
  };

  return (
    <WorkspaceLayout
      pageTitle="Study Planner"
      pageSubtitle="Configure Draft Generation"
      hideHeaderSearch
      mainClassName="max-w-[1200px] px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading */}
      <section className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-primary-navy">
          Configure Your Study Plan
        </h1>
        <p className="font-body text-body-md text-text-secondary max-w-2xl text-pretty">
          Select your planning horizon, subjects, priority tasks, and session preferences before
          generating an editable AI study schedule draft.
        </p>
      </section>

      {/* Verified Generation Feedback / Error / Quota Banners */}
      <PlannerGeneratedDraftBanner draft={generatedDraft} />
      <PlannerGenerateErrorBanner error={generateError} onRetry={generateStudyPlan} />

      {/* Main Content Area */}
      {isLoading ? (
        <PlannerLoadingSkeleton />
      ) : loadError ? (
        <PlannerLoadErrorState error={loadError} onRetry={reloadInputs} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <PlannerConfigInputs
            subjects={subjects}
            tasks={tasks}
            exams={exams}
            availabilitySummary={availabilitySummary}
            horizonPreset={horizonPreset}
            startDate={startDate}
            endDate={endDate}
            selectedSubjectIds={selectedSubjectIds}
            selectedTaskIds={selectedTaskIds}
            selectedExamIds={selectedExamIds}
            dailyCapacityHours={dailyCapacityHours}
            sessionDurationMinutes={sessionDurationMinutes}
            priorityMode={priorityMode}
            isGenerating={isGenerating}
            onSelectHorizonPreset={handleSelectHorizonPreset}
            onStartDateChange={handleStartDateChange}
            onEndDateChange={handleEndDateChange}
            onToggleSubject={toggleSubject}
            onToggleAllSubjects={toggleAllSubjects}
            onToggleTask={toggleTask}
            onToggleExam={toggleExam}
            onDailyCapacityChange={setDailyCapacityHours}
            onSessionDurationChange={setSessionDurationMinutes}
            onPriorityModeChange={setPriorityMode}
          />

          <PlannerSummaryPanel
            academicProfile={academicProfile}
            startDate={startDate}
            endDate={endDate}
            selectedSubjectCount={selectedSubjectIds.length}
            selectedTaskCount={selectedTaskIds.length}
            selectedExamCount={selectedExamIds.length}
            dailyCapacityHours={dailyCapacityHours}
            sessionDurationMinutes={sessionDurationMinutes}
            priorityMode={priorityMode}
            constraintResult={constraintResult}
            isGenerating={isGenerating}
            onGenerate={handleLaunchGeneration}
          />
        </div>
      )}
    </WorkspaceLayout>
  );
}
