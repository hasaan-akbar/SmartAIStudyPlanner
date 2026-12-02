const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLoginEmail(email) {
  const trimmed = String(email ?? '').trim();
  if (!trimmed) {
    return 'Please enter your email address.';
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return '';
}

export function validateLoginPassword(password) {
  if (!password || String(password).length === 0) {
    return 'Please enter your password.';
  }
  return '';
}

export function validateLoginForm({ email, password }) {
  const errors = {};
  const emailError = validateLoginEmail(email);
  const passwordError = validateLoginPassword(password);

  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function maskEmailAddress(email) {
  const trimmed = String(email ?? '').trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0 || atIndex === trimmed.length - 1) {
    return '';
  }
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  const visiblePrefix = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visiblePrefix}***@${domain}`;
}
