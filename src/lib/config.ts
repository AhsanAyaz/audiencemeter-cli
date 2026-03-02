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
  },
});

export function getConfig(): Conf {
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
}

export function getApiUrl(): string {
  return config.get('apiUrl') as string;
}

export function setApiUrl(url: string): void {
  config.set('apiUrl', url);
}
