import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluatePasswordStrength,
  validateConfirmPassword,
  validateFullName,
  validateRegisterEmail,
  validateRegisterForm,
  validateRegisterPassword,
  validateTermsConsent,
} from '../../features/auth/validations/registerValidation.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('evaluatePasswordStrength scores empty, weak, fair, good, and strong passwords', () => {
  assert.equal(evaluatePasswordStrength('').score, 0);
  assert.equal(evaluatePasswordStrength('short').score, 0);
  assert.equal(evaluatePasswordStrength('abcdefgh').score, 1);
  assert.equal(evaluatePasswordStrength('Abcdefgh').score, 2);
  assert.equal(evaluatePasswordStrength('Abcdefg1').score, 3);
  const strong = evaluatePasswordStrength('Abcdefg1!');
  assert.equal(strong.score, 4);
  assert.equal(strong.colorClass, 'bg-success');
  assert.equal(strong.label, 'Strong password');
});

test('individual registration validators enforce required fields and matching passwords', () => {
  assert.equal(validateFullName(''), 'Please enter your full name.');
  assert.equal(validateFullName('A'), 'Full name must be at least 2 characters long.');
  assert.equal(validateFullName('Elena Sato'), '');

  assert.ok(validateRegisterEmail('invalid'));
  assert.equal(validateRegisterEmail('elena.sato@university.edu'), '');

  assert.equal(validateRegisterPassword('1234567'), 'Password must be at least 8 characters long.');
  assert.equal(validateRegisterPassword('12345678'), '');

  assert.equal(validateConfirmPassword('Password1!', 'Mismatch1!'), 'Passwords do not match.');
  assert.equal(validateConfirmPassword('Password1!', 'Password1!'), '');

  assert.ok(validateTermsConsent(false));
  assert.equal(validateTermsConsent(true), '');
});

test('validateRegisterForm returns all errors when empty and passes when valid', () => {
  const invalid = validateRegisterForm({
    fullName: '',
    email: 'bad',
    password: '123',
    confirmPassword: '456',
    acceptedTerms: false,
  });
  assert.equal(invalid.isValid, false);
  assert.equal(Object.keys(invalid.errors).length, 5);

  const valid = validateRegisterForm({
    fullName: 'Elena Sato',
    email: 'elena.sato@university.edu',
    password: 'Password1!',
    confirmPassword: 'Password1!',
    acceptedTerms: true,
  });
  assert.equal(valid.isValid, true);
  assert.deepEqual(valid.errors, {});
});

test('normalizeApiError maps duplicate email (409), rate limit (429), 404, and network errors for registration', () => {
  const dup = normalizeApiError(
    { response: { status: 409, data: { code: 'EMAIL_ALREADY_EXISTS' } } },
    'register'
  );
  assert.equal(dup.code, 'EMAIL_ALREADY_EXISTS');
  assert.equal(dup.title, 'An account with this email already exists');
  assert.ok(dup.fieldErrors.email);

  const rate = normalizeApiError(
    { response: { status: 429, data: { code: 'RATE_LIMITED' } } },
    'register'
  );
  assert.equal(rate.code, 'RATE_LIMITED');

  const notFound = normalizeApiError({ response: { status: 404, data: {} } }, 'register');
  assert.equal(notFound.code, 'ENDPOINT_NOT_AVAILABLE');

  const net = normalizeApiError({ message: 'Network Error' }, 'register');
  assert.equal(net.code, 'NETWORK_ERROR');
});
