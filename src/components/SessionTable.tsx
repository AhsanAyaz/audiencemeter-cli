import { Table, Box } from 'terminui/jsx';
import { fillConstraint, lengthConstraint } from 'terminui';
import { BRAND_COLORS } from '../lib/theme.js';
import { maskPin } from '../lib/pin-mask.js';

export interface SessionRow {
  readonly name: string;
  readonly pin: string;
  readonly status: string;
  readonly date: string;
  readonly duration: string;
  readonly participants: string;
}

export interface SessionTableProps {
  readonly sessions: readonly SessionRow[];
  readonly total: number;
}

export function SessionTable({ sessions, total }: SessionTableProps) {
  const widths = [
    fillConstraint(1),       // Name -- takes remaining space
    lengthConstraint(7),     // PIN
    lengthConstraint(10),    // Status
    lengthConstraint(12),    // Date
    lengthConstraint(10),    // Duration
    lengthConstraint(6),     // Ppl
  ];

  const header = ['Name', 'PIN', 'Status', 'Date', 'Duration', 'Ppl'];

  const rows = sessions.map((s) => [
    s.name,
    maskPin(s.pin),
    s.status,
    s.date,
    s.duration,
    s.participants,
  ]);

  return (
    <Box
      border
      borderType="rounded"
      fg={BRAND_COLORS.dimCyan}
      title={` Sessions (${sessions.length} of ${total}) `}
    >
      <Table
        widths={widths}
        header={header}
        rows={rows}
        fg={BRAND_COLORS.cyan}
        columnSpacing={1}
      />
    </Box>
  );
}
