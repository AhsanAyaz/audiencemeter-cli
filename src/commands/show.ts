import { Command } from 'commander';
import { createApiClient } from '../lib/api-client.js';
import { formatSessionDetail, formatJson } from '../lib/output.js';

export const showCommand = new Command('show')
  .description('Show details of a session')
  .argument('<session-id>', 'Session ID (UUID) or PIN (5 characters)')
  .option('--json', 'Output as JSON')
  .action(async (sessionId: string, options) => {
    const chalk = (await import('chalk')).default;
    const ora = (await import('ora')).default;

    const spinner = ora('Fetching session...').start();

    try {
      const client = createApiClient();

      // Determine if input looks like a PIN (5 chars) or UUID
      const isPin = sessionId.length <= 6 && !sessionId.includes('-');
      const path = isPin
        ? `/sessions/by-pin/${sessionId}`
        : `/sessions/${sessionId}`;

      const session = await client.get<Record<string, unknown>>(path);

      // Optionally fetch metrics
      let metrics: Record<string, unknown> | null = null;
      if (session.id) {
        try {
          metrics = await client.get<Record<string, unknown>>(
            `/sessions/${session.id}/metrics`
          );
        } catch {
          // Metrics endpoint may not be accessible; continue without
        }
      }

      spinner.stop();

      if (options.json) {
        const output = metrics ? { ...session, metrics } : session;
        console.log(formatJson(output));
      } else {
        console.log('');
        console.log(
          formatSessionDetail(
            session as Parameters<typeof formatSessionDetail>[0]
          )
        );

        if (metrics) {
          console.log('');
          console.log(chalk.bold('Metrics:'));
          if (metrics.totalParticipants !== undefined) {
            console.log(
              `  Participants:          ${metrics.totalParticipants}`
            );
          }
          if (metrics.engagementRate !== undefined) {
            console.log(`  Engagement Rate:       ${metrics.engagementRate}%`);
          }
          if (metrics.feedbackCompletionRate !== undefined) {
            console.log(
              `  Feedback Completion:   ${metrics.feedbackCompletionRate}%`
            );
          }
        }

        if (session.pin) {
          console.log('');
          console.log(
            chalk.cyan(
              `Join URL: https://app.audiencemeter.pro/audience/${session.pin}`
            )
          );
        }
      }
    } catch (error) {
      spinner.fail(
        chalk.red(
          `Failed to fetch session: ${error instanceof Error ? error.message : 'Unknown error'}`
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
