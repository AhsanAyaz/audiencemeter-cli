import { VStack, HStack, Box, Text, Sparkline, BarChart } from 'terminui/jsx';
import { fillConstraint, lengthConstraint, createBarGroup, createBar } from 'terminui';
import type { BarGroup, Constraint } from 'terminui';
import type { JsxNode } from 'terminui/jsx-runtime';
import { BRAND_COLORS, icon } from '../lib/theme.js';
import { KeyValue } from './KeyValue.js';
import { MetricsPanel } from './MetricsPanel.js';
import { maskPin } from '../lib/pin-mask.js';

export interface SessionDetailSession {
  readonly id?: string;
  readonly name: string;
  readonly pin: string;
  readonly date?: string;
  readonly durationMinutes?: number;
  readonly createdAt?: string;
  readonly questions?: readonly { id: string; type: string; label: string }[];
  readonly links?: readonly { id: string; label: string; url: string }[];
}

export interface SessionDetailMetrics {
  readonly totalParticipants?: number;
  readonly engagementRate?: number;
  readonly feedbackCompletionRate?: number;
}

export interface TimelineBucket {
  readonly minute: number;
  readonly positive: number;
  readonly negative: number;
  readonly pace: number;
}

export interface SessionDetailProps {
  readonly session: SessionDetailSession;
  readonly metrics: SessionDetailMetrics | null;
  readonly timeline: readonly TimelineBucket[];
  readonly analysis: Record<string, unknown> | null;
  readonly status: string;
}

function statusBadge(status: string): string {
  switch (status) {
    case 'live': return `${icon.live} live`;
    case 'ended': return `${icon.ended} ended`;
    case 'upcoming': return `${icon.upcoming} upcoming`;
    default: return status;
  }
}

export function SessionDetail({ session, metrics, timeline, analysis, status }: SessionDetailProps) {
  // Build content sections as an array, then compose at the end
  const sections: JsxNode[] = [];
  const sectionConstraints: Constraint[] = [];

  // -- Header: session name + status --
  sections.push(
    <Text bold fg={BRAND_COLORS.purple}>
      {`  ${session.name || 'Untitled Session'}  ${statusBadge(status)}`}
    </Text>
  );
  sectionConstraints.push(lengthConstraint(1));

  // -- Info + Metrics side-by-side --
  const dateStr = session.date
    ? new Date(session.date).toLocaleString()
    : session.createdAt
      ? new Date(session.createdAt).toLocaleString()
      : '--';
  const durationStr = session.durationMinutes
    ? `${session.durationMinutes} minutes`
    : '--';

  const infoPairs: [string, string][] = [
    ['PIN', maskPin(session.pin || '--')],
    ['Date', dateStr],
    ['Duration', durationStr],
  ];
  if (session.id) {
    infoPairs.push(['ID', session.id]);
  }

  const hasMetrics = metrics && (
    (metrics.engagementRate !== undefined && metrics.engagementRate > 0) ||
    (metrics.feedbackCompletionRate !== undefined && metrics.feedbackCompletionRate > 0) ||
    (metrics.totalParticipants !== undefined)
  );

  if (hasMetrics) {
    const metricsHeight = 1
      + (metrics!.totalParticipants !== undefined ? 1 : 0)
      + (metrics!.engagementRate !== undefined && metrics!.engagementRate! > 0 ? 3 : 0)
      + (metrics!.feedbackCompletionRate !== undefined && metrics!.feedbackCompletionRate! > 0 ? 3 : 0);
    const infoHeight = infoPairs.length + 2; // +2 for border
    const panelHeight = Math.max(infoHeight, metricsHeight + 2);

    sections.push(
      <HStack constraints={[fillConstraint(1), fillConstraint(1)]}>
        <Box border borderType="rounded" fg={BRAND_COLORS.dimCyan} title=" Session Info ">
          <KeyValue pairs={infoPairs} />
        </Box>
        <Box border borderType="rounded" fg={BRAND_COLORS.dimCyan} title=" Metrics ">
          <MetricsPanel
            engagementRate={metrics!.engagementRate}
            feedbackRate={metrics!.feedbackCompletionRate}
            participants={metrics!.totalParticipants}
          />
        </Box>
      </HStack>
    );
    sectionConstraints.push(lengthConstraint(panelHeight));
  } else {
    sections.push(
      <Box border borderType="rounded" fg={BRAND_COLORS.dimCyan} title=" Session Info ">
        <KeyValue pairs={infoPairs} />
      </Box>
    );
    sectionConstraints.push(lengthConstraint(infoPairs.length + 2));
  }

  // -- Sparkline: reaction timeline --
  const positiveData = timeline.map((b) => b.positive || 0);
  if (positiveData.some((v) => v > 0)) {
    sections.push(
      <Box border borderType="rounded" fg={BRAND_COLORS.dimCyan} title=" Reactions Over Time ">
        <Sparkline
          data={positiveData}
          fg={BRAND_COLORS.green}
        />
      </Box>
    );
    sectionConstraints.push(lengthConstraint(5));
  }

  // -- BarChart: reaction summary --
  const totalPositive = timeline.reduce((sum, b) => sum + (b.positive || 0), 0);
  const totalNegative = timeline.reduce((sum, b) => sum + (b.negative || 0), 0);
  if (totalPositive > 0 || totalNegative > 0) {
    const barData: BarGroup[] = [
      createBarGroup([createBar(totalPositive)], 'Positive'),
      createBarGroup([createBar(totalNegative)], 'Negative'),
    ];
    sections.push(
      <Box border borderType="rounded" fg={BRAND_COLORS.dimCyan} title=" Reaction Summary ">
        <BarChart
          data={barData}
          fg={BRAND_COLORS.cyan}
        />
      </Box>
    );
    const maxVal = Math.max(totalPositive, totalNegative, 1);
    sectionConstraints.push(lengthConstraint(Math.max(8, maxVal + 4)));
  }

  // -- AI Analysis --
  if (analysis && typeof analysis === 'object') {
    const summary = (analysis.summary as string) || (analysis.feedbackSummary as string) || '';
    if (summary) {
      sections.push(
        <Box border borderType="rounded" fg={BRAND_COLORS.purple} title={` ${icon.sparkle} AI Analysis `}>
          <Text fg={BRAND_COLORS.white}>{summary}</Text>
        </Box>
      );
      const summaryLines = Math.ceil(summary.length / 70) + 2;
      sectionConstraints.push(lengthConstraint(summaryLines));
    }

    const insights = analysis.coachingInsights as string[] | undefined;
    if (insights && insights.length > 0) {
      const insightLines = insights.slice(0, 3).map((insight) =>
        `  ${icon.arrow} ${insight}`
      ).join('\n');

      sections.push(
        <Box border borderType="rounded" fg={BRAND_COLORS.dimCyan} title=" Coaching Insights ">
          <Text fg={BRAND_COLORS.white}>{insightLines}</Text>
        </Box>
      );
      sectionConstraints.push(lengthConstraint(Math.min(insights.length, 3) + 2));
    }
  }

  // -- Questions --
  if (session.questions && session.questions.length > 0) {
    const questionLines = session.questions.map((q) =>
      `  ${icon.dot} [${q.type}] ${q.label}`
    ).join('\n');

    sections.push(
      <Box border borderType="rounded" fg={BRAND_COLORS.dimCyan} title=" Rating Criteria ">
        <Text fg={BRAND_COLORS.white}>{questionLines}</Text>
      </Box>
    );
    sectionConstraints.push(lengthConstraint(session.questions.length + 2));
  }

  // -- Links --
  if (session.links && session.links.length > 0) {
    const linkLines = session.links.map((link) =>
      `  ${icon.dot} ${link.label}: ${link.url}`
    ).join('\n');

    sections.push(
      <Box border borderType="rounded" fg={BRAND_COLORS.dimCyan} title=" Links ">
        <Text fg={BRAND_COLORS.white}>{linkLines}</Text>
      </Box>
    );
    sectionConstraints.push(lengthConstraint(session.links.length + 2));
  }

  // -- Join URL --
  if (session.pin) {
    sections.push(
      <Box border borderType="rounded" fg={BRAND_COLORS.dimCyan} title=" Join URL ">
        <Text bold fg={BRAND_COLORS.cyan}>{`https://app.audiencemeter.pro/s/${maskPin(session.pin)}`}</Text>
      </Box>
    );
    sectionConstraints.push(lengthConstraint(3));
  }

  return (
    <VStack constraints={sectionConstraints}>
      {sections}
    </VStack>
  );
}
