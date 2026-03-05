import { getPrivacyMode, setPrivacyMode } from './config.js';

export { getPrivacyMode } from './config.js';

/**
 * Mask a PIN string when privacy mode is on.
 * Returns '*'.repeat(pin.length) when hidden, or the raw PIN when visible.
 */
export function maskPin(pin: string): string {
  if (!pin || pin === '--') return pin;
  return getPrivacyMode() ? '*'.repeat(pin.length) : pin;
}

/**
 * Toggle privacy mode and persist it. Returns the new value (true = private).
 */
export function togglePrivacyMode(): boolean {
  const newValue = !getPrivacyMode();
  setPrivacyMode(newValue);
  return newValue;
}
