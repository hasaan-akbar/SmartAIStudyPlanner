import { evaluatePasswordStrength } from '../validations/registerValidation';

const BAR_INDEXES = [0, 1, 2, 3];

export default function PasswordStrengthMeter({
  password,
  id = 'str-label',
  labelVariant = 'descriptive',
}) {
  const { score, colorClass, label, compactLabel } = evaluatePasswordStrength(password);
  const hasValue = Boolean(password && password.length > 0);
  const displayLabel = labelVariant === 'compact' ? compactLabel : label;

  return (
    <div className="flex flex-col gap-1 pt-0.5">
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {BAR_INDEXES.map((idx) => (
          <div
            key={idx}
            className={`h-1 rounded-full transition-colors duration-state-change ${
              hasValue && idx < score ? colorClass : 'bg-surface-subtle'
            }`}
          />
        ))}
      </div>
      <span id={id} aria-live="polite" className="font-body text-body-sm text-text-secondary">
        {displayLabel}
      </span>
    </div>
  );
}
