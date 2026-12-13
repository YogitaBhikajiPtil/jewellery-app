/**
 * Extract a positive whole-number product ID from a QR link ending in /p/ID.
 * Returns null if the QR code is not a valid product link.
 */
export function extractProductIdFromQr(qrText) {
  if (typeof qrText !== 'string') {
    return null;
  }

  const trimmed = qrText.trim();
  if (!trimmed) {
    return null;
  }

  let pathToCheck = trimmed;
  try {
    const parsedUrl = new URL(trimmed);
    pathToCheck = parsedUrl.pathname;
  } catch {
    if (!trimmed.startsWith('/p/')) {
      return null;
    }
    pathToCheck = trimmed.split(/[?#]/)[0];
  }

  const cleanPath = pathToCheck.replace(/\/+$/, '');
  const match = cleanPath.match(/\/p\/(\d+)$/);
  if (!match) {
    return null;
  }

  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * Fetch product details from GET /api/products/:id with a timeout.
 * Throws a simple error message if there is no internet or the product cannot be loaded.
 */
export async function fetchProductById(id, apiBaseUrl) {
  const cleanBaseUrl = String(apiBaseUrl || '').trim().replace(/\/+$/, '');
  if (!cleanBaseUrl) {
    throw new Error('Server link is missing. Check EXPO_PUBLIC_API_URL in mobile/.env.');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  let response;
  try {
    response = await fetch(`${cleanBaseUrl}/api/products/${id}`, {
      signal: controller.signal,
    });
  } catch {
    throw new Error(
      'No internet connection or cannot reach the server. Please check your Wi-Fi and try again.'
    );
  } finally {
    clearTimeout(timeoutId);
  }

  if (response.status === 404) {
    throw new Error('Product not found. Please check if this QR code is valid.');
  }

  if (!response.ok) {
    throw new Error('Could not load product details from the server.');
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('The server returned an unexpected response.');
  }

  if (!data || typeof data !== 'object' || !data.name) {
    throw new Error('Product data is missing or invalid.');
  }

  return data;
}
