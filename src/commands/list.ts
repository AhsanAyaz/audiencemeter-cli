import { Command } from 'commander';
import * as p from '@clack/prompts';
import { createApiClient, getUserIdFromToken } from '../lib/api-client.js';
import { color, icon } from '../lib/theme.js';
import { tuiTable } from '../lib/tui.js';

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
      const client = createApiClient();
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
          color.dim(
            'Create one: audiencemeter create --template talk --project "My Talk"'
          )
        );
        return;
      }

      if (options.json) {
        console.log(JSON.stringify(sessions, null, 2));
        return;
      }

      // Build rich table
      const rows = sessions.map((session) => {
        const date = session.date
          ? new Date(session.date).toLocaleDateString()
          : session.createdAt
            ? new Date(session.createdAt).toLocaleDateString()
            : '--';

        const duration = session.durationMinutes
          ? `${session.durationMinutes}min`
          : '--';

        const status = getSessionStatus(session);

        return [
          session.name || '--',
          session.pin || '--',
          status,
          date,
          duration,
        ];
      });

      const tableOutput = tuiTable(
        [
          { header: 'Name', width: 24 },
          { header: 'PIN', width: 8 },
          { header: 'Status', width: 12 },
          { header: 'Date', width: 14 },
          { header: 'Duration', fill: true },
        ],
        rows,
        `Sessions (${sessions.length} of ${total})`
      );

      console.log(tableOutput);
    } catch (error) {
      s.stop(
        color.error(
          `${icon.cross} Failed to list sessions: ${error instanceof Error ? error.message : 'Unknown error'}`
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
