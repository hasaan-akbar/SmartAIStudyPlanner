/**
 * Normalizes Axios and SRS-compliant API error payloads into a consistent UI shape.
 * Expected backend error contract (SRS §12.1): { code, message, details, requestId }
 */
export function normalizeApiError(error, context = 'request') {
  if (!error) {
    return {
      status: 0,
      code: 'UNKNOWN_ERROR',
      title: 'Unexpected error',
      message: 'Something went wrong. Please try again.',
      fieldErrors: {},
      requestId: null,
    };
  }

  // Network failure or backend server unreachable
  if (!error.response) {
    const isTimeout = error.code === 'ECONNABORTED';
    const unavailableTitle =
      context === 'search'
        ? 'Search service unavailable'
        : context === 'dashboard'
          ? 'Dashboard service unavailable'
          : context === 'subjects'
            ? 'Subjects service unavailable'
            : context === 'tasks'
              ? 'Tasks service unavailable'
              : context === 'exams'
                ? 'Exams service unavailable'
                : context === 'sessions'
                  ? 'Study sessions service unavailable'
                  : context === 'schedulePreferences'
                    ? 'Schedule preferences service unavailable'
                    : context === 'planner'
                      ? 'Study planner service unavailable'
                      : context === 'recommendations'
                        ? 'AI recommendation service unavailable'
                        : context === 'aiAssistant'
                          ? 'AI Study Assistant unavailable'
                          : context === 'analytics'
                            ? 'Analytics service unavailable'
                            : context === 'notifications'
                              ? 'Notifications service unavailable'
                              : context === 'notificationSettings'
                                ? 'Notification settings service unavailable'
                                : context === 'profile'
                                  ? 'Profile service unavailable'
                                  : context === 'accountSecurity'
                                    ? 'Account security service unavailable'
                                    : context === 'dataPrivacy'
                                      ? 'Data & privacy service unavailable'
                                      : context === 'integrations'
                                        ? 'Connected services unavailable'
                                        : context === 'billing'
                                          ? 'Billing service unavailable'
                                          : context === 'support'
                                            ? 'Support service unavailable'
                                            : context === 'admin'
                                              ? 'Administration service unavailable'
                                              : 'Authentication service unavailable';
    return {
      status: 0,
      code: isTimeout ? 'REQUEST_TIMEOUT' : 'NETWORK_ERROR',
      title: isTimeout ? 'Request timed out' : unavailableTitle,
      message: isTimeout
        ? 'The server took too long to respond. Please check your connection and try again.'
        : 'Unable to reach the Smart AI Study Planner backend API. Ensure the backend server is running and try again.',
      fieldErrors: {},
      requestId: null,
    };
  }

  const { status, data } = error.response;
  const payload = data && typeof data === 'object' ? data : {};
  const code = payload.code || `HTTP_${status}`;
  const requestId = payload.requestId || null;
  const fieldErrors =
    payload.details && typeof payload.details === 'object' && !Array.isArray(payload.details)
      ? payload.details
      : {};

  if (context === 'login') {
    if (status === 401 || code === 'INVALID_CREDENTIALS') {
      return {
        status,
        code: 'INVALID_CREDENTIALS',
        title: 'Invalid email or password',
        message:
          payload.message ||
          'Please check your credentials and try again, or reset your password.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 429 || code === 'RATE_LIMITED') {
      return {
        status,
        code: 'RATE_LIMITED',
        title: 'Too many sign-in attempts',
        message:
          payload.message ||
          'For account security, sign-in attempts are temporarily limited. Please wait a moment and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403) {
      return {
        status,
        code,
        title:
          code === 'EMAIL_NOT_VERIFIED'
            ? 'Email verification required'
            : 'Account access restricted',
        message:
          payload.message ||
          'Your account cannot sign in right now. Verify your email or contact support for assistance.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Authentication endpoint unavailable',
        message:
          'The backend authentication endpoint (/api/v1/auth/login) is not yet available on the configured server.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'register') {
    if (status === 409 || code === 'EMAIL_ALREADY_EXISTS' || code === 'DUPLICATE_EMAIL') {
      return {
        status,
        code: 'EMAIL_ALREADY_EXISTS',
        title: 'An account with this email already exists',
        message:
          payload.message ||
          'Try signing in with your existing account or resetting your password.',
        fieldErrors: {
          ...fieldErrors,
          email:
            fieldErrors.email ||
            'This email address is already registered. Sign in or reset your password.',
        },
        requestId,
      };
    }

    if (status === 429 || code === 'RATE_LIMITED') {
      return {
        status,
        code: 'RATE_LIMITED',
        title: 'Too many registration attempts',
        message:
          payload.message ||
          'Account creation attempts are temporarily limited for security. Please wait a moment and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Please check your registration details',
        message:
          payload.message ||
          'Some registration fields could not be validated. Review the highlighted inputs and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Registration endpoint unavailable',
        message:
          'The backend registration endpoint (/api/v1/auth/register) is not yet available on the configured server.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'forgotPassword') {
    if (status === 429 || code === 'RATE_LIMITED') {
      return {
        status,
        code: 'RATE_LIMITED',
        title: 'Too many recovery requests',
        message:
          payload.message ||
          'For account security, password recovery requests are temporarily limited. Please wait a moment before trying again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Invalid email address',
        message:
          payload.message || 'Please enter a valid email address and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Password recovery service unavailable',
        message:
          'The backend password recovery endpoint (/api/v1/auth/forgot-password) is not yet available on the configured server.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'resetPassword') {
    if (status === 410 || code === 'TOKEN_EXPIRED' || code === 'RESET_TOKEN_EXPIRED') {
      return {
        status,
        code: 'TOKEN_EXPIRED',
        title: 'Reset link expired',
        message:
          payload.message ||
          'For your security, password reset links expire after a limited time. Request a fresh link to set a new password.',
        fieldErrors,
        requestId,
      };
    }

    if (
      code === 'TOKEN_USED' ||
      code === 'RESET_TOKEN_USED' ||
      code === 'TOKEN_INVALID' ||
      code === 'RESET_TOKEN_INVALID' ||
      status === 401
    ) {
      return {
        status,
        code: code === 'TOKEN_USED' || code === 'RESET_TOKEN_USED' ? 'TOKEN_USED' : 'TOKEN_INVALID',
        title: 'Invalid reset link',
        message:
          payload.message ||
          'This password reset link is invalid or has already been used. Please request a new recovery email to continue.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 429 || code === 'RATE_LIMITED') {
      return {
        status,
        code: 'RATE_LIMITED',
        title: 'Too many reset attempts',
        message:
          payload.message ||
          'Password reset attempts are temporarily limited for security. Please wait a moment and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Unable to update password',
        message:
          payload.message ||
          'Please ensure your new password meets all security requirements and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Password reset service unavailable',
        message:
          'The backend password reset endpoint (/api/v1/auth/reset-password) is not yet available on the configured server.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'verifyEmail') {
    if (status === 410 || code === 'TOKEN_EXPIRED' || code === 'VERIFICATION_TOKEN_EXPIRED') {
      return {
        status,
        code: 'TOKEN_EXPIRED',
        title: 'Verification link expired',
        message:
          payload.message ||
          'Your previous verification link has expired. Request a new email below to verify your account.',
        fieldErrors,
        requestId,
      };
    }

    if (
      code === 'TOKEN_USED' ||
      code === 'VERIFICATION_TOKEN_USED' ||
      code === 'TOKEN_INVALID' ||
      code === 'VERIFICATION_TOKEN_INVALID' ||
      status === 401
    ) {
      return {
        status,
        code:
          code === 'TOKEN_USED' || code === 'VERIFICATION_TOKEN_USED'
            ? 'TOKEN_USED'
            : 'TOKEN_INVALID',
        title: 'Invalid verification link',
        message:
          payload.message ||
          'This verification link is invalid or has already been used. Request a new verification email below or sign in if your account is already verified.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 429 || code === 'RATE_LIMITED') {
      return {
        status,
        code: 'RATE_LIMITED',
        title: 'Too many verification requests',
        message:
          payload.message ||
          'Verification email requests are temporarily rate-limited for security. Please wait before requesting another email.',
        retryAfterSeconds: Number(payload.retryAfterSeconds) || 60,
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Invalid verification request',
        message:
          payload.message || 'Please enter a valid email address and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Verification service unavailable',
        message:
          'The backend email verification endpoint (/api/v1/auth/verify-email) is not yet available on the configured server.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'adminLogin') {
    if (code === 'INVALID_MFA_CODE' || code === 'MFA_VERIFICATION_FAILED') {
      return {
        status,
        code: 'INVALID_MFA_CODE',
        title: 'Verification code rejected',
        message:
          payload.message ||
          'The verification code is invalid or expired. Check your authenticator app and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'ADMIN_ACCESS_DENIED' || code === 'FORBIDDEN') {
      return {
        status,
        code: 'ADMIN_ACCESS_DENIED',
        title: 'Administrator access required',
        message:
          payload.message ||
          'This account does not have administrator privileges. Use Student Sign In to access the learner workspace.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 401 || code === 'INVALID_CREDENTIALS') {
      return {
        status,
        code: 'INVALID_CREDENTIALS',
        title: 'Authentication failed',
        message:
          payload.message ||
          'The email or password could not be verified. Check your credentials or contact security operations if your account is locked.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 429 || code === 'RATE_LIMITED') {
      return {
        status,
        code: 'RATE_LIMITED',
        title: 'Too many administrator sign-in attempts',
        message:
          payload.message ||
          'Console sign-in attempts are temporarily limited for security and logged for audit review. Please wait before retrying.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Administrator authentication endpoint unavailable',
        message:
          'The backend administrator authentication endpoint (/api/v1/admin/auth/login) is not yet available on the configured server.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'onboardingProfile') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message ||
          'Please sign in again to save your academic profile.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Please check your academic profile details',
        message:
          payload.message ||
          'Some academic profile fields could not be validated. Review the highlighted fields and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Onboarding profile endpoint unavailable',
        message:
          'The backend academic profile endpoint (/api/v1/onboarding/academic-profile) is not yet available on the configured server. Your draft has been preserved locally.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'availability') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message || 'Please sign in again to save your weekly availability.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Invalid availability intervals',
        message:
          payload.message ||
          'One or more weekly availability windows are invalid or overlapping. Review the highlighted days and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Availability endpoint unavailable',
        message:
          'The backend availability endpoint (/api/v1/availability/rules) is not yet available on the configured server. Your schedule draft has been preserved locally.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'onboardingComplete') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message ||
          'Please sign in again to save your notification preferences and finish onboarding.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Unable to complete onboarding',
        message:
          payload.message ||
          'Please verify your notification preferences and onboarding settings, then try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Onboarding completion endpoint unavailable',
        message:
          'The backend onboarding completion endpoint (/api/v1/onboarding/complete) is not yet available on the configured server. Your notification preferences have been preserved locally.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'dashboard') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message || 'Please sign in to load your personalized student dashboard.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403) {
      return {
        status,
        code: 'FORBIDDEN',
        title: 'Access restricted',
        message:
          payload.message ||
          'Your account does not currently have permission to view this dashboard resource.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Dashboard service unavailable',
        message:
          'The backend dashboard endpoint (/api/v1/dashboard/summary) is not yet available on the configured server.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'search') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message || 'Please sign in to search your study workspace.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403) {
      return {
        status,
        code: 'FORBIDDEN',
        title: 'Access restricted',
        message:
          payload.message ||
          'Your account does not have permission to search this resource.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Invalid search query',
        message:
          payload.message ||
          'Please adjust your search terms or filter category and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 429 || code === 'RATE_LIMITED') {
      return {
        status,
        code: 'RATE_LIMITED',
        title: 'Too many search requests',
        message:
          payload.message ||
          'Search requests are temporarily rate-limited. Please wait a moment and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Search service unavailable',
        message:
          'The backend global search endpoint (/api/v1/search) is not yet available on the configured server.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'subjects') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message || 'Please sign in again to view and manage your subjects.',
        fieldErrors,
        requestId,
      };
    }

    if (
      status === 402 ||
      code === 'QUOTA_EXCEEDED' ||
      code === 'SUBJECT_LIMIT_REACHED' ||
      code === 'PLAN_LIMIT_REACHED'
    ) {
      return {
        status,
        code: 'QUOTA_EXCEEDED',
        title: 'Active subject limit reached',
        message:
          payload.message ||
          'Your current plan has reached its active subject limit. Archive an unused subject or upgrade to Premium to add more courses.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'FORBIDDEN') {
      return {
        status,
        code: 'FORBIDDEN',
        title: 'Access restricted',
        message:
          payload.message ||
          'You do not have permission to access or modify this subject.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 409 || code === 'DUPLICATE_SUBJECT' || code === 'SUBJECT_CONFLICT') {
      return {
        status,
        code: code === 'SUBJECT_CONFLICT' ? 'SUBJECT_CONFLICT' : 'DUPLICATE_SUBJECT',
        title: 'Subject conflict',
        message:
          payload.message ||
          'A subject with this name or code already exists, or the record was updated elsewhere. Refresh and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Please check your subject details',
        message:
          payload.message ||
          'Some subject fields could not be validated. Review the highlighted inputs and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      const isResourceNotFound =
        code === 'SUBJECT_NOT_FOUND' || code === 'RESOURCE_NOT_FOUND' || code === 'NOT_FOUND';
      return {
        status,
        code: isResourceNotFound ? 'SUBJECT_NOT_FOUND' : 'ENDPOINT_NOT_AVAILABLE',
        title: isResourceNotFound ? 'Subject not found' : 'Subjects service unavailable',
        message:
          payload.message ||
          (isResourceNotFound
            ? 'This subject does not exist or is not associated with your account.'
            : 'The backend subjects endpoint (/api/v1/subjects) is not yet available on the configured server.'),
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'tasks') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message || 'Please sign in again to view or update your tasks.',
        fieldErrors,
        requestId,
      };
    }

    if (
      status === 402 ||
      code === 'QUOTA_EXCEEDED' ||
      code === 'TASK_LIMIT_REACHED' ||
      code === 'PLAN_LIMIT_REACHED'
    ) {
      return {
        status,
        code: 'QUOTA_EXCEEDED',
        title: 'Active task limit reached',
        message:
          payload.message ||
          'Your current plan has reached its active task limit. Complete existing tasks or upgrade to Premium to add more.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'FORBIDDEN') {
      return {
        status,
        code: 'FORBIDDEN',
        title: 'Access restricted',
        message:
          payload.message || 'You do not have permission to access or modify this task.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 409 || code === 'DUPLICATE_TASK' || code === 'TASK_CONFLICT') {
      return {
        status,
        code: code === 'TASK_CONFLICT' ? 'TASK_CONFLICT' : 'DUPLICATE_TASK',
        title: 'Duplicate or conflicting task',
        message:
          payload.message ||
          'A matching task already exists or this task was updated elsewhere. Review your details and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Invalid task update',
        message:
          payload.message || 'Please review the task fields and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 410 || code === 'TASK_DELETED' || code === 'RESOURCE_DELETED') {
      return {
        status,
        code: 'TASK_DELETED',
        title: 'Task was deleted',
        message:
          payload.message ||
          'This task has been deleted and is no longer available in your workspace.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      const isResourceNotFound =
        code === 'TASK_NOT_FOUND' || code === 'RESOURCE_NOT_FOUND' || code === 'NOT_FOUND';
      return {
        status,
        code: isResourceNotFound ? 'TASK_NOT_FOUND' : 'ENDPOINT_NOT_AVAILABLE',
        title: isResourceNotFound ? 'Task not found' : 'Tasks service unavailable',
        message:
          payload.message ||
          (isResourceNotFound
            ? 'This task could not be found in your workspace.'
            : 'The backend tasks endpoint (/api/v1/tasks) is not yet available on the configured server.'),
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'exams') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message || 'Please sign in again to view or manage your examinations.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'FORBIDDEN') {
      return {
        status,
        code: 'FORBIDDEN',
        title: 'Access restricted',
        message:
          payload.message || 'You do not have permission to access or modify this examination.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 409 || code === 'DUPLICATE_EXAM' || code === 'EXAM_CONFLICT') {
      return {
        status,
        code: code === 'EXAM_CONFLICT' ? 'EXAM_CONFLICT' : 'DUPLICATE_EXAM',
        title: 'Duplicate or conflicting examination',
        message:
          payload.message ||
          'An examination with the same title and schedule already exists. Review your entry and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Please check your examination details',
        message:
          payload.message ||
          'Some examination fields could not be validated. Review the highlighted inputs and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      const isResourceNotFound =
        code === 'EXAM_NOT_FOUND' || code === 'RESOURCE_NOT_FOUND' || code === 'NOT_FOUND';
      return {
        status,
        code: isResourceNotFound ? 'EXAM_NOT_FOUND' : 'ENDPOINT_NOT_AVAILABLE',
        title: isResourceNotFound ? 'Examination not found' : 'Exams service unavailable',
        message:
          payload.message ||
          (isResourceNotFound
            ? 'This examination could not be found in your workspace.'
            : 'The backend exams endpoint (/api/v1/exams) is not yet available on the configured server.'),
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'sessions') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message || 'Please sign in again to view or update your study sessions.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'FORBIDDEN') {
      return {
        status,
        code: 'FORBIDDEN',
        title: 'Access restricted',
        message:
          payload.message || 'You do not have permission to access or modify this study session.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 409 || code === 'SESSION_CONFLICT') {
      return {
        status,
        code: 'SESSION_CONFLICT',
        title: 'Scheduling conflict detected',
        message:
          payload.message ||
          'This study session overlaps another confirmed session. Choose a different time slot to resolve the conflict.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Invalid session schedule',
        message:
          payload.message || 'Please check the session date, time, and duration and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      const isResourceNotFound =
        code === 'SESSION_NOT_FOUND' || code === 'RESOURCE_NOT_FOUND' || code === 'NOT_FOUND';
      return {
        status,
        code: isResourceNotFound ? 'SESSION_NOT_FOUND' : 'ENDPOINT_NOT_AVAILABLE',
        title: isResourceNotFound ? 'Study session not found' : 'Study sessions service unavailable',
        message:
          payload.message ||
          (isResourceNotFound
            ? 'This study session could not be found in your workspace.'
            : 'The backend study sessions endpoint (/api/v1/sessions) is not yet available on the configured server.'),
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'schedulePreferences') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message ||
          'Please sign in again to load or update your schedule preferences.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'FORBIDDEN') {
      return {
        status,
        code: 'FORBIDDEN',
        title: 'Access restricted',
        message:
          payload.message || 'You do not have permission to update these schedule preferences.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 409 || code === 'PREFERENCE_CONFLICT') {
      return {
        status,
        code: 'PREFERENCE_CONFLICT',
        title: 'Conflicting schedule configuration',
        message:
          payload.message ||
          'These scheduling preferences conflict with your configured constraints. Review your capacity and session duration and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Invalid schedule preferences',
        message:
          payload.message ||
          'Please check your daily capacity, session duration, horizon, timezone, and priority strategy.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Schedule preferences service unavailable',
        message:
          payload.message ||
          'The backend schedule preferences endpoint (/api/v1/users/me/preferences) is not yet available on the configured server.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'planner') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message ||
          'Please sign in again to configure or generate a study plan.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 402 || code === 'QUOTA_EXCEEDED' || code === 'PLAN_LIMIT_REACHED') {
      return {
        status,
        code: 'QUOTA_EXCEEDED',
        title: 'Plan generation quota reached',
        message:
          payload.message ||
          'You have reached your current plan generation limit for this period. Upgrade your subscription or continue organizing sessions manually on the calendar.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'FORBIDDEN') {
      return {
        status,
        code: 'FORBIDDEN',
        title: 'Feature unavailable on current plan',
        message:
          payload.message ||
          'Your current account entitlement does not permit this study planner configuration.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 409 || code === 'PLAN_CONFLICT' || code === 'INFEASIBLE_SCHEDULE') {
      return {
        status,
        code: code === 'INFEASIBLE_SCHEDULE' ? 'INFEASIBLE_SCHEDULE' : 'PLAN_CONFLICT',
        title: 'Scheduling constraints cannot be satisfied',
        message:
          payload.message ||
          'The selected subjects, deadlines, and availability windows conflict. Adjust your capacity, dates, or included items and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Invalid planner configuration',
        message:
          payload.message ||
          'Some planner parameters or academic inputs are incomplete or invalid. Review the highlighted constraints and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 503 || code === 'AI_PROVIDER_UNAVAILABLE') {
      return {
        status,
        code: 'AI_PROVIDER_UNAVAILABLE',
        title: 'AI planner temporarily unavailable',
        message:
          payload.message ||
          'The AI scheduling service is temporarily unavailable. Your inputs have been preserved—retry shortly or manage your schedule manually in Calendar.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Study planner endpoint unavailable',
        message:
          payload.message ||
          'The backend plan generation endpoint (/api/v1/plans/generate) is not yet available on the configured server.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'recommendations') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message ||
          'Please sign in again to inspect or act on this AI recommendation.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 402 || code === 'QUOTA_EXCEEDED') {
      return {
        status,
        code: 'QUOTA_EXCEEDED',
        title: 'AI recommendation quota reached',
        message:
          payload.message ||
          'Your current plan quota for AI recommendations has been reached. Upgrade your subscription or update your schedule manually.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'FORBIDDEN') {
      return {
        status,
        code: 'FORBIDDEN',
        title: 'Access restricted',
        message:
          payload.message ||
          'You do not have permission to view or apply this AI recommendation.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 409 || code === 'RECOMMENDATION_ALREADY_APPLIED' || code === 'SCHEDULE_CONFLICT') {
      return {
        status,
        code: code === 'SCHEDULE_CONFLICT' ? 'SCHEDULE_CONFLICT' : 'RECOMMENDATION_ALREADY_APPLIED',
        title:
          code === 'SCHEDULE_CONFLICT'
            ? 'Schedule conflict detected'
            : 'Recommendation already processed',
        message:
          payload.message ||
          (code === 'SCHEDULE_CONFLICT'
            ? 'Applying this suggestion conflicts with an updated session on your timetable. Edit the adjustment or refresh.'
            : 'A decision has already been recorded for this recommendation.'),
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Invalid recommendation adjustment',
        message:
          payload.message ||
          'Please review your selected adjustments and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      const isResourceNotFound =
        code === 'RECOMMENDATION_NOT_FOUND' || code === 'RESOURCE_NOT_FOUND' || code === 'NOT_FOUND';
      return {
        status,
        code: isResourceNotFound ? 'RECOMMENDATION_NOT_FOUND' : 'ENDPOINT_NOT_AVAILABLE',
        title: isResourceNotFound
          ? 'Recommendation not found'
          : 'AI recommendation service unavailable',
        message:
          payload.message ||
          (isResourceNotFound
            ? 'This AI recommendation could not be found or is no longer available.'
            : 'The backend AI recommendation endpoint (/api/v1/ai/recommendations) is not yet available on the configured server.'),
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'aiAssistant') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message ||
          'Please sign in again to continue chatting with your AI Study Assistant.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 402 || code === 'QUOTA_EXCEEDED' || code === 'AI_QUOTA_EXCEEDED') {
      return {
        status,
        code: 'QUOTA_EXCEEDED',
        title: 'AI prompt quota reached',
        message:
          payload.message ||
          'You have used all available AI Study Assistant prompts for your current billing period. Upgrade your plan for higher quotas or continue planning manually.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'PLAN_RESTRICTED' || code === 'FORBIDDEN') {
      return {
        status,
        code: code === 'PLAN_RESTRICTED' ? 'PLAN_RESTRICTED' : 'FORBIDDEN',
        title: 'AI Assistant restricted on current plan',
        message:
          payload.message ||
          'Your current subscription tier does not include this AI Study Assistant capability. View subscription plans to unlock access.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 429 || code === 'RATE_LIMITED') {
      return {
        status,
        code: 'RATE_LIMITED',
        title: 'Too many assistant requests',
        message:
          payload.message ||
          'Please wait a few seconds before sending another prompt to the AI Study Assistant.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 503 || code === 'AI_PROVIDER_UNAVAILABLE') {
      return {
        status,
        code: 'AI_PROVIDER_UNAVAILABLE',
        title: 'AI service temporarily unavailable',
        message:
          payload.message ||
          'The backend AI adapter could not reach the model provider right now. Your prompt has been preserved—retry shortly.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Invalid prompt',
        message:
          payload.message ||
          'Please enter a valid academic question (under 2,000 characters) and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'AI Study Assistant endpoint unavailable',
        message:
          payload.message ||
          'The backend AI Study Assistant endpoint (/api/v1/ai/assistant/messages) is not yet available on the configured server.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'analytics') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message || 'Please sign in again to view your recorded study progress and analytics.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'FORBIDDEN') {
      return {
        status,
        code: 'FORBIDDEN',
        title: 'Access restricted',
        message:
          payload.message || 'You do not have permission to view these study analytics records.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Invalid date range',
        message:
          payload.message || 'The selected analytics date range could not be processed. Try another range.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Analytics service unavailable',
        message:
          payload.message ||
          'The backend progress analytics endpoint (/api/v1/analytics/progress) is not yet available on the configured server.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'notifications') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message || 'Please sign in again to view and manage your notifications.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'FORBIDDEN') {
      return {
        status,
        code: 'FORBIDDEN',
        title: 'Notification access restricted',
        message:
          payload.message ||
          'You do not have permission to view or update this notification.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Invalid notification request',
        message:
          payload.message || 'The notification action could not be processed. Please try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: code === 'NOTIFICATION_NOT_FOUND' ? 'NOTIFICATION_NOT_FOUND' : 'ENDPOINT_NOT_AVAILABLE',
        title:
          code === 'NOTIFICATION_NOT_FOUND'
            ? 'Notification not found'
            : 'Notifications service unavailable',
        message:
          payload.message ||
          'The backend notifications endpoint (/api/v1/notifications) is not yet available on the configured server.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'notificationSettings') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message ||
          'Please sign in again to view or update your notification preferences.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'FORBIDDEN') {
      return {
        status,
        code: 'FORBIDDEN',
        title: 'Notification settings access restricted',
        message:
          payload.message ||
          'You do not have permission to modify notification preferences for this account.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Unable to save notification preferences',
        message:
          payload.message ||
          'One or more notification channels or alert preferences could not be accepted by the server.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Notification preferences service unavailable',
        message:
          payload.message ||
          'The backend notification preferences endpoint (/api/v1/notifications/preferences) is not yet available on the configured server.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'profile') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message || 'Please sign in again to view or update your profile settings.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'FORBIDDEN') {
      return {
        status,
        code: 'FORBIDDEN',
        title: 'Profile access restricted',
        message:
          payload.message || 'You do not have permission to view or update this student profile.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 409 || code === 'EMAIL_ALREADY_EXISTS') {
      return {
        status,
        code: 'EMAIL_ALREADY_EXISTS',
        title: 'Email address already in use',
        message:
          payload.message ||
          'Another account is already registered with this email address. Enter a different email.',
        fieldErrors: {
          ...fieldErrors,
          email:
            fieldErrors.email || 'This email address is already associated with another account.',
        },
        requestId,
      };
    }

    if (status === 413 || code === 'PAYLOAD_TOO_LARGE') {
      return {
        status,
        code: 'PAYLOAD_TOO_LARGE',
        title: 'Profile image is too large',
        message:
          payload.message || 'Please choose a PNG, JPG, or WebP image that is 2 MB or smaller.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Please check your profile details',
        message:
          payload.message ||
          'Some profile fields failed validation. Review the highlighted fields and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Profile service unavailable',
        message:
          payload.message ||
          'The backend profile endpoint (/api/v1/users/me/profile) is not yet available on the configured server.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'accountSecurity') {
    if (
      code === 'INVALID_CURRENT_PASSWORD' ||
      code === 'WRONG_PASSWORD' ||
      code === 'INVALID_CREDENTIALS'
    ) {
      return {
        status,
        code: 'INVALID_CURRENT_PASSWORD',
        title: 'Current password verification failed',
        message:
          payload.message ||
          'The current password you entered is incorrect. Please verify it and try again.',
        fieldErrors: {
          ...fieldErrors,
          current_password:
            fieldErrors.current_password || 'Current password is incorrect.',
        },
        requestId,
      };
    }

    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message ||
          'Please sign in again to manage your password and active security sessions.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'FORBIDDEN') {
      return {
        status,
        code: 'FORBIDDEN',
        title: 'Security action restricted',
        message:
          payload.message ||
          'You do not have permission to perform this security action for the account.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 429 || code === 'RATE_LIMITED') {
      return {
        status,
        code: 'RATE_LIMITED',
        title: 'Too many security attempts',
        message:
          payload.message ||
          'For account protection, password and session security requests are temporarily rate-limited. Please wait and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Password update rejected',
        message:
          payload.message ||
          'Please resolve the highlighted password validation errors before saving.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404 || status === 501) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Account security service unavailable',
        message:
          payload.message ||
          'The backend account security endpoint (/api/v1/auth/change-password or /api/v1/auth/sessions) is not yet available on the configured server.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'dataPrivacy') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message ||
          'Please sign in again to manage data exports, privacy preferences, or account deletion.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'FORBIDDEN') {
      return {
        status,
        code: 'FORBIDDEN',
        title: 'Privacy action not authorized',
        message:
          payload.message ||
          'You do not have permission to perform this privacy operation on this account.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 409 || code === 'DELETION_ALREADY_PENDING' || code === 'EXPORT_IN_PROGRESS') {
      return {
        status,
        code,
        title:
          code === 'EXPORT_IN_PROGRESS'
            ? 'Data export already in progress'
            : 'Deletion request already pending',
        message:
          payload.message ||
          'An identical privacy request is already being processed for your account.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 429 || code === 'RATE_LIMITED' || code === 'EXPORT_COOLDOWN_ACTIVE') {
      return {
        status,
        code: code === 'EXPORT_COOLDOWN_ACTIVE' ? 'EXPORT_COOLDOWN_ACTIVE' : 'RATE_LIMITED',
        title: 'Export request limit reached',
        message:
          payload.message ||
          'You can request a fresh personal data export once every 24 hours. Please wait before submitting another request.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Invalid privacy request',
        message:
          payload.message ||
          'The server could not validate your privacy request. Please review the confirmation details and try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404 || status === 501) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Data & privacy service unavailable',
        message:
          payload.message ||
          'The backend data privacy endpoint (/api/v1/privacy/*) is not yet available on the configured server. No account data has been exported or deleted.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'integrations') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message ||
          'Please sign in again to inspect or manage connected services.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'FORBIDDEN' || code === 'OAUTH_PERMISSION_DENIED') {
      return {
        status,
        code: code === 'OAUTH_PERMISSION_DENIED' ? 'OAUTH_PERMISSION_DENIED' : 'FORBIDDEN',
        title:
          code === 'OAUTH_PERMISSION_DENIED'
            ? 'Integration authorization declined'
            : 'Integration access restricted',
        message:
          payload.message ||
          'Permission was not granted to connect or modify this integration.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 409 || code === 'INTEGRATION_ALREADY_CONNECTED') {
      return {
        status,
        code: 'INTEGRATION_ALREADY_CONNECTED',
        title: 'Service already connected',
        message:
          payload.message ||
          'This service is already connected to your Smart AI Study Planner account.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Unable to update integration',
        message:
          payload.message ||
          'The integration request could not be completed. Please try again.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404 || status === 501) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Connected services endpoint unavailable',
        message:
          payload.message ||
          'The backend integrations endpoint (/api/v1/integrations) is not yet available on the configured server. No external services are connected.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'billing') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Session expired',
        message:
          payload.message ||
          'Please sign in again to view your subscription status and billing entitlements.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'FORBIDDEN') {
      return {
        status,
        code: 'FORBIDDEN',
        title: 'Subscription access restricted',
        message:
          payload.message ||
          'You do not have permission to view or modify billing settings for this account.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 409 || code === 'SUBSCRIPTION_STATE_CONFLICT') {
      return {
        status,
        code: 'SUBSCRIPTION_STATE_CONFLICT',
        title: 'Subscription state changed',
        message:
          payload.message ||
          'Your subscription status has changed on the server. Refresh to see the latest billing state.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Billing action could not be completed',
        message:
          payload.message ||
          'The requested subscription action is not valid for your current billing state.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404 || status === 501) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Subscription service unavailable',
        message:
          payload.message ||
          'The backend subscription endpoint (/api/v1/subscriptions/me) is not yet available on the configured server.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'support') {
    if (status === 400 || status === 422) {
      return {
        status,
        code,
        title: 'Please check your support request',
        message:
          payload.message ||
          'Some fields in your support request need attention before it can be submitted.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 429 || code === 'RATE_LIMITED') {
      return {
        status,
        code: 'RATE_LIMITED',
        title: 'Too many support requests',
        message:
          payload.message ||
          'You have recently submitted multiple support requests. Please wait a few minutes before sending another.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404 || status === 501) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Support submission service unavailable',
        message:
          payload.message ||
          'The backend support request endpoint (/api/v1/support/requests) is not yet available on the configured server. Your message was not submitted.',
        fieldErrors,
        requestId,
      };
    }
  }

  if (context === 'admin') {
    if (status === 401) {
      return {
        status,
        code: 'UNAUTHORIZED',
        title: 'Administrator session expired',
        message:
          payload.message ||
          'Your administrator session has expired. Sign in again to access the Administration Console.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 403 || code === 'FORBIDDEN' || code === 'ADMIN_ACCESS_DENIED') {
      return {
        status,
        code: 'ADMIN_ACCESS_DENIED',
        title: 'Administrator privileges required',
        message:
          payload.message ||
          'Your account does not have administrator permissions to view platform operations data.',
        fieldErrors,
        requestId,
      };
    }

    if (status === 404 || status === 501) {
      return {
        status,
        code: 'ENDPOINT_NOT_AVAILABLE',
        title: 'Admin operations endpoint unavailable',
        message:
          payload.message ||
          'The protected administration backend endpoint is not yet available on the configured server. No placeholder metrics are displayed.',
        fieldErrors,
        requestId,
      };
    }
  }

  return {
    status,
    code,
    title: status >= 500 ? 'Server error' : 'Request failed',
    message:
      payload.message ||
      (status >= 500
        ? 'The server encountered an unexpected error. Please try again shortly.'
        : 'Please review your input and try again.'),
    fieldErrors,
    requestId,
  };
}
