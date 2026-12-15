function parsePositiveInt(value, fieldName) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    const err = new Error(`${fieldName} must be a positive integer.`);
    err.statusCode = 400;
    throw err;
  }
  return parsed;
}

function parsePositiveAmount(value, fieldName = 'amount') {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 10000000) {
    const err = new Error(`${fieldName} must be a valid positive amount.`);
    err.statusCode = 400;
    throw err;
  }
  return Number(parsed.toFixed(2));
}

function parseNonEmptyString(value, fieldName, maxLength = 255) {
  if (typeof value !== 'string') {
    const err = new Error(`${fieldName} must be a string.`);
    err.statusCode = 400;
    throw err;
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) {
    const err = new Error(`${fieldName} must be between 1 and ${maxLength} characters.`);
    err.statusCode = 400;
    throw err;
  }
  return trimmed;
}

function parseEmail(value) {
  const email = parseNonEmptyString(value, 'email', 160).toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    const err = new Error('email must be a valid email address.');
    err.statusCode = 400;
    throw err;
  }
  return email;
}

module.exports = {
  parsePositiveInt,
  parsePositiveAmount,
  parseNonEmptyString,
  parseEmail,
};
