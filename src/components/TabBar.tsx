import { Tabs } from 'terminui/jsx';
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
    />
  );
}
