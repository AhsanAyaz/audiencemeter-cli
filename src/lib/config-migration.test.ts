import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

describe('config migration (audiencemeter-nodejs -> audiencemeter)', () => {
  let tmpDir: string;
  let oldDir: string;
  let newDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'am-config-test-'));
    oldDir = path.join(tmpDir, 'audiencemeter-nodejs');
    newDir = path.join(tmpDir, 'audiencemeter');
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  // Replicate the migration logic from config.ts to test it in isolation
  function runMigration(newConfigPath: string, getAuthToken: () => string) {
    const oldPath = path.join(
      path.dirname(path.dirname(newConfigPath)),
      'audiencemeter-nodejs',
      'config.json'
    );

    const result: Record<string, string> = {};

    try {
      if (!fs.existsSync(oldPath)) return result;
      if (getAuthToken()) return result;

      const oldData = JSON.parse(fs.readFileSync(oldPath, 'utf-8'));
      if (oldData.authToken) result.authToken = oldData.authToken;
      if (oldData.refreshToken) result.refreshToken = oldData.refreshToken;
      if (oldData.apiUrl && oldData.apiUrl !== 'https://api.audiencemeter.pro/v1') {
        result.apiUrl = oldData.apiUrl;
      }

      fs.rmSync(path.dirname(oldPath), { recursive: true, force: true });
    } catch {
      // best-effort
    }

    return result;
  }

  it('migrates tokens from old directory to new', () => {
    fs.mkdirSync(oldDir, { recursive: true });
    fs.writeFileSync(
      path.join(oldDir, 'config.json'),
      JSON.stringify({
        authToken: 'old-access-token',
        refreshToken: 'old-refresh-token',
        apiUrl: 'https://api.audiencemeter.pro/v1',
      })
    );

    fs.mkdirSync(newDir, { recursive: true });
    const newConfigPath = path.join(newDir, 'config.json');

    const migrated = runMigration(newConfigPath, () => '');

    expect(migrated.authToken).toBe('old-access-token');
    expect(migrated.refreshToken).toBe('old-refresh-token');
    expect(migrated.apiUrl).toBeUndefined(); // default URL not migrated
    expect(fs.existsSync(oldDir)).toBe(false); // old dir removed
  });

  it('migrates custom apiUrl', () => {
    fs.mkdirSync(oldDir, { recursive: true });
    fs.writeFileSync(
      path.join(oldDir, 'config.json'),
      JSON.stringify({
        authToken: 'tok',
        refreshToken: '',
        apiUrl: 'http://localhost:3000/v1',
      })
    );

    fs.mkdirSync(newDir, { recursive: true });
    const newConfigPath = path.join(newDir, 'config.json');

    const migrated = runMigration(newConfigPath, () => '');

    expect(migrated.apiUrl).toBe('http://localhost:3000/v1');
  });

  it('skips migration if new config already has a token', () => {
    fs.mkdirSync(oldDir, { recursive: true });
    fs.writeFileSync(
      path.join(oldDir, 'config.json'),
      JSON.stringify({ authToken: 'old-token', refreshToken: '' })
    );

    fs.mkdirSync(newDir, { recursive: true });
    const newConfigPath = path.join(newDir, 'config.json');

    const migrated = runMigration(newConfigPath, () => 'existing-token');

    expect(migrated.authToken).toBeUndefined();
    expect(fs.existsSync(oldDir)).toBe(true); // old dir NOT removed
  });

  it('does nothing if old directory does not exist', () => {
    fs.mkdirSync(newDir, { recursive: true });
    const newConfigPath = path.join(newDir, 'config.json');

    const migrated = runMigration(newConfigPath, () => '');

    expect(Object.keys(migrated)).toHaveLength(0);
  });
});
