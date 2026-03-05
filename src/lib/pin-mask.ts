import { getShowPins, setShowPins } from './config.js';

export { getShowPins, setShowPins } from './config.js';

/**
 * Mask a PIN string based on the current showPins config.
 * Returns '*'.repeat(pin.length) when PINs are hidden, or the raw PIN when visible.
 */
export function maskPin(pin: string): string {
  if (!pin || pin === '--') return pin;
  return getShowPins() ? pin : '*'.repeat(pin.length);
}

/**
 * Toggle the showPins setting and persist it. Returns the new value.
 */
export function toggleShowPins(): boolean {
  const newValue = !getShowPins();
  setShowPins(newValue);
  return newValue;
}
