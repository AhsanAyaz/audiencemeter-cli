import { VStack, Gauge, LineGauge, Text, Box } from 'terminui/jsx';
import { lengthConstraint } from 'terminui';
import type { Color } from 'terminui';
import type { JsxNode } from 'terminui/jsx-runtime';
import { BRAND_COLORS } from '../lib/theme.js';

export interface MetricsPanelProps {
  readonly engagementRate?: number;
  readonly feedbackRate?: number;
  readonly participants?: number;
}

function gaugeColor(ratio: number): Color {
  if (ratio >= 70) return BRAND_COLORS.green;
  if (ratio >= 40) return BRAND_COLORS.cyan;
  return BRAND_COLORS.yellow;
}

export function MetricsPanel({ engagementRate, feedbackRate, participants }: MetricsPanelProps) {
  const items: JsxNode[] = [];
  const constraints: ReturnType<typeof lengthConstraint>[] = [];

  if (participants !== undefined) {
    items.push(
      <Text bold fg={BRAND_COLORS.white}>{`  ${String(participants)} participants`}</Text>
    );
    constraints.push(lengthConstraint(1));
  }

  if (engagementRate !== undefined && engagementRate > 0) {
    items.push(
      <Gauge
        percent={engagementRate}
        border
        title={` Engagement ${engagementRate}% `}
        fg={gaugeColor(engagementRate)}
      />
    );
    constraints.push(lengthConstraint(3));
  }

  if (feedbackRate !== undefined && feedbackRate > 0) {
    items.push(
      <LineGauge
        percent={feedbackRate}
        border
        title={` Feedback ${feedbackRate}% `}
        fg={gaugeColor(feedbackRate)}
      />
    );
    constraints.push(lengthConstraint(3));
  }

  if (items.length === 0) {
    return <Text fg={BRAND_COLORS.dim}>No metrics available</Text>;
  }

  return (
    <VStack constraints={constraints}>
      {items}
    </VStack>
  );
}
