/**
 * User roles and account lifecycle statuses (SRS §4.1, §11).
 *
 * NOTE: Premium is a subscription entitlement evaluated server-side,
 * NOT a separate authentication role (SRS §4.1).
 */
export const ROLES = Object.freeze({
  STUDENT: 'STUDENT',
  ADMIN: 'ADMIN',
});

export const ALLOWED_ROLES = Object.freeze(Object.values(ROLES));

export const ACCOUNT_STATUSES = Object.freeze({
  ACTIVE: 'ACTIVE',
  PENDING_VERIFICATION: 'PENDING_VERIFICATION',
  SUSPENDED: 'SUSPENDED',
  DELETION_PENDING: 'DELETION_PENDING',
  DELETED: 'DELETED',
});

/**
 * Checks whether a given value is a valid system role.
 * @param {string} role
 * @returns {boolean}
 */
export function isValidRole(role) {
  return typeof role === 'string' && ALLOWED_ROLES.includes(role.toUpperCase());
}

/**
 * Checks whether a role grants administrator privileges.
 * @param {string} role
 * @returns {boolean}
 */
export function isAdminRole(role) {
  return typeof role === 'string' && role.toUpperCase() === ROLES.ADMIN;
}

export default ROLES;
