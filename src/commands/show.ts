import { Command } from 'commander';
import * as p from '@clack/prompts';
import { createApiClient } from '../lib/api-client.js';
import { color, icon, statusStyle } from '../lib/theme.js';
import { tuiKeyValue, tuiGauge, tuiLineGauge, tuiSparkline, tuiBarChart } from '../lib/tui.js';

interface Session {
  id?: string;
  name: string;
  pin: string;
  date?: string;
  durationMinutes?: number;
  createdAt?: string;
  questions?: Array<{ id: string; type: string; label: string }>;
  links?: Array<{ id: string; label: string; url: string }>;
  [key: string]: unknown;
}

interface Metrics {
  totalParticipants?: number;
  engagementRate?: number;
  feedbackCompletionRate?: number;
  [key: string]: unknown;
}

interface TimelineBucket {
  minute: number;
  positive: number;
  negative: number;
  pace: number;
  [key: string]: unknown;
}

function getSessionStatus(session: Session): string {
  const sessionDate = session.date
    ? new Date(session.date)
    : session.createdAt
      ? new Date(session.createdAt)
      : null;

  if (!sessionDate) return 'unknown';

  const now = new Date();
  const durationMs = (session.durationMinutes || 60) * 60 * 1000;
  const endTime = new Date(sessionDate.getTime() + durationMs);

  if (now < sessionDate) return 'upcoming';
  if (now >= sessionDate && now <= endTime) return 'live';
  return 'ended';
}

export const showCommand = new Command('show')
  .description('Show session details with rich metrics')
  .argument('<session-id>', 'Session ID (UUID) or PIN (5 characters)')
  .option('--json', 'Output as JSON')
  .action(async (sessionId: string, options) => {
    const s = p.spinner();
    s.start('Fetching session...');

    try {
      const client = createApiClient();

      // Determine if input looks like a PIN (5 chars) or UUID
      const isPin = sessionId.length <= 6 && !sessionId.includes('-');
      const path = isPin
        ? `/sessions/by-pin/${sessionId}`
        : `/sessions/${sessionId}`;

      const session = await client.get<Session>(path);

      // Fetch metrics, timeline, and AI analysis in parallel
      let metrics: Metrics | null = null;
      let timeline: TimelineBucket[] = [];
      let analysis: Record<string, unknown> | null = null;

      if (session.id) {
        s.message('Fetching metrics...');

        const results = await Promise.allSettled([
          client.get<Metrics>(`/sessions/${session.id}/metrics`),
          client.get<TimelineBucket[]>(
            `/sessions/${session.id}/sentiment-timeline`
          ),
          client.get<Record<string, unknown>>(
            `/sessions/${session.id}/analysis`
          ),
        ]);

        if (results[0]!.status === 'fulfilled') metrics = results[0]!.value;
        if (results[1]!.status === 'fulfilled')
          timeline = results[1]!.value || [];
        if (results[2]!.status === 'fulfilled') analysis = results[2]!.value;
      }

      s.stop();

      // ── JSON output ─────────────────────────────────────
      if (options.json) {
        const output = {
          ...session,
          ...(metrics && { metrics }),
          ...(timeline.length && { timeline }),
          ...(analysis && { analysis }),
        };
        console.log(JSON.stringify(output, null, 2));
        return;
      }

      // ── Rich output ─────────────────────────────────────
      const status = getSessionStatus(session);

      console.log();
      console.log(
        `  ${color.brandBold(session.name || 'Untitled Session')}  ${statusStyle(status)}`
      );
      console.log();

      // Session info
      console.log(
        tuiKeyValue([
          ['PIN', color.pin(session.pin || '--')],
          [
            'Date',
            session.date
              ? new Date(session.date).toLocaleString()
              : session.createdAt
                ? new Date(session.createdAt).toLocaleString()
                : '--',
          ],
          [
            'Duration',
            session.durationMinutes
              ? `${session.durationMinutes} minutes`
              : '--',
          ],
          ...(session.id
            ? [['ID', color.dim(session.id)] as [string, string]]
            : []),
        ])
      );

      // ── Metrics gauges ──────────────────────────────────
      if (metrics) {
        console.log();

        if (metrics.totalParticipants !== undefined) {
          p.log.info(
            `${icon.session} ${color.bold(String(metrics.totalParticipants))} participants`
          );
        }

        if (
          metrics.engagementRate !== undefined &&
          metrics.engagementRate > 0
        ) {
          console.log(
            tuiGauge(
              metrics.engagementRate / 100,
              `Engagement ${metrics.engagementRate}%`
            )
          );
        }

        if (
          metrics.feedbackCompletionRate !== undefined &&
          metrics.feedbackCompletionRate > 0
        ) {
          console.log(
            tuiLineGauge(
              metrics.feedbackCompletionRate / 100,
              `Feedback ${metrics.feedbackCompletionRate}%`
            )
          );
        }
      }

      // ── Reaction timeline sparkline ─────────────────────
      if (timeline.length > 0) {
        const positiveData = timeline.map((b) => b.positive || 0);
        if (positiveData.some((v) => v > 0)) {
          console.log();
          console.log(tuiSparkline(positiveData, 'Reactions Over Time'));
        }

        // Reaction summary bar chart
        const totalPositive = timeline.reduce((sum, b) => sum + (b.positive || 0), 0);
        const totalNegative = timeline.reduce((sum, b) => sum + (b.negative || 0), 0);
        if (totalPositive > 0 || totalNegative > 0) {
          console.log(
            tuiBarChart(
              [
                { label: 'Positive', value: totalPositive },
                { label: 'Negative', value: totalNegative },
              ],
              'Reaction Summary'
            )
          );
        }
      }

      // ── AI Analysis summary ─────────────────────────────
      if (analysis && typeof analysis === 'object') {
        const summary =
          (analysis.summary as string) ||
          (analysis.feedbackSummary as string) ||
          '';
        if (summary) {
          console.log();
          p.note(summary, `${icon.sparkle} AI Analysis`);
        }

        // Show coaching insights if available
        const insights = analysis.coachingInsights as string[] | undefined;
        if (insights && insights.length > 0) {
          console.log();
          p.log.info(color.bold('Coaching Insights:'));
          for (const insight of insights.slice(0, 3)) {
            console.log(`  ${color.info(icon.arrow)} ${insight}`);
          }
        }
      }

      // ── Questions ───────────────────────────────────────
      if (session.questions && session.questions.length > 0) {
        console.log();
        p.log.info(color.bold('Rating Criteria:'));
        for (const q of session.questions) {
          console.log(`  ${color.dim(icon.dot)} [${q.type}] ${q.label}`);
        }
      }

      // ── Links ───────────────────────────────────────────
      if (session.links && session.links.length > 0) {
        console.log();
        p.log.info(color.bold('Links:'));
        for (const link of session.links) {
          console.log(`  ${color.dim(icon.dot)} ${link.label}: ${color.url(link.url)}`);
        }
      }

      // ── Join URL ────────────────────────────────────────
      if (session.pin) {
        console.log();
        p.note(
          color.url(
            `https://app.audiencemeter.pro/s/${session.pin}`
          ),
          'Join URL'
        );
      }
    } catch (error) {
      s.stop(
        color.error(
          `${icon.cross} Failed to fetch session: ${error instanceof Error ? error.message : 'Unknown error'}`
        )
      );
      if (
        error instanceof Error &&
        error.message.includes('Not authenticated')
      ) {
        p.log.warn('Run: audiencemeter auth login');
      }
      process.exit(1);
    }
  });
