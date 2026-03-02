import { Command } from 'commander';
import { createApiClient } from '../lib/api-client.js';
import readline from 'node:readline';

async function confirm(message: string): Promise<boolean> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(`${message} (y/N) `, (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes');
    });
  });
}

export const deleteCommand = new Command('delete')
  .description('Delete a session')
  .argument('<session-id>', 'Session ID (UUID)')
  .option('--force', 'Skip confirmation prompt')
  .action(async (sessionId: string, options) => {
    const chalk = (await import('chalk')).default;
    const ora = (await import('ora')).default;

    try {
      const client = createApiClient();

      // Fetch session details first to show name in confirmation
      let sessionName = sessionId;
      try {
        const session = await client.get<Record<string, unknown>>(
          `/sessions/${sessionId}`
        );
        if (session.name) {
          sessionName = session.name as string;
        }
      } catch {
        // If we can't fetch the session, proceed with the ID
      }

      // Confirm deletion unless --force
      if (!options.force) {
        const confirmed = await confirm(
          chalk.yellow(`Delete session "${sessionName}"?`)
        );
        if (!confirmed) {
          console.log(chalk.dim('Cancelled.'));
          return;
        }
      }

      const spinner = ora('Deleting session...').start();

      await client.delete(`/sessions/${sessionId}`);

      spinner.succeed(
        chalk.green(`Session "${sessionName}" deleted.`)
      );
    } catch (error) {
      console.error(
        chalk.red(
          `Failed to delete session: ${error instanceof Error ? error.message : 'Unknown error'}`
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
