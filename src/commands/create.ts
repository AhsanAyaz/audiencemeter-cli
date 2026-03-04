import { Command } from 'commander';
import * as p from '@clack/prompts';
import qrcode from 'qrcode-terminal';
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

function padDate(n: number): string {
  return String(n).padStart(2, '0');
}

function formatLocalDate(d: Date): string {
  return `${d.getFullYear()}-${padDate(d.getMonth() + 1)}-${padDate(d.getDate())}`;
}

function formatLocalTime(d: Date): string {
  return `${padDate(d.getHours())}:${padDate(d.getMinutes())}`;
}

export const createCommand = new Command('create')
  .description('Create a new feedback session')
  .option('--template <type>', 'Session template')
  .option('--project <name>', 'Project name (optional)')
  .option('--name <name>', 'Session name')
  .option('--date <date>', 'Session date (YYYY-MM-DD)')
  .option('--time <time>', 'Session time (HH:MM, 24h format)')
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

      // -- Session name ------------------------------------------------
      let sessionName: string = options.name;

      if (!sessionName && isInteractive) {
        const input = await p.text({
          message: 'Session name?',
          placeholder: 'My Talk at DevFest 2026',
          validate: (v) => {
            if (!v?.trim()) return 'Session name is required';
          },
        });

        if (p.isCancel(input)) {
          p.cancel('Cancelled.');
          process.exit(0);
        }
        sessionName = input;
      }

      if (!sessionName) {
        p.log.error('Missing --name flag.');
        process.exit(1);
      }

      // -- Date & Time ------------------------------------------------
      const now = new Date();
      let sessionDate: string;

      if (options.date) {
        // Non-interactive: combine --date and optional --time
        const time = options.time || '00:00';
        sessionDate = new Date(`${options.date}T${time}`).toISOString();
      } else if (isInteractive) {
        const dateInput = await p.text({
          message: 'Session date? (YYYY-MM-DD)',
          placeholder: formatLocalDate(now),
          defaultValue: formatLocalDate(now),
          validate: (v) => {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(v || ''))
              return 'Use YYYY-MM-DD format';
            if (isNaN(new Date(v!).getTime()))
              return 'Invalid date';
          },
        });

        if (p.isCancel(dateInput)) {
          p.cancel('Cancelled.');
          process.exit(0);
        }

        const timeInput = await p.text({
          message: 'Start time? (24h format)',
          placeholder: formatLocalTime(now),
          defaultValue: formatLocalTime(now),
          validate: (v) => {
            if (!/^\d{1,2}:\d{2}$/.test(v || ''))
              return 'Use HH:MM format (e.g. 14:30)';
          },
        });

        if (p.isCancel(timeInput)) {
          p.cancel('Cancelled.');
          process.exit(0);
        }

        sessionDate = new Date(`${dateInput}T${timeInput}`).toISOString();
      } else {
        sessionDate = now.toISOString();
      }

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

      // -- Create session -----------------------------------------
      const s = p.spinner();
      s.start('Creating session...');

      const client = createApiClient();
      const userId = getUserIdFromToken();

      // Resolve project only if --project flag was passed
      let projectId: string | undefined;
      const projectName: string = options.project || '';
      if (projectName) {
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
          const joinUrl = `https://app.audiencemeter.pro/s/${session.pin}`;
          console.log();
          p.note(joinUrl, 'Join URL');

          // Print QR code in terminal
          console.log();
          await new Promise<void>((resolve) => {
            qrcode.generate(joinUrl, { small: true }, (code: string) => {
              console.log(code);
              resolve();
            });
          });
        }

        p.outro('Share the PIN, URL, or QR code with your audience!');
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
