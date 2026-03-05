import { describe, it, expect, vi, beforeEach } from 'vitest';
import { isTokenExpired, ApiClient } from './api-client.js';

// Helper: create a JWT with a given payload (no signature verification needed)
function makeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.fake-signature`;
}

// Mock config so importing api-client doesn't trigger Conf side effects
vi.mock('./config.js', () => {
  let store: Record<string, string> = {};
  return {
    getAuthToken: () => {
      if (!store.authToken) throw new Error('Not authenticated. Run: audiencemeter login');
      return store.authToken;
    },
    setAuthToken: (t: string) => { store.authToken = t; },
    getRefreshToken: () => store.refreshToken || '',
    setRefreshToken: (t: string) => { store.refreshToken = t; },
    getApiUrl: () => store.apiUrl || 'https://api.test.local/v1',
    setApiUrl: (u: string) => { store.apiUrl = u; },
    // Expose for tests to seed state
    _setStore: (s: Record<string, string>) => { store = { ...s }; },
  };
});

describe('isTokenExpired', () => {
  it('returns false for a token that expires in the future', () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600; // 1h from now
    const token = makeJwt({ exp: futureExp });
    expect(isTokenExpired(token)).toBe(false);
  });

  it('returns true for a token that already expired', () => {
    const pastExp = Math.floor(Date.now() / 1000) - 3600; // 1h ago
    const token = makeJwt({ exp: pastExp });
    expect(isTokenExpired(token)).toBe(true);
  });

  it('returns true for a token expiring within the 60s buffer', () => {
    const soonExp = Math.floor(Date.now() / 1000) + 30; // 30s from now, within 60s buffer
    const token = makeJwt({ exp: soonExp });
    expect(isTokenExpired(token)).toBe(true);
  });

  it('returns false for a token with no exp claim', () => {
    const token = makeJwt({ sub: 'user-123' });
    expect(isTokenExpired(token)).toBe(false);
  });

  it('returns true for a malformed token', () => {
    expect(isTokenExpired('not-a-jwt')).toBe(true);
  });
});

describe('ApiClient', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('sends GET requests with auth header', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      text: () => Promise.resolve(JSON.stringify({ data: 'test' })),
    });
    vi.stubGlobal('fetch', mockFetch);

    const client = new ApiClient('https://api.test.local', 'test-token');
    const result = await client.get<{ data: string }>('/sessions');

    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.test.local/sessions',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Authorization: 'test-token',
        }),
      }),
    );
    expect(result).toEqual({ data: 'test' });
  });

  it('sends POST requests with body', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      text: () => Promise.resolve(JSON.stringify({ id: '123' })),
    });
    vi.stubGlobal('fetch', mockFetch);

    const client = new ApiClient('https://api.test.local', 'test-token');
    await client.post('/sessions', { name: 'My Session' });

    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.test.local/sessions',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ name: 'My Session' }),
      }),
    );
  });

  it('throws on 401 with login prompt', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      json: () => Promise.resolve({ message: 'Unauthorized' }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const client = new ApiClient('https://api.test.local', 'bad-token');
    await expect(client.get('/sessions')).rejects.toThrow('Not authenticated');
  });

  it('throws on 500 with server error message', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      json: () => Promise.resolve({ message: 'FK constraint violated' }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const client = new ApiClient('https://api.test.local', 'token');
    await expect(client.get('/sessions')).rejects.toThrow('API error (500): FK constraint violated');
  });
});

describe('ensureUserExists', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    // Reset the cached userEnsured flag by re-importing
    // We use a dynamic approach: call with a user that exists to set the flag,
    // but we need to reset module state between tests
    // Each test below uses vi.resetModules() + dynamic import to get a fresh
    // module instance with the userEnsured flag reset
  });

  it('skips user creation when user already exists in DB', async () => {
    // Seed a valid token into mock config
    const { _setStore } = await import('./config.js') as any;
    const token = makeJwt({
      sub: 'user-abc',
      email: 'test@example.com',
      user_metadata: { full_name: 'Test User' },
      app_metadata: { provider: 'google' },
    });
    _setStore({ authToken: token });

    const getCalls: string[] = [];
    const postCalls: string[] = [];
    const mockClient = {
      get: vi.fn().mockImplementation((path: string) => {
        getCalls.push(path);
        return Promise.resolve({ user: { id: 'user-abc', email: 'test@example.com' } });
      }),
      post: vi.fn().mockImplementation((path: string) => {
        postCalls.push(path);
        return Promise.resolve({});
      }),
    } as unknown as ApiClient;

    // Need fresh module to reset userEnsured flag
    vi.resetModules();
    const { ensureUserExists: freshEnsure } = await import('./api-client.js');

    await freshEnsure(mockClient);

    expect(mockClient.get).toHaveBeenCalledWith('/users/user-abc');
    expect(mockClient.post).not.toHaveBeenCalled();
  });

  it('creates user when not found in DB', async () => {
    const { _setStore } = await import('./config.js') as any;
    const token = makeJwt({
      sub: 'user-new',
      email: 'new@example.com',
      user_metadata: { full_name: 'New User', avatar_url: 'https://img.test/a.jpg', provider_id: 'goog-123' },
      app_metadata: { provider: 'google' },
    });
    _setStore({ authToken: token });

    const mockClient = {
      get: vi.fn().mockResolvedValue({ user: null }),
      post: vi.fn().mockResolvedValue({}),
    } as unknown as ApiClient;

    vi.resetModules();
    const { ensureUserExists: freshEnsure } = await import('./api-client.js');

    await freshEnsure(mockClient);

    expect(mockClient.post).toHaveBeenCalledWith('/users', {
      id: 'user-new',
      email: 'new@example.com',
      displayName: 'New User',
      avatarUrl: 'https://img.test/a.jpg',
      authProvider: 'google',
      providerId: 'goog-123',
    });
  });

  it('caches result — second call is a no-op', async () => {
    const { _setStore } = await import('./config.js') as any;
    const token = makeJwt({ sub: 'user-cached', email: 'c@test.com' });
    _setStore({ authToken: token });

    const mockClient = {
      get: vi.fn().mockResolvedValue({ user: { id: 'user-cached' } }),
      post: vi.fn(),
    } as unknown as ApiClient;

    vi.resetModules();
    const { ensureUserExists: freshEnsure } = await import('./api-client.js');

    await freshEnsure(mockClient);
    await freshEnsure(mockClient);

    expect(mockClient.get).toHaveBeenCalledTimes(1);
  });
});
