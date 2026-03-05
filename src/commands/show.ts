import { Command } from 'commander';
import * as p from '@clack/prompts';
import { initApiClient, getUserIdFromToken } from '../lib/api-client.js';
import { icon } from '../lib/theme.js';
import { renderJsxToString, getTermWidth } from '../lib/render.js';
import {
  SessionDetail,
  type SessionDetailSession,
  type SessionDetailMetrics,
  type TimelineBucket,
} from '../components/SessionDetail.js';

interface Session {
  id?: string;
  userId?: string;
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
      const client = await initApiClient();

      // Determine if input looks like a UUID or a PIN
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId);
      const path = !isUuid
        ? `/sessions/by-pin/${sessionId}`
        : `/sessions/${sessionId}`;

      const session = await client.get<Session>(path);

      // Fetch metrics, timeline, and AI analysis in parallel (owner only)
      let metrics: Metrics | null = null;
      let timeline: TimelineBucket[] = [];
      let analysis: Record<string, unknown> | null = null;

      let isOwner = false;
      try {
        isOwner = !!session.userId && session.userId === getUserIdFromToken();
      } catch {
        // Not authenticated — skip owner-only data
      }

      if (session.id && isOwner) {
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

      // -- JSON output ------------------------------------------------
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

      // -- Rich JSX output ------------------------------------------------
      const status = getSessionStatus(session);

      // Calculate height based on content
      let height = 3; // header + spacing
      const infoPairCount = 3 + (session.id ? 1 : 0);
      const hasMetrics = metrics && (
        (metrics.engagementRate !== undefined && metrics.engagementRate > 0) ||
        (metrics.feedbackCompletionRate !== undefined && metrics.feedbackCompletionRate > 0) ||
        (metrics.totalParticipants !== undefined)
      );

      if (hasMetrics) {
        const metricsH = 1
          + (metrics!.totalParticipants !== undefined ? 1 : 0)
          + (metrics!.engagementRate !== undefined && metrics!.engagementRate! > 0 ? 3 : 0)
          + (metrics!.feedbackCompletionRate !== undefined && metrics!.feedbackCompletionRate! > 0 ? 3 : 0);
        height += Math.max(infoPairCount + 2, metricsH + 2);
      } else {
        height += infoPairCount + 2;
      }

      // Timeline sparkline
      const positiveData = timeline.map((b) => b.positive || 0);
      if (positiveData.some((v) => v > 0)) {
        height += 5;
      }

      // Bar chart
      const totalPositive = timeline.reduce((sum, b) => sum + (b.positive || 0), 0);
      const totalNegative = timeline.reduce((sum, b) => sum + (b.negative || 0), 0);
      if (totalPositive > 0 || totalNegative > 0) {
        const maxVal = Math.max(totalPositive, totalNegative, 1);
        height += Math.max(8, maxVal + 4);
      }

      // AI Analysis
      if (analysis && typeof analysis === 'object') {
        const summary = (analysis.summary as string) || (analysis.feedbackSummary as string) || '';
        if (summary) {
          height += Math.ceil(summary.length / 70) + 2;
        }
        const insights = analysis.coachingInsights as string[] | undefined;
        if (insights && insights.length > 0) {
          height += Math.min(insights.length, 3) + 2;
        }
      }

      // Questions
      if (session.questions && session.questions.length > 0) {
        height += session.questions.length + 2;
      }

      // Links
      if (session.links && session.links.length > 0) {
        height += session.links.length + 2;
      }

      // Join URL
      if (session.pin) {
        height += 3;
      }

      const sessionData: SessionDetailSession = {
        id: session.id,
        name: session.name,
        pin: session.pin,
        date: session.date,
        durationMinutes: session.durationMinutes,
        createdAt: session.createdAt,
        questions: session.questions,
        links: session.links,
      };

      const metricsData: SessionDetailMetrics | null = metrics
        ? {
            totalParticipants: metrics.totalParticipants,
            engagementRate: metrics.engagementRate,
            feedbackCompletionRate: metrics.feedbackCompletionRate,
          }
        : null;

      console.log();
      const output = renderJsxToString(
        getTermWidth(),
        height,
        SessionDetail({
          session: sessionData,
          metrics: metricsData,
          timeline,
          analysis,
          status,
        })
      );
      console.log(output);
    } catch (error) {
      s.stop(
        `${icon.cross} Failed to fetch session: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
      if (
        error instanceof Error &&
        error.message.includes('Not authenticated')
      ) {
        p.log.warn('Run: audiencemeter login');
      }
      process.exit(1);
    }
  });
