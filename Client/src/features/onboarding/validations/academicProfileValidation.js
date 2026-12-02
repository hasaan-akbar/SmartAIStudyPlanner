export const EDUCATION_LEVEL_OPTIONS = [
  {
    value: 'undergraduate',
    label: 'Undergraduate',
    subtitle: "Associate or Bachelor's",
  },
  {
    value: 'graduate',
    label: 'Graduate',
    subtitle: "Master's or Professional",
  },
  {
    value: 'doctoral',
    label: 'Doctoral',
    subtitle: 'Ph.D. or Research',
  },
  {
    value: 'other',
    label: 'Certificate / Other',
    subtitle: 'Continuing education',
  },
];

export const SEMESTER_OPTIONS = [
  { value: 'fall', label: 'Fall Semester' },
  { value: 'spring', label: 'Spring Semester' },
  { value: 'summer', label: 'Summer Term' },
  { value: 'quarter-1', label: 'Quarter 1 (Autumn)' },
  { value: 'quarter-2', label: 'Quarter 2 (Winter)' },
  { value: 'quarter-3', label: 'Quarter 3 (Spring)' },
];

const VALID_EDUCATION_LEVELS = new Set(EDUCATION_LEVEL_OPTIONS.map((o) => o.value));
const VALID_SEMESTERS = new Set(SEMESTER_OPTIONS.map((o) => o.value));

export function validateEducationLevel(value) {
  if (!value || !VALID_EDUCATION_LEVELS.has(String(value))) {
    return 'Please select your education level.';
  }
  return '';
}

export function validateInstitutionName(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return 'Please enter your university or institution name.';
  }
  if (trimmed.length < 2) {
    return 'Institution name must be at least 2 characters.';
  }
  if (trimmed.length > 120) {
    return 'Institution name must be 120 characters or fewer.';
  }
  return '';
}

export function validateDegreeProgram(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return 'Please enter your degree or field of study.';
  }
  if (trimmed.length < 2) {
    return 'Degree or program must be at least 2 characters.';
  }
  if (trimmed.length > 120) {
    return 'Degree or program must be 120 characters or fewer.';
  }
  return '';
}

export function validateCurrentSemester(value) {
  if (!value || !VALID_SEMESTERS.has(String(value))) {
    return 'Please select your current semester.';
  }
  return '';
}

export function validateAcademicPeriod(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return 'Please specify the academic period dates.';
  }
  if (trimmed.length < 3) {
    return 'Please enter a valid academic period (e.g., Sep 2026 – Dec 2026).';
  }
  if (trimmed.length > 80) {
    return 'Academic period must be 80 characters or fewer.';
  }
  return '';
}

export function validateAcademicProfileForm({
  educationLevel,
  institutionName,
  degreeProgram,
  currentSemester,
  academicPeriod,
}) {
  const errors = {};

  const eduErr = validateEducationLevel(educationLevel);
  const instErr = validateInstitutionName(institutionName);
  const progErr = validateDegreeProgram(degreeProgram);
  const semErr = validateCurrentSemester(currentSemester);
  const perErr = validateAcademicPeriod(academicPeriod);

  if (eduErr) errors.educationLevel = eduErr;
  if (instErr) errors.institutionName = instErr;
  if (progErr) errors.degreeProgram = progErr;
  if (semErr) errors.currentSemester = semErr;
  if (perErr) errors.academicPeriod = perErr;

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
