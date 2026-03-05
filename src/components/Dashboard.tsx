import { VStack, HStack, Box, Text, List, Gauge } from 'terminui/jsx';
import { fillConstraint, lengthConstraint, createListState, createStyle, Modifier } from 'terminui';
import type { ListState } from 'terminui';
import { BRAND_COLORS, icon } from '../lib/theme.js';
import { Header } from './Header.js';
import { TabBar } from './TabBar.js';
import { ShortcutBar } from './ShortcutBar.js';
import { SessionTable, type SessionRow } from './SessionTable.js';
import { maskPin } from '../lib/pin-mask.js';

export interface DashboardProps {
  readonly selectedTab: number;
  readonly sessions: readonly SessionRow[];
  readonly stats: {
    readonly totalSessions: number;
    readonly totalParticipants: number;
    readonly avgEngagement: number;
  };
  readonly selectedIndex: number;
  readonly authEmail: string | null;
  readonly authExpired?: boolean;
  readonly loading?: boolean;
  readonly error?: string | null;
  readonly privacyMode?: boolean;
}

const TAB_TITLES = ['Dashboard', 'Sessions', 'Create', 'Auth'] as const;

function getShortcuts(privacyMode: boolean) {
  return [
    { key: '1-4', label: 'tab' },
    { key: 'j/k', label: 'navigate' },
    { key: 'Enter', label: 'select' },
    { key: 'p', label: privacyMode ? 'privacy on' : 'privacy', active: privacyMode },
    { key: 'q', label: 'quit' },
  ];
}

function DashboardTab({ sessions, stats, selectedIndex, loading }: {
  sessions: readonly SessionRow[];
  stats: DashboardProps['stats'];
  selectedIndex: number;
  loading?: boolean;
}) {
  const recent = sessions.slice(0, 5);
  const listItems = recent.length > 0
    ? recent.map((s) => `${icon.session} ${s.name}  ${maskPin(s.pin)}  ${s.status}`)
    : [loading ? 'Loading sessions...' : 'No sessions yet. Press Tab to go to Create.'];

  const listState: ListState = createListState();
  listState.selected = recent.length > 0 ? selectedIndex : undefined;

  return (
    <HStack constraints={[fillConstraint(2), fillConstraint(1)]}>
      <Box border borderType="rounded" fg={BRAND_COLORS.dimCyan} title=" Recent Sessions ">
        <List
          items={listItems}
          state={listState}
          fg={BRAND_COLORS.cyan}
          highlightStyle={createStyle({ fg: BRAND_COLORS.purple, addModifier: Modifier.BOLD })}
        />
      </Box>
      <VStack constraints={[lengthConstraint(3), lengthConstraint(3), fillConstraint(1)]}>
        <Box border borderType="rounded" fg={BRAND_COLORS.dimCyan} title=" Sessions ">
          <Text bold fg={BRAND_COLORS.white} align="center">{String(stats.totalSessions)}</Text>
        </Box>
        <Box border borderType="rounded" fg={BRAND_COLORS.dimCyan} title=" Participants ">
          <Text bold fg={BRAND_COLORS.white} align="center">{String(stats.totalParticipants)}</Text>
        </Box>
        <Box border borderType="rounded" fg={BRAND_COLORS.dimCyan} title=" Engagement ">
          <Gauge
            percent={stats.avgEngagement}
            fg={BRAND_COLORS.green}
          />
        </Box>
      </VStack>
    </HStack>
  );
}

function SessionsTab({ sessions, selectedIndex, loading }: {
  sessions: readonly SessionRow[];
  selectedIndex: number;
  loading?: boolean;
}) {
  if (sessions.length === 0) {
    return (
      <Box border borderType="rounded" fg={BRAND_COLORS.dimCyan}>
        <Text fg={BRAND_COLORS.dim}>{loading ? 'Loading sessions...' : 'No sessions found. Create one with the Create tab.'}</Text>
      </Box>
    );
  }

  const listItems = sessions.map((s) =>
    `${icon.session} ${s.name.padEnd(30).slice(0, 30)}  ${maskPin(s.pin)}  ${s.status.padEnd(10).slice(0, 10)}  ${s.date}`
  );

  const listState: ListState = createListState();
  listState.selected = selectedIndex;

  return (
    <Box border borderType="rounded" fg={BRAND_COLORS.dimCyan} title={` Sessions (${sessions.length}) `}>
      <List
        items={listItems}
        state={listState}
        fg={BRAND_COLORS.cyan}
        highlightStyle={createStyle({ fg: BRAND_COLORS.purple, addModifier: Modifier.BOLD })}
      />
    </Box>
  );
}

function CreateTab() {
  return (
    <Box border borderType="rounded" fg={BRAND_COLORS.dimCyan} title=" Create Session ">
      <Text fg={BRAND_COLORS.white}>{`  Press Enter to create a new session`}</Text>
    </Box>
  );
}

function AuthTab({ authEmail, authExpired }: { authEmail: string | null; authExpired?: boolean }) {
  if (authExpired) {
    return (
      <Box border borderType="rounded" title=" Authentication ">
        <Text fg={BRAND_COLORS.yellow}>{`  ${icon.cross} Session expired. Press Enter to re-login.`}</Text>
      </Box>
    );
  }

  return (
    <Box border borderType="rounded" title=" Authentication ">
      <Text fg={authEmail ? BRAND_COLORS.green : BRAND_COLORS.yellow}>
        {authEmail
          ? `  ${icon.check} Logged in as ${authEmail}`
          : `  ${icon.cross} Not logged in. Press Enter to login.`}
      </Text>
    </Box>
  );
}

export function Dashboard({ selectedTab, sessions, stats, selectedIndex, authEmail, authExpired, loading, error, privacyMode = false }: DashboardProps) {
  let content;
  switch (selectedTab) {
    case 0:
      content = <DashboardTab sessions={sessions} stats={stats} selectedIndex={selectedIndex} loading={loading} />;
      break;
    case 1:
      content = <SessionsTab sessions={sessions} selectedIndex={selectedIndex} loading={loading} />;
      break;
    case 2:
      content = <CreateTab />;
      break;
    case 3:
      content = <AuthTab authEmail={authEmail} authExpired={authExpired} />;
      break;
    default:
      content = <DashboardTab sessions={sessions} stats={stats} selectedIndex={selectedIndex} />;
  }

  if (error) {
    return (
      <VStack constraints={[lengthConstraint(1), lengthConstraint(3), lengthConstraint(1), fillConstraint(1), lengthConstraint(1)]}>
        <Header />
        <TabBar titles={[...TAB_TITLES]} selected={selectedTab} />
        <Text fg={BRAND_COLORS.yellow} align="center">{`${icon.cross} ${error}`}</Text>
        {content}
        <ShortcutBar shortcuts={getShortcuts(privacyMode)} />
      </VStack>
    );
  }

  return (
    <VStack constraints={[lengthConstraint(1), lengthConstraint(3), fillConstraint(1), lengthConstraint(1)]}>
      <Header />
      <TabBar titles={[...TAB_TITLES]} selected={selectedTab} />
      {content}
      <ShortcutBar shortcuts={getShortcuts(privacyMode)} />
    </VStack>
  );
}
