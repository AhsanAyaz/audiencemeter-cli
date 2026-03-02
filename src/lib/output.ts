import Table from 'cli-table3';

interface SessionSummary {
  id?: string;
  name: string;
  pin: string;
  date?: string | Date;
  durationMinutes?: number;
  projectId?: string;
  createdAt?: string | Date;
  [key: string]: unknown;
}

interface SessionDetail extends SessionSummary {
  userId?: string;
  questions?: Array<{ id: string; type: string; label: string; configuration?: unknown }>;
  links?: Array<{ id: string; label: string; url: string; icon?: string }>;
}

export function formatSessionTable(sessions: SessionSummary[]): string {
  const table = new Table({
    head: ['Name', 'PIN', 'Date', 'Duration', 'Status'],
    style: { head: ['cyan'] },
  });

  for (const session of sessions) {
    const date = session.date
      ? new Date(session.date).toLocaleDateString()
      : session.createdAt
        ? new Date(session.createdAt).toLocaleDateString()
        : '--';

    const duration = session.durationMinutes
      ? `${session.durationMinutes}min`
      : '--';

    const status = getSessionStatus(session);

    table.push([session.name, session.pin, date, duration, status]);
  }

  return table.toString();
}

export function formatSessionDetail(session: SessionDetail): string {
  const lines: string[] = [];

  lines.push(`Name:       ${session.name}`);
  lines.push(`PIN:        ${session.pin}`);

  const date = session.date
    ? new Date(session.date).toLocaleString()
    : session.createdAt
      ? new Date(session.createdAt).toLocaleString()
      : '--';
  lines.push(`Date:       ${date}`);

  lines.push(
    `Duration:   ${session.durationMinutes ? `${session.durationMinutes} minutes` : '--'}`
  );

  lines.push(`Status:     ${getSessionStatus(session)}`);

  if (session.id) {
    lines.push(`ID:         ${session.id}`);
  }

  if (session.questions && session.questions.length > 0) {
    lines.push('');
    lines.push('Questions:');
    for (const q of session.questions) {
      lines.push(`  - [${q.type}] ${q.label}`);
    }
  }

  if (session.links && session.links.length > 0) {
    lines.push('');
    lines.push('Links:');
    for (const link of session.links) {
      lines.push(`  - ${link.label}: ${link.url}`);
    }
  }

  return lines.join('\n');
}

export function formatJson(data: unknown): string {
  return JSON.stringify(data, null, 2);
}

function getSessionStatus(session: SessionSummary): string {
  const sessionDate = session.date
    ? new Date(session.date)
    : session.createdAt
      ? new Date(session.createdAt)
      : null;

  if (!sessionDate) return 'unknown';

  const now = new Date();
  const durationMs = (session.durationMinutes || 60) * 60 * 1000;
  const endTime = new Date(sessionDate.getTime() + durationMs);

  if (now < sessionDate) return 'upcoming';
  if (now >= sessionDate && now <= endTime) return 'live';
  return 'ended';
}
