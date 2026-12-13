const crypto = require('crypto');

/**
 * Generate a random 12-character hex code for public product URLs and QR codes.
 */
function generatePublicCode() {
  return crypto.randomBytes(6).toString('hex');
}

/**
 * Validate a publicCode route parameter.
 * Returns the trimmed code or null if invalid.
 */
function parsePublicCode(rawCode) {
  const code = String(rawCode || '').trim();
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(code)) {
    return null;
  }
  return code;
}

/**
 * Parse a route parameter as a positive whole-number ID.
 * Returns null if the ID is invalid.
 */
function parsePositiveIntId(rawId) {
  if (!/^\d+$/.test(String(rawId))) {
    return null;
  }
  const id = Number(rawId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * Build the public product page URL encoded inside each product's QR code.
 */
function getProductPublicUrl(publicCode) {
  const defaultUrl = `http://localhost:${process.env.PORT || 5000}`;
  const baseUrl = (process.env.PUBLIC_URL || defaultUrl).replace(/\/+$/, '');
  return `${baseUrl}/p/${encodeURIComponent(publicCode)}`;
}

module.exports = {
  generatePublicCode,
  parsePublicCode,
  parsePositiveIntId,
  getProductPublicUrl,
};
