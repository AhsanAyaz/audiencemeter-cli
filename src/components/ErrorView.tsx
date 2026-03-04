import { Box, Text, VStack } from 'terminui/jsx';
import { lengthConstraint } from 'terminui';
import { BRAND_COLORS, icon } from '../lib/theme.js';

export interface ErrorViewProps {
  readonly message: string;
  readonly hint?: string;
}

export function ErrorView({ message, hint }: ErrorViewProps) {
  const hintRow = hint
    ? <Text fg={BRAND_COLORS.dim}>{hint}</Text>
    : null;

  const constraints = hint
    ? [lengthConstraint(1), lengthConstraint(1)]
    : [lengthConstraint(1)];

  return (
    <Box border borderType="rounded" fg={BRAND_COLORS.red} title=" Error ">
      <VStack constraints={constraints}>
        <Text bold fg={BRAND_COLORS.red}>{icon.cross} {message}</Text>
        {hintRow}
      </VStack>
    </Box>
  );
}
