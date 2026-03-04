import { Text } from 'terminui/jsx';
import { BRAND_COLORS } from '../lib/theme.js';

export interface ShortcutBarProps {
  readonly shortcuts: readonly { key: string; label: string }[];
}

export function ShortcutBar({ shortcuts }: ShortcutBarProps) {
  const text = shortcuts.map((s) => `${s.key}: ${s.label}`).join('  |  ');
  return (
    <Text fg={BRAND_COLORS.dimCyan}>{` ${text}`}</Text>
  );
}
