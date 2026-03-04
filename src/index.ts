import { Command } from 'commander';
import { authCommand, loginCommand, logoutCommand } from './commands/auth.js';
import { createCommand } from './commands/create.js';
import { listCommand } from './commands/list.js';
import { showCommand } from './commands/show.js';
import { deleteCommand } from './commands/delete.js';
import { BRAND } from './lib/theme.js';

const program = new Command();

program
  .name('audiencemeter')
  .description(
    `${BRAND.name} CLI — ${BRAND.tagline}`
  )
  .version(BRAND.version, '-v, --version');

// Register commands
program.addCommand(loginCommand);
program.addCommand(logoutCommand);
program.addCommand(authCommand);
program.addCommand(createCommand);
program.addCommand(listCommand);
program.addCommand(showCommand);
program.addCommand(deleteCommand);

// Detect if args were passed
const hasArgs = process.argv.length > 2;

if (hasArgs) {
  // Subcommands: parse with Commander (static print-and-exit)
  program.parse(process.argv);
} else if (process.stdout.isTTY) {
  // No args + TTY: launch persistent full-screen TUI dashboard
  import('./lib/app.js')
    .then(({ startDashboard }) => startDashboard())
    .catch((err) => {
      // Ensure terminal is restored on error
      import('./lib/input.js').then(({ exitFullScreen }) => {
        exitFullScreen();
      }).catch(() => { /* ignore */ });
      console.error(err instanceof Error ? err.message : String(err));
      process.exit(1);
    });
} else {
  // No args + non-TTY (piped): show help text
  program.help();
}
