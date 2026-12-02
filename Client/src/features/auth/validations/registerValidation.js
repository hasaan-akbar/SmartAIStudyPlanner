import { validateLoginEmail } from './loginValidation.js';

const STRENGTH_COLORS = ['bg-error', 'bg-warning', 'bg-primary', 'bg-success'];

const STRENGTH_LABELS = [
  'Use 8+ characters with a mix of letters, numbers, or symbols',
  'Weak — add numbers or uppercase letters',
  'Fair — add a symbol or extra length',
  'Good password strength',
  'Strong password',
];

const COMPACT_STRENGTH_LABELS = [
  'Strength: Not entered',
  'Strength: Weak',
  'Strength: Fair',
  'Strength: Good',
  'Strength: Strong',
];

export function getPasswordRequirements(password) {
  const value = String(password ?? '');
  return {
    minLength: value.length >= 8,
    mixedCase: /[A-Z]/.test(value) && /[a-z]/.test(value),
    hasNumber: /\d/.test(value),
    hasSymbol: /[^A-Za-z0-9]/.test(value),
  };
}

export function evaluatePasswordStrength(password) {
  const value = String(password ?? '');
  const requirements = getPasswordRequirements(value);
  if (value.length === 0) {
    return {
      score: 0,
      colorClass: 'bg-surface-subtle',
      label: STRENGTH_LABELS[0],
      compactLabel: COMPACT_STRENGTH_LABELS[0],
      requirements,
      meetsAll: false,
    };
  }

  const score =
    (requirements.minLength ? 1 : 0) +
    (requirements.mixedCase ? 1 : 0) +
    (requirements.hasNumber ? 1 : 0) +
    (requirements.hasSymbol ? 1 : 0);

  const activeIndex = Math.max(0, score - 1);
  return {
    score,
    colorClass: STRENGTH_COLORS[activeIndex],
    label: STRENGTH_LABELS[Math.max(1, score)],
    compactLabel: COMPACT_STRENGTH_LABELS[Math.max(1, score)],
    requirements,
    meetsAll: score === 4,
  };
}

export function validateResetPasswordForm({ password, confirmPassword }) {
  const errors = {};
  const strength = evaluatePasswordStrength(password);

  if (!strength.meetsAll) {
    errors.password = 'Please meet all password requirements above.';
  }

  const confirmError = validateConfirmPassword(password, confirmPassword);
  if (confirmError) {
    errors.confirmPassword = confirmError;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateFullName(fullName) {
  const trimmed = String(fullName ?? '').trim();
  if (!trimmed) {
    return 'Please enter your full name.';
  }
  if (trimmed.length < 2) {
    return 'Full name must be at least 2 characters long.';
  }
  return '';
}

export function validateRegisterEmail(email) {
  const baseError = validateLoginEmail(email);
  if (!baseError) return '';
  return 'Please enter a valid university or personal email address.';
}

export function validateRegisterPassword(password) {
  const value = String(password ?? '');
  if (value.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  return '';
}

export function validateConfirmPassword(password, confirmPassword) {
  const confirm = String(confirmPassword ?? '');
  if (!confirm || confirm !== String(password ?? '')) {
    return 'Passwords do not match.';
  }
  return '';
}

export function validateTermsConsent(acceptedTerms) {
  if (!acceptedTerms) {
    return 'Please accept the Terms of Service and Privacy Policy to continue.';
  }
  return '';
}

export function validateRegisterForm({
  fullName,
  email,
  password,
  confirmPassword,
  acceptedTerms,
}) {
  const errors = {};

  const fullNameError = validateFullName(fullName);
  const emailError = validateRegisterEmail(email);
  const passwordError = validateRegisterPassword(password);
  const confirmError = validateConfirmPassword(password, confirmPassword);
  const consentError = validateTermsConsent(acceptedTerms);

  if (fullNameError) errors.fullName = fullNameError;
  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;
  if (confirmError) errors.confirmPassword = confirmError;
  if (consentError) errors.acceptedTerms = consentError;

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
