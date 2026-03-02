import { Command } from 'commander';
import { createApiClient } from '../lib/api-client.js';
import { formatSessionTable, formatJson } from '../lib/output.js';

interface SessionsResponse {
  data: Array<Record<string, unknown>>;
  total: number;
  page: number;
  take: number;
}

export const listCommand = new Command('list')
  .description('List your feedback sessions')
  .option('--project <name>', 'Filter by project name')
  .option('--limit <n>', 'Max sessions to display', parseInt, 20)
  .option('--json', 'Output as JSON')
  .action(async (options) => {
    const chalk = (await import('chalk')).default;
    const ora = (await import('ora')).default;

    const spinner = ora('Fetching sessions...').start();

    try {
      const client = createApiClient();

      // Decode JWT to get user ID
      const { getAuthToken } = await import('../lib/config.js');
      const token = getAuthToken();
      const payload = JSON.parse(
        Buffer.from(token.split('.')[1], 'base64').toString()
      );
      const userId = payload.sub;

      const queryParams = new URLSearchParams();
      queryParams.set('take', String(options.limit));
      queryParams.set('sort', 'createdAt');
      queryParams.set('order', 'desc');

      const response = await client.get<SessionsResponse>(
        `/users/${userId}/sessions?${queryParams.toString()}`
      );

      spinner.stop();

      const sessions = response?.data || (Array.isArray(response) ? response : []);

      if (sessions.length === 0) {
        console.log(chalk.yellow('No sessions found.'));
        console.log(
          chalk.dim(
            'Create one with: audiencemeter create --template talk --project "My Talk"'
          )
        );
        return;
      }

      if (options.json) {
        console.log(formatJson(sessions));
      } else {
        console.log(
          chalk.bold(`\nSessions (${sessions.length} of ${response?.total || sessions.length}):\n`)
        );
        console.log(
          formatSessionTable(
            sessions as Parameters<typeof formatSessionTable>[0]
          )
        );
      }
    } catch (error) {
      spinner.fail(
        chalk.red(
          `Failed to list sessions: ${error instanceof Error ? error.message : 'Unknown error'}`
        )
      );
      if (
        error instanceof Error &&
        error.message.includes('Not authenticated')
      ) {
        console.log(chalk.yellow('\nRun: audiencemeter auth login'));
      }
      process.exit(1);
    }
  });
