import { Command } from 'commander';
import { authCommand } from './commands/auth.js';
import { createCommand } from './commands/create.js';
import { listCommand } from './commands/list.js';
import { showCommand } from './commands/show.js';
import { deleteCommand } from './commands/delete.js';

const program = new Command();

program
  .name('audiencemeter')
  .description('AudienceMeter CLI - Manage speaker feedback sessions from the terminal')
  .version('0.1.0');

// Register auth subcommand group
program.addCommand(authCommand);

// Register session CRUD commands
program.addCommand(createCommand);
program.addCommand(listCommand);
program.addCommand(showCommand);
program.addCommand(deleteCommand);

program.parse(process.argv);
