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
function getProductPublicUrl(id) {
  const defaultUrl = `http://localhost:${process.env.PORT || 5000}`;
  const baseUrl = (process.env.PUBLIC_URL || defaultUrl).replace(/\/+$/, '');
  return `${baseUrl}/p/${id}`;
}

module.exports = {
  parsePositiveIntId,
  getProductPublicUrl,
};
