import { getAuthToken, getApiUrl } from './config.js';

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

export function createApiClient(): ApiClient {
  const baseUrl = getApiUrl();
  const authToken = getAuthToken();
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
