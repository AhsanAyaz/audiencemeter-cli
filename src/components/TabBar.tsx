import { Tabs } from 'terminui/jsx';
import { createStyle, Modifier } from 'terminui';
import { BRAND_COLORS } from '../lib/theme.js';

export interface TabBarProps {
  readonly titles: readonly string[];
  readonly selected: number;
}

export function TabBar({ titles, selected }: TabBarProps) {
  return (
    <Tabs
      titles={titles}
      selected={selected}
      border
      fg={BRAND_COLORS.dimCyan}
      highlightStyle={createStyle({ fg: BRAND_COLORS.purple, addModifier: Modifier.BOLD })}
    />
  );
}
