import { Command } from 'commander';
import * as p from '@clack/prompts';
import { authCommand } from './commands/auth.js';
import { createCommand } from './commands/create.js';
import { listCommand } from './commands/list.js';
import { showCommand } from './commands/show.js';
import { deleteCommand } from './commands/delete.js';
import { color, icon, BRAND } from './lib/theme.js';

const program = new Command();

program
  .name('audiencemeter')
  .description(
    `${BRAND.name} CLI — ${BRAND.tagline}`
  )
  .version(BRAND.version, '-v, --version');

// Register commands
program.addCommand(authCommand);
program.addCommand(createCommand);
program.addCommand(listCommand);
program.addCommand(showCommand);
program.addCommand(deleteCommand);

// ── Interactive mode (no args) ─────────────────────────────────────

async function interactiveMode(): Promise<void> {
  console.log();
  console.log(
    color.brandBold(`  ${icon.sparkle} ${BRAND.name}`) +
      color.dim(` v${BRAND.version}`)
  );
  console.log(color.dim(`  ${BRAND.tagline}`));
  console.log();

  const action = await p.select({
    message: 'What would you like to do?',
    options: [
      {
        value: 'list',
        label: 'List sessions',
        hint: 'View your feedback sessions',
      },
      {
        value: 'create',
        label: 'Create session',
        hint: 'Start a new feedback session',
      },
      {
        value: 'show',
        label: 'Show session',
        hint: 'View session details and metrics',
      },
      {
        value: 'delete',
        label: 'Delete session',
        hint: 'Remove a session',
      },
      {
        value: 'auth',
        label: 'Authentication',
        hint: 'Login, logout, or check status',
      },
    ],
  });

  if (p.isCancel(action)) {
    p.outro(color.dim('Goodbye!'));
    return;
  }

  switch (action) {
    case 'list':
      await program.parseAsync(['node', 'audiencemeter', 'list']);
      break;

    case 'create':
      await program.parseAsync(['node', 'audiencemeter', 'create']);
      break;

    case 'show': {
      const sessionId = await p.text({
        message: 'Session ID or PIN?',
        placeholder: 'Enter UUID or 5-character PIN',
        validate: (v) => {
          if (!v?.trim()) return 'Session ID is required';
        },
      });
      if (p.isCancel(sessionId)) {
        p.outro(color.dim('Cancelled.'));
        return;
      }
      await program.parseAsync([
        'node',
        'audiencemeter',
        'show',
        sessionId,
      ]);
      break;
    }

    case 'delete': {
      const sessionId = await p.text({
        message: 'Session ID to delete?',
        placeholder: 'Enter UUID',
        validate: (v) => {
          if (!v?.trim()) return 'Session ID is required';
        },
      });
      if (p.isCancel(sessionId)) {
        p.outro(color.dim('Cancelled.'));
        return;
      }
      await program.parseAsync([
        'node',
        'audiencemeter',
        'delete',
        sessionId,
      ]);
      break;
    }

    case 'auth': {
      const authAction = await p.select({
        message: 'Auth action?',
        options: [
          { value: 'login', label: 'Login', hint: 'Sign in via browser' },
          { value: 'whoami', label: 'Who am I?', hint: 'Show current user' },
          { value: 'logout', label: 'Logout', hint: 'Clear credentials' },
        ],
      });
      if (p.isCancel(authAction)) {
        p.outro(color.dim('Cancelled.'));
        return;
      }
      await program.parseAsync([
        'node',
        'audiencemeter',
        'auth',
        authAction as string,
      ]);
      break;
    }
  }
}

// Detect if no args were passed (just `audiencemeter`)
const hasArgs = process.argv.length > 2;

if (hasArgs) {
  program.parse(process.argv);
} else if (process.stdout.isTTY) {
  interactiveMode().catch((err) => {
    p.log.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
} else {
  program.parse(process.argv);
}
