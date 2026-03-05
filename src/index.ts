import { Command } from 'commander';
import { authCommand, loginCommand, logoutCommand } from './commands/auth.js';
import { createCommand } from './commands/create.js';
import { listCommand } from './commands/list.js';
import { showCommand } from './commands/show.js';
import { deleteCommand } from './commands/delete.js';
import { BRAND } from './lib/theme.js';
import { getPrivacyMode, setPrivacyMode } from './lib/config.js';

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

// Config command for CLI preferences
const configCommand = new Command('config')
  .description('Manage CLI preferences');

configCommand
  .command('privacy [value]')
  .description('Get or set privacy mode (true/false). When on, PINs are hidden.')
  .action((value?: string) => {
    if (value === undefined) {
      console.log(`privacy: ${getPrivacyMode()}`);
    } else {
      const boolValue = value === 'true' || value === '1';
      setPrivacyMode(boolValue);
      console.log(`privacy mode ${boolValue ? 'enabled' : 'disabled'}`);
    }
  });

program.addCommand(configCommand);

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
