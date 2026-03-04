import { Text } from 'terminui/jsx';
import { BRAND_COLORS, BRAND } from '../lib/theme.js';

export interface HeaderProps {
  readonly version?: string;
}

export function Header({ version }: HeaderProps = {}) {
  const ver = version || BRAND.version;
  return (
    <Text bold fg={BRAND_COLORS.purple} align="center">
      {`${BRAND.name} v${ver}`}
    </Text>
  );
}
