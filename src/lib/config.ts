import Conf from 'conf';

const config = new Conf({
  projectName: 'audiencemeter',
  schema: {
    apiUrl: {
      type: 'string' as const,
      default: 'https://api.audiencemeter.pro/v1',
    },
    authToken: {
      type: 'string' as const,
      default: '',
    },
    refreshToken: {
      type: 'string' as const,
      default: '',
    },
  },
});

export function getConfig(): typeof config {
  return config;
}

export function getAuthToken(): string {
  const token = config.get('authToken') as string;
  if (!token) {
    throw new Error('Not authenticated. Run: audiencemeter auth login');
  }
  return token;
}

export function setAuthToken(token: string): void {
  config.set('authToken', token);
}

export function clearAuthToken(): void {
  config.set('authToken', '');
  config.set('refreshToken', '');
}

export function getRefreshToken(): string {
  return config.get('refreshToken') as string;
}

export function setRefreshToken(token: string): void {
  config.set('refreshToken', token);
}

export function getApiUrl(): string {
  return config.get('apiUrl') as string;
}

export function setApiUrl(url: string): void {
  config.set('apiUrl', url);
}
