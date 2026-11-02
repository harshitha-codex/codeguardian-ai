const API_BASE = '/api/v1';

export function getStoredToken(): string | null {
  return localStorage.getItem('codeguardian_token');
}

export function setStoredToken(token: string) {
  localStorage.setItem('codeguardian_token', token);
}

export function removeStoredToken() {
  localStorage.removeItem('codeguardian_token');
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    removeStoredToken();
    window.dispatchEvent(new Event('auth:unauthorized'));
  }

  if (!response.ok) {
    let errorDetail = 'API request failed';
    try {
      const errJson = await response.json();
      errorDetail = errJson.detail || errorDetail;
    } catch {
      // Use fallback
    }
    throw new Error(errorDetail);
  }

  return response.json();
}

