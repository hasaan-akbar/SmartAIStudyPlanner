import bcrypt from 'bcryptjs';

/**
 * Adaptive password hashing and policy validation utilities (FR-AUTH-02, FR-AUTH-03, NFR-SEC-02).
 * Uses bcrypt with a minimum cost factor of 12. Never logs plaintext passwords.
 */
const DEFAULT_BCRYPT_ROUNDS = 12;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

/**
 * Validates password compliance against SRS password strength policy.
 * @param {string} password
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validatePasswordStrength(password) {
  const errors = [];

  if (typeof password !== 'string') {
    return { valid: false, errors: ['Password must be a string.'] };
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    errors.push(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    errors.push(`Password must not exceed ${MAX_PASSWORD_LENGTH} characters.`);
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must include at least one uppercase letter.');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Password must include at least one lowercase letter.');
  }
  if (!/[0-9]/.test(password)) {
    errors.push('Password must include at least one number.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Hashes a plaintext password using bcrypt.
 * @param {string} plainPassword
 * @param {number} [rounds]
 * @returns {Promise<string>}
 */
export async function hashPassword(plainPassword, rounds = DEFAULT_BCRYPT_ROUNDS) {
  const safeRounds = Math.max(DEFAULT_BCRYPT_ROUNDS, Number(rounds) || DEFAULT_BCRYPT_ROUNDS);
  const salt = await bcrypt.genSalt(safeRounds);
  return bcrypt.hash(plainPassword, salt);
}

/**
 * Verifies a plaintext password against a stored bcrypt hash.
 * @param {string} plainPassword
 * @param {string} passwordHash
 * @returns {Promise<boolean>}
 */
export async function comparePassword(plainPassword, passwordHash) {
  if (typeof plainPassword !== 'string' || typeof passwordHash !== 'string' || !passwordHash) {
    return false;
  }
  return bcrypt.compare(plainPassword, passwordHash);
}

export default {
  validatePasswordStrength,
  hashPassword,
  comparePassword,
};
