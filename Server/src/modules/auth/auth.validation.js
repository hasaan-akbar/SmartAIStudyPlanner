import { isNonEmptyString, isPositiveId, isValidEmail } from '../../validators/common.validation.js';
import { validatePasswordStrength } from '../../utils/passwordUtils.js';
import { AUTH_CONSTANTS } from './auth.constants.js';

/**
 * Request validation schemas for authentication & recovery endpoints (FR-AUTH-01..07).
 * Produces plain-object field error maps matching Client/src/services/api/errorNormalizer.js.
 */
export const registerSchema = {
  body(body = {}) {
    const errors = {};
    const rawName = body.name ?? body.fullName;
    const rawEmail = body.email;

    if (
      !isNonEmptyString(rawName, {
        min: AUTH_CONSTANTS.MIN_NAME_LENGTH,
        max: AUTH_CONSTANTS.MAX_NAME_LENGTH,
      })
    ) {
      errors.name = 'Full name must be between 2 and 100 characters.';
    }

    if (!isValidEmail(rawEmail)) {
      errors.email = 'Please provide a valid email address.';
    }

    const passwordCheck = validatePasswordStrength(body.password);
    if (!passwordCheck.valid) {
      errors.password = passwordCheck.errors[0];
    }

    if (body.acceptedTerms !== true) {
      errors.acceptedTerms = 'You must accept the Terms of Service and Privacy Policy.';
    }

    return {
      errors,
      value: {
        name: typeof rawName === 'string' ? rawName.trim() : '',
        email: typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '',
        password: body.password,
        acceptedTerms: body.acceptedTerms === true,
      },
    };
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

    return {
      errors,
      value: {
        email: typeof body.email === 'string' ? body.email.trim().toLowerCase() : '',
        password: body.password,
        rememberMe: Boolean(body.rememberMe),
      },
    };
  },
};

export const emailOnlySchema = {
  body(body = {}) {
    const errors = {};
    if (!isValidEmail(body.email)) {
      errors.email = 'Please provide a valid email address.';
    }
    return {
      errors,
      value: {
        email: typeof body.email === 'string' ? body.email.trim().toLowerCase() : '',
      },
    };
  },
};

export const tokenOnlySchema = {
  body(body = {}) {
    const errors = {};
    if (!isNonEmptyString(body.token, { min: 1, max: 512 })) {
      errors.token = 'A valid token is required.';
    }
    return {
      errors,
      value: {
        token: typeof body.token === 'string' ? body.token.trim() : '',
      },
    };
  },
};

export const resetPasswordSchema = {
  body(body = {}) {
    const errors = {};
    if (!isNonEmptyString(body.token, { min: 1, max: 512 })) {
      errors.token = 'A valid reset token is required.';
    }
    const passwordCheck = validatePasswordStrength(body.password);
    if (!passwordCheck.valid) {
      errors.password = passwordCheck.errors[0];
    }
    return {
      errors,
      value: {
        token: typeof body.token === 'string' ? body.token.trim() : '',
        password: body.password,
      },
    };
  },
};

export const changePasswordSchema = {
  body(body = {}) {
    const errors = {};
    const currentPassword = body.current_password ?? body.currentPassword;
    const newPassword = body.new_password ?? body.newPassword;
    const confirmPassword = body.confirm_password ?? body.confirmPassword;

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
    if (confirmPassword !== undefined && confirmPassword !== newPassword) {
      errors.confirm_password = 'Passwords do not match.';
    }
    return {
      errors,
      value: {
        current_password: typeof currentPassword === 'string' ? currentPassword : '',
        new_password: typeof newPassword === 'string' ? newPassword : '',
      },
    };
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
