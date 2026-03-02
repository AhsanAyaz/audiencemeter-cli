import { Command } from 'commander';
import * as p from '@clack/prompts';
import { createApiClient } from '../lib/api-client.js';
import { color, icon } from '../lib/theme.js';

export const deleteCommand = new Command('delete')
  .alias('rm')
  .description('Delete a session')
  .argument('<session-id>', 'Session ID (UUID)')
  .option('--force', 'Skip confirmation prompt')
  .action(async (sessionId: string, options) => {
    try {
      const client = createApiClient();

      // Fetch session details to show name in confirmation
      let sessionName = sessionId;
      try {
        const session = await client.get<Record<string, unknown>>(
          `/sessions/${sessionId}`
        );
        if (session.name) {
          sessionName = session.name as string;
        }
      } catch {
        // If we can't fetch, proceed with the ID
      }

      // Confirm deletion unless --force
      if (!options.force) {
        const confirmed = await p.confirm({
          message: `Delete session "${color.bold(sessionName)}"? This cannot be undone.`,
        });

        if (p.isCancel(confirmed) || !confirmed) {
          p.log.info(color.dim('Cancelled.'));
          return;
        }
      }

      const s = p.spinner();
      s.start('Deleting session...');

      await client.delete(`/sessions/${sessionId}`);

      s.stop(color.success(`${icon.check} Session "${sessionName}" deleted.`));
    } catch (error) {
      p.log.error(
        `Failed to delete session: ${error instanceof Error ? error.message : 'Unknown error'}`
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
