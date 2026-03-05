import { Text } from 'terminui/jsx';
import { BRAND_COLORS } from '../lib/theme.js';

export interface Shortcut {
  readonly key: string;
  readonly label: string;
  readonly active?: boolean;
}

export interface ShortcutBarProps {
  readonly shortcuts: readonly Shortcut[];
}

export function ShortcutBar({ shortcuts }: ShortcutBarProps) {
  const text = shortcuts.map((s) => {
    if (s.active) return `${s.key}: [${s.label}]`;
    return `${s.key}: ${s.label}`;
  }).join(' | ');
  return (
    <Text fg={BRAND_COLORS.dimCyan}>{` ${text}`}</Text>
  );
}
