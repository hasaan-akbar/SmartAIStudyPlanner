import { isNonEmptyString, isPositiveId, isValidEmail } from '../../validators/common.validation.js';
import { validatePasswordStrength } from '../../utils/passwordUtils.js';
import { AUTH_CONSTANTS } from './auth.constants.js';

/**
 * Request validation schemas for authentication & session security endpoints (FR-AUTH-01..07).
 */
export const registerSchema = {
  body(body = {}) {
    const errors = {};
    if (!isNonEmptyString(body.name, { min: AUTH_CONSTANTS.MIN_NAME_LENGTH, max: AUTH_CONSTANTS.MAX_NAME_LENGTH })) {
      errors.name = 'Full name must be between 2 and 100 characters.';
    }
    if (!isValidEmail(body.email)) {
      errors.email = 'Please provide a valid email address.';
    }
    const passwordCheck = validatePasswordStrength(body.password);
    if (!passwordCheck.valid) {
      errors.password = passwordCheck.errors[0];
    }
    if (body.acceptedTerms !== true) {
      errors.acceptedTerms = 'You must accept the Terms of Service and Privacy Policy.';
    }
    return errors;
  },
};

export const loginSchema = {
  body(body = {}) {
    const errors = {};
    if (!isValidEmail(body.email)) {
      errors.email = 'Please provide a valid email address.';
    }
    if (typeof body.password !== 'string' || body.password.length === 0) {
      errors.password = 'Password is required.';
    }
    return errors;
  },
};

export const emailOnlySchema = {
  body(body = {}) {
    const errors = {};
    if (!isValidEmail(body.email)) {
      errors.email = 'Please provide a valid email address.';
    }
    return errors;
  },
};

export const tokenOnlySchema = {
  body(body = {}) {
    const errors = {};
    if (!isNonEmptyString(body.token, { min: 10, max: 512 })) {
      errors.token = 'A valid token is required.';
    }
    return errors;
  },
};

export const resetPasswordSchema = {
  body(body = {}) {
    const errors = {};
    if (!isNonEmptyString(body.token, { min: 10, max: 512 })) {
      errors.token = 'A valid reset token is required.';
    }
    const passwordCheck = validatePasswordStrength(body.password);
    if (!passwordCheck.valid) {
      errors.password = passwordCheck.errors[0];
    }
    return errors;
  },
};

export const changePasswordSchema = {
  body(body = {}) {
    const errors = {};
    const currentPassword = body.current_password ?? body.currentPassword;
    const newPassword = body.new_password ?? body.newPassword;

    if (typeof currentPassword !== 'string' || currentPassword.length === 0) {
      errors.current_password = 'Current password is required.';
    }
    const passwordCheck = validatePasswordStrength(newPassword);
    if (!passwordCheck.valid) {
      errors.new_password = passwordCheck.errors[0];
    } else if (newPassword.length < AUTH_CONSTANTS.MIN_CHANGE_PASSWORD_LENGTH) {
      errors.new_password = `New password must be at least ${AUTH_CONSTANTS.MIN_CHANGE_PASSWORD_LENGTH} characters long.`;
    } else if (newPassword === currentPassword) {
      errors.new_password = 'New password must differ from your current password.';
    }
    return errors;
  },
};

export const sessionIdParamSchema = {
  params(params = {}) {
    const errors = {};
    if (!isPositiveId(params.id)) {
      errors.id = 'Session identifier must be a valid positive numeric ID.';
    }
    return errors;
  },
};

export default {
  registerSchema,
  loginSchema,
  emailOnlySchema,
  tokenOnlySchema,
  resetPasswordSchema,
  changePasswordSchema,
  sessionIdParamSchema,
};
