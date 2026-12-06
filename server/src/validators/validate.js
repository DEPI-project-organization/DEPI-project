export function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isEmail(value) {
  return isNonEmptyString(value) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function collectValidationErrors(validators) {
  const errors = {};

  for (const [field, validator] of Object.entries(validators)) {
    const error = validator();
    if (error) {
      errors[field] = error;
    }
  }

  if (Object.keys(errors).length > 0) {
    return errors;
  }

  return null;
}
