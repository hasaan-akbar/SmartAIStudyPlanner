import assert from 'node:assert/strict';
import test from 'node:test';
import {
  validateAcademicPeriod,
  validateAcademicProfileForm,
  validateCurrentSemester,
  validateDegreeProgram,
  validateEducationLevel,
  validateInstitutionName,
} from '../../features/onboarding/validations/academicProfileValidation.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('individual academic profile validators enforce required fields and allowed options', () => {
  assert.ok(validateEducationLevel(''));
  assert.ok(validateEducationLevel('invalid-tier'));
  assert.equal(validateEducationLevel('undergraduate'), '');
  assert.equal(validateEducationLevel('doctoral'), '');

  assert.ok(validateInstitutionName(''));
  assert.ok(validateInstitutionName('A'));
  assert.equal(validateInstitutionName('COMSATS University Islamabad'), '');

  assert.ok(validateDegreeProgram(''));
  assert.equal(validateDegreeProgram('BS Software Engineering'), '');

  assert.ok(validateCurrentSemester(''));
  assert.ok(validateCurrentSemester('trimester-9'));
  assert.equal(validateCurrentSemester('fall'), '');
  assert.equal(validateCurrentSemester('quarter-2'), '');

  assert.ok(validateAcademicPeriod(''));
  assert.equal(validateAcademicPeriod('Sep 2026 – Dec 2026'), '');
});

test('validateAcademicProfileForm reports all missing fields and accepts complete valid profile', () => {
  const invalid = validateAcademicProfileForm({
    educationLevel: '',
    institutionName: '',
    degreeProgram: '',
    currentSemester: '',
    academicPeriod: '',
  });
  assert.equal(invalid.isValid, false);
  assert.equal(Object.keys(invalid.errors).length, 5);

  const valid = validateAcademicProfileForm({
    educationLevel: 'undergraduate',
    institutionName: 'COMSATS University Islamabad',
    degreeProgram: 'BS Software Engineering',
    currentSemester: 'fall',
    academicPeriod: 'Sep 2026 – Dec 2026',
  });
  assert.equal(valid.isValid, true);
  assert.deepEqual(valid.errors, {});
});

test('normalizeApiError maps onboardingProfile 401, 422, 404, and network errors accurately', () => {
  const unauth = normalizeApiError({ response: { status: 401, data: {} } }, 'onboardingProfile');
  assert.equal(unauth.code, 'UNAUTHORIZED');

  const invalid = normalizeApiError(
    {
      response: {
        status: 422,
        data: { details: { institution: 'Institution name is required' } },
      },
    },
    'onboardingProfile'
  );
  assert.equal(invalid.fieldErrors.institution, 'Institution name is required');

  const notFound = normalizeApiError({ response: { status: 404, data: {} } }, 'onboardingProfile');
  assert.equal(notFound.code, 'ENDPOINT_NOT_AVAILABLE');

  const net = normalizeApiError({ message: 'Network Error' }, 'onboardingProfile');
  assert.equal(net.code, 'NETWORK_ERROR');
});
