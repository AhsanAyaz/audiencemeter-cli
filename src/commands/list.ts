import { Command } from 'commander';
import * as p from '@clack/prompts';
import { initApiClient, getUserIdFromToken } from '../lib/api-client.js';
import { icon } from '../lib/theme.js';
import { renderJsxToString, getTermWidth } from '../lib/render.js';
import { SessionTable, type SessionRow } from '../components/SessionTable.js';

interface SessionSummary {
  id?: string;
  name: string;
  pin: string;
  date?: string | Date;
  durationMinutes?: number;
  createdAt?: string | Date;
  [key: string]: unknown;
}

interface SessionsResponse {
  data: SessionSummary[];
  total: number;
  page: number;
  take: number;
}

function getSessionStatus(session: SessionSummary): string {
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

export const listCommand = new Command('list')
  .alias('ls')
  .description('List your feedback sessions')
  .option('--project <name>', 'Filter by project name')
  .option('--limit <n>', 'Max sessions to display', parseInt, 20)
  .option('--json', 'Output as JSON')
  .action(async (options) => {
    const s = p.spinner();
    s.start('Fetching sessions...');

    try {
      const client = await initApiClient();
      const userId = getUserIdFromToken();

      const queryParams = new URLSearchParams();
      queryParams.set('take', String(options.limit));
      queryParams.set('sort', 'createdAt');
      queryParams.set('order', 'desc');

      const response = await client.get<SessionsResponse | SessionSummary[]>(
        `/users/${userId}/sessions?${queryParams.toString()}`
      );

      s.stop();

      const sessions: SessionSummary[] = Array.isArray(response)
        ? response
        : response?.data || [];
      const total = Array.isArray(response)
        ? sessions.length
        : response?.total || sessions.length;

      if (sessions.length === 0) {
        p.log.warn('No sessions found.');
        p.log.info(
          'Create one: audiencemeter create --template talk --project "My Talk"'
        );
        return;
      }

      if (options.json) {
        console.log(JSON.stringify(sessions, null, 2));
        return;
      }

      // Build rich table
      const statusDisplay = (status: string) => {
        switch (status) {
          case 'live':
            return `${icon.live} live`;
          case 'ended':
            return `${icon.ended} ended`;
          case 'upcoming':
            return `${icon.upcoming} soon`;
          default:
            return status;
        }
      };

      const rows: SessionRow[] = sessions.map((session) => {
        const date = session.date
          ? new Date(session.date).toLocaleDateString()
          : session.createdAt
          ? new Date(session.createdAt).toLocaleDateString()
          : '--';

        const duration = session.durationMinutes
          ? `${session.durationMinutes}min`
          : '--';

        const status = getSessionStatus(session);

        const raw = session as Record<string, unknown>;
        const count =
          (raw._count as Record<string, unknown> | undefined)?.attendees ??
          raw.participantCount ??
          '--';
        const participants = String(count);

        return {
          name: session.name || '--',
          pin: session.pin || '--',
          status: statusDisplay(status),
          date,
          duration,
          participants,
        };
      });

      // TTY mode: enter interactive full-screen list with keyboard navigation
      if (process.stdout.isTTY && !options.json) {
        const { startInteractiveList } = await import('../lib/app.js');
        await startInteractiveList(rows, sessions, total);
        return;
      }

      // Non-TTY / static output: render table and print
      const tableHeight = rows.length + 4; // header + border + rows
      const output = renderJsxToString(
        getTermWidth(),
        tableHeight,
        SessionTable({ sessions: rows, total })
      );
      console.log(output);
    } catch (error) {
      s.stop(
        `${icon.cross} Failed to list sessions: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`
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
