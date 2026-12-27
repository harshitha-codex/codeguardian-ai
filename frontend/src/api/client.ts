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

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });

    if (response.status === 401) {
      removeStoredToken();
      window.dispatchEvent(new Event('auth:unauthorized'));
    }

    if (!response.ok) {
      let errorDetail = `Server returned HTTP ${response.status}`;
      try {
        const errJson = await response.json();
        errorDetail = errJson.detail || errorDetail;
      } catch {
        if (response.status === 504 || response.status === 502) {
          errorDetail = 'Backend server unreachable. Make sure FastAPI is running on http://127.0.0.1:8000';
        } else if (response.status === 404) {
          errorDetail = `Endpoint not found: ${API_BASE}${endpoint}`;
        }
      }
      throw new Error(errorDetail);
    }

    return response.json();
  } catch (err: any) {
    if (err.message && !err.message.includes('Failed to fetch') && !err.message.includes('NetworkError')) {
      throw err;
    }
    throw new Error('Cannot connect to backend server. Make sure FastAPI is running on http://127.0.0.1:8000 (run .\\run_backend.bat)');
  }
}

