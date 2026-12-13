/**
 * Extract a product's publicCode from a QR link ending in /p/CODE.
 * Returns null if the QR code is not a valid product link.
 */
export function extractProductCodeFromQr(qrText) {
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
  const match = cleanPath.match(/\/p\/([A-Za-z0-9_-]{6,64})$/);
  return match ? match[1] : null;
}

export function getCleanApiUrl(apiBaseUrl) {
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

async function requestAuthorizedJson(urlPath, apiBaseUrl, token, options = {}) {
  const cleanBaseUrl = getCleanApiUrl(apiBaseUrl);
  const headers = {
    ...(options.headers || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const response = await fetchWithTimeout(`${cleanBaseUrl}${urlPath}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    const authError = new Error('Your login session expired. Please log in again.');
    authError.isAuthError = true;
    throw authError;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (response.status === 404) {
    throw new Error(data?.error || 'Product not found.');
  }

  if (!response.ok) {
    const details = Array.isArray(data?.details) ? data.details.join('\n') : '';
    throw new Error(details || data?.error || 'Request failed. Please try again.');
  }

  if (!data || typeof data !== 'object') {
    throw new Error('The server returned an unexpected response.');
  }

  return data;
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
 * Fetch product details from GET /api/products/code/:code using the staff JWT token.
 */
export async function fetchProductByCode(code, apiBaseUrl, token) {
  const data = await requestAuthorizedJson(
    `/api/products/code/${encodeURIComponent(code)}`,
    apiBaseUrl,
    token
  );
  if (!data.name) {
    throw new Error('Product data is missing or invalid.');
  }
  return data;
}

/**
 * List all products from GET /api/products.
 */
export async function fetchAllProducts(apiBaseUrl, token) {
  const data = await requestAuthorizedJson('/api/products', apiBaseUrl, token);
  if (!Array.isArray(data)) {
    throw new Error('Expected a list of products from the server.');
  }
  return data;
}

/**
 * Add a new product via POST /api/products.
 */
export async function createProduct(payload, apiBaseUrl, token) {
  return requestAuthorizedJson('/api/products', apiBaseUrl, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

/**
 * Edit an existing product via PUT /api/products/:id.
 */
export async function updateProduct(id, payload, apiBaseUrl, token) {
  return requestAuthorizedJson(`/api/products/${id}`, apiBaseUrl, token, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

/**
 * Mark a product as sold via PATCH /api/products/:id/sold.
 */
export async function markProductSold(id, apiBaseUrl, token) {
  return requestAuthorizedJson(`/api/products/${id}/sold`, apiBaseUrl, token, {
    method: 'PATCH',
  });
}

/**
 * Build the protected QR image URL for a product ID.
 */
export function getProductQrEndpoint(id, apiBaseUrl) {
  const cleanBaseUrl = getCleanApiUrl(apiBaseUrl);
  return `${cleanBaseUrl}/api/products/${id}/qr`;
}
