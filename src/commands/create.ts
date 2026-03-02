import { Command } from 'commander';
import { createApiClient } from '../lib/api-client.js';
import { getTemplate, getTemplateNames } from '../lib/templates.js';
import { formatSessionDetail, formatJson } from '../lib/output.js';

interface Project {
  id: string;
  name: string;
  [key: string]: unknown;
}

interface ProjectsResponse {
  data?: Project[];
  [key: string]: unknown;
}

export const createCommand = new Command('create')
  .description('Create a new feedback session')
  .requiredOption(
    '--template <type>',
    `Session template (${getTemplateNames().join(', ')})`
  )
  .requiredOption('--project <name>', 'Project name')
  .option('--name <name>', 'Session name (defaults to project name)')
  .option('--date <date>', 'Session date (ISO format, defaults to now)')
  .option('--duration <minutes>', 'Duration in minutes (overrides template default)', parseInt)
  .option('--json', 'Output as JSON')
  .action(async (options) => {
    const chalk = (await import('chalk')).default;
    const ora = (await import('ora')).default;

    const template = getTemplate(options.template);
    if (!template) {
      console.error(
        chalk.red(
          `Unknown template: "${options.template}". Available: ${getTemplateNames().join(', ')}`
        )
      );
      process.exit(1);
    }

    const spinner = ora('Creating session...').start();

    try {
      const client = createApiClient();

      // Decode JWT to get user ID
      const { getAuthToken } = await import('../lib/config.js');
      const token = getAuthToken();
      const payload = JSON.parse(
        Buffer.from(token.split('.')[1], 'base64').toString()
      );
      const userId = payload.sub;

      // Look up or create project
      spinner.text = 'Resolving project...';
      let projectId: string | undefined;

      try {
        const projectsResp = await client.get<ProjectsResponse>(
          `/users/${userId}/projects`
        );
        const projects = Array.isArray(projectsResp)
          ? projectsResp
          : projectsResp?.data || [];
        const existing = projects.find(
          (p: Project) =>
            p.name.toLowerCase() === options.project.toLowerCase()
        );

        if (existing) {
          projectId = existing.id;
        } else {
          // Create project
          const newProject = await client.post<Project>(
            `/users/${userId}/projects`,
            { name: options.project }
          );
          projectId = newProject.id;
        }
      } catch {
        // If project lookup fails, continue without project ID
      }

      // Build session payload
      const sessionBody = {
        name: options.name || options.project,
        date: options.date ? new Date(options.date).toISOString() : new Date().toISOString(),
        durationMinutes: options.duration || template.durationMinutes,
        ratings: [...template.ratings],
        links: [...template.links],
        ...(projectId && { projectId }),
      };

      spinner.text = 'Creating session...';
      const session = await client.post<Record<string, unknown>>(
        '/sessions',
        sessionBody
      );

      spinner.stop();

      if (options.json) {
        console.log(formatJson(session));
      } else {
        console.log(chalk.green('\nSession created successfully!\n'));
        console.log(
          formatSessionDetail(session as Parameters<typeof formatSessionDetail>[0])
        );
        console.log('');
        if (session.pin) {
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
          `Failed to create session: ${error instanceof Error ? error.message : 'Unknown error'}`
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
