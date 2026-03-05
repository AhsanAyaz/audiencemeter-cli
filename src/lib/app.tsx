import { createTerminal, terminalResize, createListState } from 'terminui';
import type { Terminal, ListState } from 'terminui';
import { VStack, Box, List, Text, terminalDrawJsx } from 'terminui/jsx';
import type { JsxNode } from 'terminui/jsx-runtime';
import { createNodeBackend } from './node-backend.js';
import { setupKeyboardInput, enterFullScreen, exitFullScreen, type KeypressInfo } from './input.js';
import { createApiClient, initApiClient, getUserIdFromToken, getUserEmailFromToken, isTokenExpired } from './api-client.js';
import { Dashboard } from '../components/Dashboard.js';
import {
  SessionDetail,
  type SessionDetailSession,
  type SessionDetailMetrics,
  type TimelineBucket,
} from '../components/SessionDetail.js';
import { ShortcutBar } from '../components/ShortcutBar.js';
import type { SessionRow } from '../components/SessionTable.js';
import { BRAND_COLORS, icon } from './theme.js';
import { maskPin, togglePrivacyMode, getPrivacyMode } from './pin-mask.js';
import { fillConstraint, lengthConstraint, createStyle, Modifier } from 'terminui';

// ── Types ────────────────────────────────────────────────────────────

interface SessionSummary {
  id?: string;
  name: string;
  pin: string;
  date?: string | Date;
  durationMinutes?: number;
  createdAt?: string | Date;
  [key: string]: unknown;
}

interface SessionsResponse {
  data: SessionSummary[];
  total: number;
  page: number;
  take: number;
}

interface Metrics {
  totalParticipants?: number;
  engagementRate?: number;
  feedbackCompletionRate?: number;
  [key: string]: unknown;
}

interface AppState {
  selectedTab: number;
  sessions: SessionRow[];
  rawSessions: SessionSummary[];
  total: number;
  stats: {
    totalSessions: number;
    totalParticipants: number;
    avgEngagement: number;
  };
  selectedIndex: number;
  authEmail: string | null;
  authExpired: boolean;
  showingSession: string | null;
  running: boolean;
  loading: boolean;
  error: string | null;
}

// ── Helpers ──────────────────────────────────────────────────────────

function getSessionStatus(session: SessionSummary): string {
  const sessionDate = session.date
    ? new Date(session.date as string)
    : session.createdAt
      ? new Date(session.createdAt as string)
      : null;

  if (!sessionDate) return 'unknown';

  const now = new Date();
  const durationMs = (session.durationMinutes || 60) * 60 * 1000;
  const endTime = new Date(sessionDate.getTime() + durationMs);

  if (now < sessionDate) return 'upcoming';
  if (now >= sessionDate && now <= endTime) return 'live';
  return 'ended';
}

function statusDisplay(status: string): string {
  switch (status) {
    case 'live': return `${icon.live} live`;
    case 'ended': return `${icon.ended} ended`;
    case 'upcoming': return `${icon.upcoming} soon`;
    default: return status;
  }
}

function toSessionRows(sessions: SessionSummary[]): SessionRow[] {
  return sessions.map((session) => {
    const date = session.date
      ? new Date(session.date as string).toLocaleDateString()
      : session.createdAt
        ? new Date(session.createdAt as string).toLocaleDateString()
        : '--';

    const duration = session.durationMinutes
      ? `${session.durationMinutes}min`
      : '--';

    const status = getSessionStatus(session);

    const raw = session as Record<string, unknown>;
    const count = (raw._count as Record<string, unknown> | undefined)?.attendees
      ?? raw.participantCount
      ?? '--';

    return {
      name: session.name || '--',
      pin: session.pin || '--',
      status: statusDisplay(status),
      date,
      duration,
      participants: String(count),
    };
  });
}

// ── Render helpers ───────────────────────────────────────────────────

function renderDashboard(terminal: Terminal, state: AppState): void {
  terminalDrawJsx(terminal, (
    <Dashboard
      selectedTab={state.selectedTab}
      sessions={state.sessions}
      stats={state.stats}
      selectedIndex={state.selectedIndex}
      authEmail={state.authEmail}
      authExpired={state.authExpired}
      loading={state.loading}
      error={state.error}
      privacyMode={getPrivacyMode()}
    />
  ));
}

function renderSessionDetail(
  terminal: Terminal,
  session: SessionDetailSession,
  metrics: SessionDetailMetrics | null,
  timeline: readonly TimelineBucket[],
  analysis: Record<string, unknown> | null,
  status: string,
): void {
  const privacyOn = getPrivacyMode();
  const detailShortcuts = [
    { key: 'q', label: 'back' },
    { key: 'p', label: privacyOn ? 'privacy on' : 'privacy', active: privacyOn },
  ];

  terminalDrawJsx(terminal, (
    <VStack constraints={[fillConstraint(1), lengthConstraint(1)]}>
      <SessionDetail
        session={session}
        metrics={metrics}
        timeline={timeline}
        analysis={analysis}
        status={status}
      />
      <ShortcutBar shortcuts={detailShortcuts} />
    </VStack>
  ));
}

function renderInteractiveList(
  terminal: Terminal,
  sessionRows: readonly SessionRow[],
  total: number,
  selectedIndex: number,
): void {
  const listItems = sessionRows.map((s) =>
    `${icon.session} ${s.name.padEnd(30).slice(0, 30)}  ${maskPin(s.pin)}  ${s.status.padEnd(10).slice(0, 10)}  ${s.date}`
  );

  const listState: ListState = createListState();
  listState.selected = selectedIndex;

  terminalDrawJsx(terminal, (
    <VStack constraints={[lengthConstraint(1), fillConstraint(1), lengthConstraint(1)]}>
      <Text bold fg={BRAND_COLORS.purple} align="center">{`Sessions (${sessionRows.length} of ${total})`}</Text>
      <Box border borderType="rounded" fg={BRAND_COLORS.dimCyan}>
        <List
          items={listItems}
          state={listState}
          fg={BRAND_COLORS.cyan}
          highlightStyle={createStyle({ fg: BRAND_COLORS.purple, addModifier: Modifier.BOLD })}
        />
      </Box>
      <ShortcutBar shortcuts={[
        { key: 'j/k', label: 'navigate' },
        { key: 'Enter', label: 'view' },
        { key: 'p', label: getPrivacyMode() ? 'privacy on' : 'privacy', active: getPrivacyMode() },
        { key: 'q', label: 'quit' },
      ]} />
    </VStack>
  ));
}

// ── Session Detail Fetching ──────────────────────────────────────────

async function fetchSessionDetail(sessionId: string): Promise<{
  session: SessionDetailSession;
  metrics: SessionDetailMetrics | null;
  timeline: TimelineBucket[];
  analysis: Record<string, unknown> | null;
  status: string;
}> {
  const client = createApiClient();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId);
  const path = !isUuid
    ? `/sessions/by-pin/${sessionId}`
    : `/sessions/${sessionId}`;

  const session = await client.get<SessionSummary>(path);

  let metrics: Metrics | null = null;
  let timeline: TimelineBucket[] = [];
  let analysis: Record<string, unknown> | null = null;

  if (session.id) {
    const results = await Promise.allSettled([
      client.get<Metrics>(`/sessions/${session.id}/metrics`),
      client.get<TimelineBucket[]>(`/sessions/${session.id}/sentiment-timeline`),
      client.get<Record<string, unknown>>(`/sessions/${session.id}/analysis`),
    ]);

    if (results[0]!.status === 'fulfilled') metrics = results[0]!.value;
    if (results[1]!.status === 'fulfilled') timeline = results[1]!.value || [];
    if (results[2]!.status === 'fulfilled') analysis = results[2]!.value;
  }

  const status = getSessionStatus(session);

  return {
    session: {
      id: session.id,
      name: session.name,
      pin: session.pin,
      date: session.date ? String(session.date) : undefined,
      durationMinutes: session.durationMinutes,
      createdAt: session.createdAt ? String(session.createdAt) : undefined,
      questions: (session as Record<string, unknown>).questions as SessionDetailSession['questions'],
      links: (session as Record<string, unknown>).links as SessionDetailSession['links'],
    },
    metrics: metrics ? {
      totalParticipants: metrics.totalParticipants,
      engagementRate: metrics.engagementRate,
      feedbackCompletionRate: metrics.feedbackCompletionRate,
    } : null,
    timeline,
    analysis,
    status,
  };
}

// ── Dashboard ────────────────────────────────────────────────────────

export async function startDashboard(): Promise<void> {
  // Check authentication
  let userId: string;
  try {
    userId = getUserIdFromToken();
  } catch {
    console.error('Not authenticated. Run: audiencemeter login');
    process.exit(1);
    return; // TypeScript needs this after process.exit
  }

  let authEmail: string | null = null;
  try {
    authEmail = getUserEmailFromToken();
  } catch {
    authEmail = null;
  }

  // Enter full screen
  enterFullScreen();

  const backend = createNodeBackend();
  const terminal = createTerminal(backend);

  // Check if token is expired before showing status
  let authExpired = false;
  try {
    const token = (await import('./config.js')).getAuthToken();
    authExpired = isTokenExpired(token);
  } catch {
    // no token at all
  }

  // Initialize state
  const state: AppState = {
    selectedTab: 0,
    sessions: [],
    rawSessions: [],
    total: 0,
    stats: { totalSessions: 0, totalParticipants: 0, avgEngagement: 0 },
    selectedIndex: 0,
    authEmail: authExpired ? null : authEmail,
    authExpired,
    showingSession: null,
    running: true,
    loading: true,
    error: null,
  };

  // Initial render with empty state (non-blocking)
  renderDashboard(terminal, state);

  // Session detail state
  let detailData: Awaited<ReturnType<typeof fetchSessionDetail>> | null = null;

  // Re-render helper
  const rerender = () => {
    if (state.showingSession && detailData) {
      renderSessionDetail(
        terminal,
        detailData.session,
        detailData.metrics,
        detailData.timeline,
        detailData.analysis,
        detailData.status,
      );
    } else {
      renderDashboard(terminal, state);
    }
  };

  // Setup keyboard input
  const cleanupInput = setupKeyboardInput(async (key: KeypressInfo) => {
    if (!state.running) return;

    // Ctrl+C always exits
    if (key.ctrl && key.name === 'c') {
      state.running = false;
      cleanupInput();
      exitFullScreen();
      process.exit(0);
      return;
    }

    // Showing session detail
    if (state.showingSession) {
      if (key.name === 'p') {
        togglePrivacyMode();
        rerender();
        return;
      }
      if (key.name === 'escape' || key.name === 'q') {
        state.showingSession = null;
        detailData = null;
        rerender();
      }
      return;
    }

    // Tab switching
    if (key.name === 'tab') {
      state.selectedTab = (state.selectedTab + 1) % 4;
      state.selectedIndex = 0;
      rerender();
      return;
    }

    // Number keys for tab selection
    if (['1', '2', '3', '4'].includes(key.name)) {
      state.selectedTab = parseInt(key.name, 10) - 1;
      state.selectedIndex = 0;
      rerender();
      return;
    }

    // Navigation (j/k/up/down)
    const itemCount = state.selectedTab === 0
      ? Math.min(state.sessions.length, 5)
      : state.sessions.length;

    if (itemCount > 0) {
      if (key.name === 'j' || key.name === 'down') {
        state.selectedIndex = (state.selectedIndex + 1) % itemCount;
        rerender();
        return;
      }

      if (key.name === 'k' || key.name === 'up') {
        state.selectedIndex = (state.selectedIndex - 1 + itemCount) % itemCount;
        rerender();
        return;
      }
    }

    // Enter key -- action depends on tab
    if (key.name === 'return') {
      if (state.selectedTab === 0 || state.selectedTab === 1) {
        // Dashboard or Sessions tab -- drill into session detail
        const rawSession = state.rawSessions[state.selectedIndex];
        if (rawSession) {
          const sessionId = rawSession.id || rawSession.pin;
          if (sessionId) {
            state.showingSession = sessionId;
            try {
              detailData = await fetchSessionDetail(sessionId);
            } catch {
              detailData = {
                session: {
                  name: rawSession.name,
                  pin: rawSession.pin,
                  date: rawSession.date ? String(rawSession.date) : undefined,
                  durationMinutes: rawSession.durationMinutes,
                  createdAt: rawSession.createdAt ? String(rawSession.createdAt) : undefined,
                },
                metrics: null,
                timeline: [],
                analysis: null,
                status: getSessionStatus(rawSession),
              };
            }
            rerender();
          }
        }
        return;
      }

      if (state.selectedTab === 2) {
        // Create tab -- exit full screen, run create flow, then exit
        state.running = false;
        cleanupInput();
        exitFullScreen();

        try {
          const { createCommand } = await import('../commands/create.js');
          await createCommand.parseAsync(['node', 'audiencemeter'], { from: 'node' });
        } catch {
          // Command may throw on cancel
        }
        return;
      }

      if (state.selectedTab === 3) {
        // Auth tab -- exit full screen, run auth flow, then exit
        state.running = false;
        cleanupInput();
        exitFullScreen();

        try {
          const { authCommand } = await import('../commands/auth.js');
          const action = (state.authEmail && !state.authExpired) ? 'whoami' : 'login';
          await authCommand.parseAsync(['node', 'audiencemeter', action], { from: 'node' });
        } catch {
          // Command may throw on cancel
        }
        return;
      }
    }

    // Toggle PIN visibility
    if (key.name === 'p') {
      togglePrivacyMode();
      state.sessions = toSessionRows(state.rawSessions);
      rerender();
      return;
    }

    // Quit
    if (key.name === 'q' || key.name === 'escape') {
      state.running = false;
      cleanupInput();
      exitFullScreen();
      return;
    }
  });

  // Listen for terminal resize
  const onResize = () => {
    terminalResize(terminal, backend.size());
    rerender();
  };
  process.stdout.on('resize', onResize);

  // Fetch sessions asynchronously (non-blocking, with token auto-refresh)
  (async () => {
    try {
      const client = await initApiClient();

      // If token was refreshed, update auth display
      if (state.authExpired) {
        state.authExpired = false;
        state.authEmail = getUserEmailFromToken();
        state.error = null;
      }

      const queryParams = new URLSearchParams();
      queryParams.set('take', '50');
      queryParams.set('sort', 'createdAt');
      queryParams.set('order', 'desc');

      const response = await client.get<SessionsResponse | SessionSummary[]>(
        `/users/${userId}/sessions?${queryParams.toString()}`
      );

      const sessions: SessionSummary[] = Array.isArray(response)
        ? response
        : response?.data || [];
      const total = Array.isArray(response)
        ? sessions.length
        : response?.total || sessions.length;

      state.rawSessions = sessions;
      state.sessions = toSessionRows(sessions);
      state.total = total;

      // Calculate stats
      let totalParticipants = 0;
      for (const s of sessions) {
        const raw = s as Record<string, unknown>;
        const count = (raw._count as Record<string, unknown> | undefined)?.attendees
          ?? raw.participantCount
          ?? 0;
        totalParticipants += Number(count) || 0;
      }

      state.stats = {
        totalSessions: total,
        totalParticipants,
        avgEngagement: 0,
      };

      state.loading = false;
      rerender();
    } catch (err) {
      state.loading = false;
      const msg = err instanceof Error ? err.message : 'Failed to load sessions';
      if (msg.includes('expired') || msg.includes('Not authenticated')) {
        state.authExpired = true;
        state.authEmail = null;
        state.error = 'Session expired. Go to Auth tab and press Enter to re-login.';
      } else {
        state.error = msg;
      }
      rerender();
    }
  })();

  // Wait until the user quits
  return new Promise<void>((resolve) => {
    const check = setInterval(() => {
      if (!state.running) {
        clearInterval(check);
        process.stdout.removeListener('resize', onResize);
        resolve();
      }
    }, 100);
  });
}

// ── Interactive List ─────────────────────────────────────────────────

export async function startInteractiveList(
  sessionRows: SessionRow[],
  rawSessions: SessionSummary[],
  total: number,
): Promise<void> {
  enterFullScreen();

  const backend = createNodeBackend();
  const terminal = createTerminal(backend);

  let selectedIndex = 0;
  let running = true;
  let showingDetail = false;
  let detailData: Awaited<ReturnType<typeof fetchSessionDetail>> | null = null;

  const rerender = () => {
    if (showingDetail && detailData) {
      renderSessionDetail(
        terminal,
        detailData.session,
        detailData.metrics,
        detailData.timeline,
        detailData.analysis,
        detailData.status,
      );
    } else {
      renderInteractiveList(terminal, sessionRows, total, selectedIndex);
    }
  };

  rerender();

  const cleanupInput = setupKeyboardInput(async (key: KeypressInfo) => {
    if (!running) return;

    if (key.ctrl && key.name === 'c') {
      running = false;
      cleanupInput();
      exitFullScreen();
      process.exit(0);
      return;
    }

    // Showing detail
    if (showingDetail) {
      if (key.name === 'p') {
        togglePrivacyMode();
        rerender();
        return;
      }
      if (key.name === 'escape' || key.name === 'q') {
        showingDetail = false;
        detailData = null;
        rerender();
      }
      return;
    }

    // Navigation
    if (sessionRows.length > 0) {
      if (key.name === 'j' || key.name === 'down') {
        selectedIndex = (selectedIndex + 1) % sessionRows.length;
        rerender();
        return;
      }

      if (key.name === 'k' || key.name === 'up') {
        selectedIndex = (selectedIndex - 1 + sessionRows.length) % sessionRows.length;
        rerender();
        return;
      }
    }

    // Enter -- drill into session detail
    if (key.name === 'return' && sessionRows.length > 0) {
      const rawSession = rawSessions[selectedIndex];
      if (rawSession) {
        const sessionId = rawSession.id || rawSession.pin;
        if (sessionId) {
          showingDetail = true;
          try {
            detailData = await fetchSessionDetail(sessionId);
          } catch {
            detailData = {
              session: {
                name: rawSession.name,
                pin: rawSession.pin,
                date: rawSession.date ? String(rawSession.date) : undefined,
                durationMinutes: rawSession.durationMinutes,
                createdAt: rawSession.createdAt ? String(rawSession.createdAt) : undefined,
              },
              metrics: null,
              timeline: [],
              analysis: null,
              status: getSessionStatus(rawSession),
            };
          }
          rerender();
        }
      }
      return;
    }

    // Toggle PIN visibility
    if (key.name === 'p') {
      togglePrivacyMode();
      rerender();
      return;
    }

    // Quit
    if (key.name === 'q' || key.name === 'escape') {
      running = false;
      cleanupInput();
      exitFullScreen();
      return;
    }
  });

  // Listen for terminal resize
  const onResize = () => {
    terminalResize(terminal, backend.size());
    rerender();
  };
  process.stdout.on('resize', onResize);

  return new Promise<void>((resolve) => {
    const check = setInterval(() => {
      if (!running) {
        clearInterval(check);
        process.stdout.removeListener('resize', onResize);
        resolve();
      }
    }, 100);
  });
}
