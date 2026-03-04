import { getAuthToken, getApiUrl, getRefreshToken, setAuthToken, setRefreshToken } from './config.js';

const SUPABASE_URL = 'https://gflvvytymdmrbjpmymhb.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdmbHZ2eXR5bWRtcmJqcG15bWhiIiwicm9sZSI6ImFub24iLCJpYXQiOjE2ODAyNTIwMjIsImV4cCI6MTk5NTgyODAyMn0.1m-3IhFB-87AKk_-UIPzB0O1URgBwl78oKu8sNe8aFU';

export function isTokenExpired(token: string): boolean {
  try {
    const payload = JSON.parse(
      Buffer.from(token.split('.')[1]!, 'base64').toString()
    ) as { exp?: number };
    if (!payload.exp) return false;
    // Consider expired 60s before actual expiry to avoid edge cases
    return Date.now() >= (payload.exp - 60) * 1000;
  } catch {
    return true;
  }
}

export async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  try {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });

    if (!response.ok) return null;

    const data = await response.json() as {
      access_token?: string;
      refresh_token?: string;
    };

    if (data.access_token) {
      setAuthToken(data.access_token);
      if (data.refresh_token) {
        setRefreshToken(data.refresh_token);
      }
      return data.access_token;
    }
    return null;
  } catch {
    return null;
  }
}

export class ApiClient {
  constructor(
    private baseUrl: string,
    private authToken: string
  ) {}

  private async request<T>(
    method: string,
    path: string,
    body?: unknown
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: this.authToken,
    };

    const options: RequestInit = { method, headers };

    if (body !== undefined) {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
      let errorMessage: string;
      try {
        const errorBody = (await response.json()) as Record<string, string>;
        errorMessage =
          errorBody.message || errorBody.error || response.statusText;
      } catch {
        errorMessage = response.statusText;
      }

      if (response.status === 401) {
        throw new Error('Not authenticated. Run: audiencemeter auth login');
      }

      throw new Error(`API error (${response.status}): ${errorMessage}`);
    }

    const text = await response.text();
    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  }

  async get<T>(path: string): Promise<T> {
    return this.request<T>('GET', path);
  }

  async post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', path, body);
  }

  async patch<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>('PATCH', path, body);
  }

  async delete<T>(path: string): Promise<T> {
    return this.request<T>('DELETE', path);
  }
}

export async function ensureValidToken(): Promise<string> {
  const token = getAuthToken();
  if (!isTokenExpired(token)) return token;

  const newToken = await refreshAccessToken();
  if (newToken) return newToken;

  throw new Error('Session expired. Run: audiencemeter auth login');
}

export function createApiClient(): ApiClient {
  const baseUrl = getApiUrl();
  const authToken = getAuthToken();
  return new ApiClient(baseUrl, authToken);
}

export async function createApiClientWithRefresh(): Promise<ApiClient> {
  const baseUrl = getApiUrl();
  const authToken = await ensureValidToken();
  return new ApiClient(baseUrl, authToken);
}

export function getUserIdFromToken(): string {
  const token = getAuthToken();
  const payload = JSON.parse(
    Buffer.from(token.split('.')[1]!, 'base64').toString()
  ) as { sub: string };
  return payload.sub;
}

export function getUserEmailFromToken(): string {
  const token = getAuthToken();
  const payload = JSON.parse(
    Buffer.from(token.split('.')[1]!, 'base64').toString()
  ) as { email?: string };
  return payload.email || 'unknown';
}
