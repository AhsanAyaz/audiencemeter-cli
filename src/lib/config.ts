import Conf from 'conf';
import fs from 'node:fs';
import path from 'node:path';

const config = new Conf({
  projectName: 'audiencemeter',
  projectSuffix: '',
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
    privacyMode: {
      type: 'boolean' as const,
      default: true,
    },
  },
});

// One-time migration from old config path (audiencemeter-nodejs → audiencemeter)
(function migrateOldConfig() {
  const newPath = config.path;
  const oldPath = path.join(path.dirname(path.dirname(newPath)), 'audiencemeter-nodejs', 'config.json');

  try {
    if (!fs.existsSync(oldPath)) return;
    // Only migrate if new config has no auth token (fresh install or first run after update)
    if (config.get('authToken')) return;

    const oldData = JSON.parse(fs.readFileSync(oldPath, 'utf-8'));
    if (oldData.authToken) {
      config.set('authToken', oldData.authToken);
    }
    if (oldData.refreshToken) {
      config.set('refreshToken', oldData.refreshToken);
    }
    if (oldData.apiUrl && oldData.apiUrl !== 'https://api.audiencemeter.pro/v1') {
      config.set('apiUrl', oldData.apiUrl);
    }

    // Remove old config directory
    fs.rmSync(path.dirname(oldPath), { recursive: true, force: true });
  } catch {
    // Migration is best-effort — don't break startup
  }
})();

export function getConfig(): typeof config {
  return config;
}

export function getAuthToken(): string {
  const token = config.get('authToken') as string;
  if (!token) {
    throw new Error('Not authenticated. Run: audiencemeter login');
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

export function getPrivacyMode(): boolean {
  return config.get('privacyMode') as boolean;
}

export function setPrivacyMode(value: boolean): void {
  config.set('privacyMode', value);
}
