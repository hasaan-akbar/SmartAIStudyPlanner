const STEPPER_ITEMS = [
  { key: 'profile', number: 1, shortLabel: 'Profile' },
  { key: 'subjects', number: 2, shortLabel: 'Subjects' },
  { key: 'goals', number: 3, shortLabel: 'Deadlines' },
  { key: 'availability', number: 4, shortLabel: 'Availability' },
];

export default function OnboardingStepper({ currentStepKey, completedSteps = [] }) {
  const completedSet = new Set(completedSteps);

  return (
    <nav aria-label="Setup steps" className="bg-surface border border-border rounded-md px-4 py-3">
      <ol className="grid grid-cols-4 gap-2">
        {STEPPER_ITEMS.map((step) => {
          const isCurrent = step.key === currentStepKey;
          const isCompleted = !isCurrent && completedSet.has(step.key);

          const circleClass = isCurrent
            ? 'bg-primary text-on-primary'
            : isCompleted
              ? 'bg-soft-green text-on-soft-green'
              : 'bg-surface-subtle text-text-secondary';

          const labelClass = isCurrent
            ? 'text-primary-navy'
            : isCompleted
              ? 'text-on-surface'
              : 'text-text-secondary';

          return (
            <li
              key={step.key}
              aria-current={isCurrent ? 'step' : undefined}
              className="flex items-center gap-2 min-w-0"
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center font-label text-label-md shrink-0 tabular-nums ${circleClass}`}
              >
                {isCompleted ? (
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                    check
                  </span>
                ) : (
                  step.number
                )}
              </span>
              <span className={`font-label text-label-md truncate ${labelClass}`}>
                {step.shortLabel}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
