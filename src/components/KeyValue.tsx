import { VStack, HStack, Text } from 'terminui/jsx';
import { lengthConstraint, fillConstraint } from 'terminui';
import { BRAND_COLORS } from '../lib/theme.js';

export interface KeyValueProps {
  readonly pairs: readonly (readonly [string, string])[];
}

export function KeyValue({ pairs }: KeyValueProps) {
  const maxKeyLen = Math.max(...pairs.map(([k]) => k.length));
  const constraints = pairs.map(() => lengthConstraint(1));

  const rows = pairs.map(([key, value]) => {
    const padded = key.padStart(maxKeyLen);
    return (
      <HStack constraints={[lengthConstraint(maxKeyLen + 2), fillConstraint(1)]}>
        <Text fg={BRAND_COLORS.dim}>{padded + '  '}</Text>
        <Text bold fg={BRAND_COLORS.white}>{value}</Text>
      </HStack>
    );
  });

  return (
    <VStack constraints={constraints}>
      {rows}
    </VStack>
  );
}
