import { Command } from 'commander';
import { authCommand } from './commands/auth.js';

const program = new Command();

program
  .name('audiencemeter')
  .description('AudienceMeter CLI - Manage speaker feedback sessions from the terminal')
  .version('0.1.0');

// Register auth subcommand group
program.addCommand(authCommand);

// CRUD commands will be registered in Task 2

program.parse(process.argv);
