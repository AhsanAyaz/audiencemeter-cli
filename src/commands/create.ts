import { Command } from 'commander';
import * as p from '@clack/prompts';
import { createApiClient, getUserIdFromToken } from '../lib/api-client.js';
import {
  TEMPLATES,
  getTemplate,
  getTemplateNames,
} from '../lib/templates.js';
import { BRAND, icon } from '../lib/theme.js';
import { renderJsxToString, getTermWidth } from '../lib/render.js';
import { KeyValue } from '../components/KeyValue.js';

interface Project {
  id: string;
  name: string;
  [key: string]: unknown;
}

export const createCommand = new Command('create')
  .description('Create a new feedback session')
  .option('--template <type>', 'Session template')
  .option('--project <name>', 'Project name')
  .option('--name <name>', 'Session name')
  .option('--date <date>', 'Session date (ISO format)')
  .option(
    '--duration <minutes>',
    'Duration in minutes',
    parseInt
  )
  .option('--json', 'Output as JSON')
  .action(async (options) => {
    const isInteractive =
      !options.json && process.stdout.isTTY && !options.template;

    if (isInteractive) {
      p.intro(`${BRAND.name} -- Create Session`);
    }

    try {
      // -- Template selection ----------------------------------------
      let templateName: string = options.template;

      if (!templateName) {
        if (!isInteractive) {
          p.log.error(
            'Missing --template. Available: ' + getTemplateNames().join(', ')
          );
          process.exit(1);
        }

        const selected = await p.select({
          message: 'What type of session?',
          options: Object.entries(TEMPLATES).map(([key, tmpl]) => ({
            value: key,
            label: key.charAt(0).toUpperCase() + key.slice(1),
            hint: tmpl.description,
          })),
        });

        if (p.isCancel(selected)) {
          p.cancel('Cancelled.');
          process.exit(0);
        }
        templateName = selected as string;
      }

      const template = getTemplate(templateName);
      if (!template) {
        p.log.error(
          `Unknown template: "${templateName}". Available: ${getTemplateNames().join(', ')}`
        );
        process.exit(1);
      }

      // -- Project selection -------------------------------------------
      const client = createApiClient();
      const userId = getUserIdFromToken();

      let projectId: string | undefined;
      let projectName: string = options.project || '';

      if (!projectName && isInteractive) {
        // Fetch existing projects for selection
        const ps = p.spinner();
        ps.start('Loading projects...');
        let projects: Project[] = [];
        try {
          const projectsResp = await client.get<Project[] | { data: Project[] }>(
            `/users/${userId}/projects`
          );
          projects = Array.isArray(projectsResp)
            ? projectsResp
            : projectsResp?.data || [];
        } catch {
          // Continue with empty list
        }
        ps.stop();

        if (projects.length > 0) {
          const CREATE_NEW = '__new__';
          const selected = await p.select({
            message: 'Which project?',
            options: [
              ...projects.map((proj) => ({
                value: proj.id,
                label: proj.name,
              })),
              { value: CREATE_NEW, label: 'Create new project' },
            ],
          });

          if (p.isCancel(selected)) {
            p.cancel('Cancelled.');
            process.exit(0);
          }

          if (selected === CREATE_NEW) {
            const input = await p.text({
              message: 'New project name?',
              placeholder: 'DevFest 2026',
              validate: (v) => {
                if (!v?.trim()) return 'Project name is required';
              },
            });
            if (p.isCancel(input)) {
              p.cancel('Cancelled.');
              process.exit(0);
            }
            projectName = input;
          } else {
            projectId = selected as string;
            projectName = projects.find((proj) => proj.id === projectId)?.name || '';
          }
        } else {
          const input = await p.text({
            message: 'Project name?',
            placeholder: 'DevFest 2026',
            validate: (v) => {
              if (!v?.trim()) return 'Project name is required';
            },
          });
          if (p.isCancel(input)) {
            p.cancel('Cancelled.');
            process.exit(0);
          }
          projectName = input;
        }
      }

      if (!projectName && !projectId) {
        p.log.error('Missing --project flag.');
        process.exit(1);
      }

      // -- Session name ------------------------------------------------
      let sessionName: string = options.name;

      if (!sessionName && isInteractive) {
        const input = await p.text({
          message: 'Session name?',
          placeholder: projectName,
          defaultValue: projectName,
        });

        if (p.isCancel(input)) {
          p.cancel('Cancelled.');
          process.exit(0);
        }
        sessionName = input;
      }

      sessionName = sessionName || projectName;

      // -- Duration -----------------------------------------------
      let duration: number = options.duration || template.durationMinutes;

      if (!options.duration && isInteractive) {
        const input = await p.text({
          message: 'Duration (minutes)?',
          defaultValue: String(template.durationMinutes),
          placeholder: String(template.durationMinutes),
          validate: (v) => {
            const n = parseInt(v || '', 10);
            if (isNaN(n) || n < 1) return 'Enter a valid number of minutes';
          },
        });

        if (p.isCancel(input)) {
          p.cancel('Cancelled.');
          process.exit(0);
        }
        duration = parseInt(input, 10);
      }

      // -- Date -----------------------------------------------
      const sessionDate = options.date
        ? new Date(options.date).toISOString()
        : new Date().toISOString();

      // -- Create session -----------------------------------------
      const s = p.spinner();
      s.start('Creating session...');

      // Resolve or create project if we don't have an ID yet
      if (!projectId && projectName) {
        try {
          s.message('Resolving project...');
          const projectsResp = await client.get<Project[] | { data: Project[] }>(
            `/users/${userId}/projects`
          );
          const projects = Array.isArray(projectsResp)
            ? projectsResp
            : projectsResp?.data || [];

          const existing = projects.find(
            (proj: Project) =>
              proj.name.toLowerCase() === projectName.toLowerCase()
          );

          if (existing) {
            projectId = existing.id;
          } else {
            s.message('Creating project...');
            const newProject = await client.post<Project>(
              `/users/${userId}/projects`,
              { name: projectName }
            );
            projectId = newProject.id;
          }
        } catch {
          // Continue without project ID
        }
      }

      // Build session payload
      const sessionBody = {
        name: sessionName,
        date: sessionDate,
        durationMinutes: duration,
        ratings: [...template.ratings],
        links: [...template.links],
        ...(projectId && { projectId }),
      };

      s.message('Creating session...');
      const session = (await client.post('/sessions', sessionBody)) as Record<
        string,
        unknown
      >;

      s.stop(`${icon.check} Session created!`);

      if (options.json) {
        console.log(JSON.stringify(session, null, 2));
      } else {
        const pairs: [string, string][] = [
          ['Name', String(session.name || sessionName)],
          ['PIN', String(session.pin || '')],
          ['Template', templateName],
          ['Duration', `${duration} minutes`],
          ['Date', new Date(sessionDate).toLocaleString()],
        ];
        if (session.id) {
          pairs.push(['ID', String(session.id)]);
        }

        console.log();
        const output = renderJsxToString(
          getTermWidth(),
          pairs.length,
          KeyValue({ pairs })
        );
        console.log(output);

        if (session.pin) {
          console.log();
          p.note(
            `https://app.audiencemeter.pro/s/${session.pin}`,
            'Join URL'
          );
        }

        p.outro('Share the PIN or URL with your audience!');
      }
    } catch (error) {
      p.log.error(
        `Failed to create session: ${error instanceof Error ? error.message : 'Unknown error'}`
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
