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

function getCleanApiUrl(apiBaseUrl) {
  const cleanBaseUrl = String(apiBaseUrl || '').trim().replace(/\/+$/, '');
  if (!cleanBaseUrl) {
    throw new Error('Server link is missing. Check EXPO_PUBLIC_API_URL in mobile/.env.');
  }
  return cleanBaseUrl;
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch {
    throw new Error(
      'No internet connection or cannot reach the server. Please check your Wi-Fi and try again.'
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Log in a staff user via POST /api/auth/login and return { token, staff }.
 */
export async function loginStaff(username, password, apiBaseUrl) {
  const cleanBaseUrl = getCleanApiUrl(apiBaseUrl);
  const cleanUsername = String(username || '').trim();
  const cleanPassword = String(password || '');

  if (!cleanUsername || !cleanPassword) {
    throw new Error('Please enter both username and password.');
  }

  const response = await fetchWithTimeout(`${cleanBaseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: cleanUsername,
      password: cleanPassword,
    }),
  });

  if (response.status === 400 || response.status === 401) {
    throw new Error('Invalid username or password.');
  }

  if (!response.ok) {
    throw new Error('Login failed. Please try again.');
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('The server returned an unexpected response.');
  }

  if (!data || typeof data.token !== 'string' || !data.token) {
    throw new Error('Login response is missing a token.');
  }

  return data;
}

/**
 * Fetch product details from GET /api/products/:id using the staff JWT token.
 */
export async function fetchProductById(id, apiBaseUrl, token) {
  const cleanBaseUrl = getCleanApiUrl(apiBaseUrl);
  const response = await fetchWithTimeout(`${cleanBaseUrl}/api/products/${id}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (response.status === 401) {
    const authError = new Error('Your login session expired. Please log in again.');
    authError.isAuthError = true;
    throw authError;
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
