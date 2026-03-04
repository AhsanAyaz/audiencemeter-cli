import {
  createTestBackendState,
  createTestBackend,
  testBackendCellAt,
  createTerminal,
  terminalDraw,
  createGauge,
  createLineGauge,
  createSparkline,
  createTable,
  createTableCell,
  createRow,
  createBarChart,
  createBar,
  createBarGroup,
  createTitle,
  createStyle,
  blockBordered,
  rawText,
  styleFg,
  lengthConstraint,
  fillConstraint,
  renderGauge,
  renderLineGauge,
  renderSparkline,
  renderTable,
  renderBarChart,
  frameRenderWidget,
  type Constraint,
} from 'terminui';

// ─── ANSI Color Conversion ─────────────────────────────────────────

type CellColor = { type: string; r?: number; g?: number; b?: number; index?: number };

const NAMED_FG: Record<string, string> = {
  black: '30', red: '31', green: '32', yellow: '33', blue: '34',
  magenta: '35', cyan: '36', gray: '37', white: '97',
  'dark-gray': '90', 'light-red': '91', 'light-green': '92',
  'light-yellow': '93', 'light-blue': '94', 'light-magenta': '95', 'light-cyan': '96',
};
const NAMED_BG: Record<string, string> = {
  black: '40', red: '41', green: '42', yellow: '43', blue: '44',
  magenta: '45', cyan: '46', gray: '47', white: '107',
  'dark-gray': '100', 'light-red': '101', 'light-green': '102',
  'light-yellow': '103', 'light-blue': '104', 'light-magenta': '105', 'light-cyan': '106',
};

function fgAnsi(c: CellColor | undefined): string {
  if (!c || c.type === 'reset') return '';
  if (c.type === 'rgb') return `\x1b[38;2;${c.r};${c.g};${c.b}m`;
  if (c.type === 'indexed') return `\x1b[38;5;${c.index}m`;
  return NAMED_FG[c.type] ? `\x1b[${NAMED_FG[c.type]}m` : '';
}

function bgAnsi(c: CellColor | undefined): string {
  if (!c || c.type === 'reset') return '';
  if (c.type === 'rgb') return `\x1b[48;2;${c.r};${c.g};${c.b}m`;
  if (c.type === 'indexed') return `\x1b[48;5;${c.index}m`;
  return NAMED_BG[c.type] ? `\x1b[${NAMED_BG[c.type]}m` : '';
}

function modAnsi(mod: number | undefined): string {
  if (!mod) return '';
  let s = '';
  if (mod & 1) s += '\x1b[1m';   // Bold
  if (mod & 2) s += '\x1b[2m';   // Dim
  if (mod & 4) s += '\x1b[3m';   // Italic
  if (mod & 8) s += '\x1b[4m';   // Underline
  if (mod & 64) s += '\x1b[7m';  // Reversed
  return s;
}

const RESET = '\x1b[0m';

// ─── Render Pipeline ────────────────────────────────────────────────

function renderToString(
  width: number,
  height: number,
  drawFn: Parameters<typeof terminalDraw>[1]
): string {
  const state = createTestBackendState(width, height);
  const backend = createTestBackend(state);
  const terminal = createTerminal(backend);
  terminalDraw(terminal, drawFn);

  const lines: string[] = [];
  for (let y = 0; y < height; y++) {
    let line = '';
    let hasStyle = false;
    for (let x = 0; x < width; x++) {
      const cell = testBackendCellAt(state, x, y) as {
        symbol: string; fg?: CellColor; bg?: CellColor; modifier?: number;
      } | undefined;
      if (!cell) {
        if (hasStyle) { line += RESET; hasStyle = false; }
        line += ' ';
        continue;
      }
      const style = fgAnsi(cell.fg) + bgAnsi(cell.bg) + modAnsi(cell.modifier);
      if (style) {
        if (hasStyle) line += RESET;
        line += style + cell.symbol;
        hasStyle = true;
      } else {
        if (hasStyle) { line += RESET; hasStyle = false; }
        line += cell.symbol;
      }
    }
    if (hasStyle) line += RESET;
    lines.push(line.trimEnd());
  }
  // Trim trailing empty lines
  while (lines.length > 0 && stripAnsi(lines[lines.length - 1]!).trim() === '') {
    lines.pop();
  }
  return lines.join('\n');
}

function getTermWidth(): number {
  return Math.min(process.stdout.columns || 80, 120);
}

// ─── Brand Colors ───────────────────────────────────────────────────

const CYAN = { type: 'rgb' as const, r: 80, g: 220, b: 220 };
const GREEN = { type: 'rgb' as const, r: 80, g: 220, b: 120 };
const DIM_CYAN = { type: 'rgb' as const, r: 60, g: 160, b: 170 };

// ─── Table ──────────────────────────────────────────────────────────

interface TableColumn {
  header: string;
  width?: number;
  fill?: boolean;
}

export function tuiTable(
  columns: TableColumn[],
  rows: string[][],
  title?: string
): string {
  const termW = getTermWidth();

  const widths: Constraint[] = columns.map((col) => {
    if (col.fill) return fillConstraint(1);
    return lengthConstraint(col.width || 15);
  });

  // Styled header row
  const headerStyle = styleFg(createStyle(), CYAN);
  const headerRow = createRow(
    columns.map((c) => createTableCell(rawText(c.header), headerStyle))
  );

  const dataRows = rows.map((r) => createRow(r));

  const tableHeight = rows.length + (title ? 4 : 2);

  const borderStyle = styleFg(createStyle(), DIM_CYAN);

  const table = createTable(dataRows, widths, {
    header: headerRow,
    columnSpacing: 1,
    ...(title
      ? {
          block: blockBordered({
            titles: [createTitle(` ${title} `)],
            style: borderStyle,
            borderType: 'rounded',
          }),
        }
      : {}),
  });

  return renderToString(termW, tableHeight, (frame) => {
    frameRenderWidget(frame, renderTable(table), frame.area);
  });
}

// ─── Gauge ──────────────────────────────────────────────────────────

export function tuiGauge(
  ratio: number,
  title: string,
  width?: number
): string {
  const w = width || Math.min(getTermWidth(), 50);
  const borderStyle = styleFg(createStyle(), DIM_CYAN);
  const gaugeColor = ratio >= 0.7 ? GREEN : ratio >= 0.4 ? CYAN : { type: 'rgb' as const, r: 255, g: 160, b: 60 };

  return renderToString(w, 3, (frame) => {
    const gauge = createGauge({
      ratio: Math.max(0, Math.min(1, ratio)),
      useUnicode: true,
      gaugeStyle: styleFg(createStyle(), gaugeColor),
      block: blockBordered({
        titles: [createTitle(` ${title} `)],
        style: borderStyle,
        borderType: 'rounded',
      }),
    });
    frameRenderWidget(frame, renderGauge(gauge), frame.area);
  });
}

export function tuiLineGauge(
  ratio: number,
  title: string,
  width?: number
): string {
  const w = width || Math.min(getTermWidth(), 50);
  const borderStyle = styleFg(createStyle(), DIM_CYAN);

  return renderToString(w, 3, (frame) => {
    const gauge = createLineGauge({
      ratio: Math.max(0, Math.min(1, ratio)),
      style: styleFg(createStyle(), GREEN),
      block: blockBordered({
        titles: [createTitle(` ${title} `)],
        style: borderStyle,
        borderType: 'rounded',
      }),
    });
    frameRenderWidget(frame, renderLineGauge(gauge), frame.area);
  });
}

// ─── Sparkline ──────────────────────────────────────────────────────

export function tuiSparkline(
  data: number[],
  title: string,
  width?: number,
  height?: number
): string {
  const w = width || Math.min(getTermWidth(), 60);
  const h = height || 5;
  const borderStyle = styleFg(createStyle(), DIM_CYAN);

  return renderToString(w, h, (frame) => {
    const sparkline = createSparkline(data, {
      style: styleFg(createStyle(), GREEN),
      block: blockBordered({
        titles: [createTitle(` ${title} `)],
        style: borderStyle,
        borderType: 'rounded',
      }),
    });
    frameRenderWidget(frame, renderSparkline(sparkline), frame.area);
  });
}

// ─── Bar Chart ──────────────────────────────────────────────────────

export function tuiBarChart(
  data: Array<{ label: string; value: number }>,
  title: string,
  width?: number,
  height?: number
): string {
  const w = width || Math.min(getTermWidth(), 60);
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const h = height || Math.max(8, maxVal + 4);
  const borderStyle = styleFg(createStyle(), DIM_CYAN);

  const groups = data.map((d) =>
    createBarGroup([createBar(d.value)], d.label)
  );
  return renderToString(w, h, (frame) => {
    const chart = createBarChart(groups, {
      barStyle: styleFg(createStyle(), CYAN),
      labelStyle: styleFg(createStyle(), DIM_CYAN),
      block: blockBordered({
        titles: [createTitle(` ${title} `)],
        style: borderStyle,
        borderType: 'rounded',
      }),
    });
    frameRenderWidget(frame, renderBarChart(chart), frame.area);
  });
}

// ─── Key-Value Display ──────────────────────────────────────────────

export function tuiKeyValue(pairs: Array<[string, string]>): string {
  const maxKeyLen = Math.max(...pairs.map(([k]) => k.length));
  return pairs
    .map(([key, value]) => {
      const padded = key.padEnd(maxKeyLen);
      return `  \x1b[2m${padded}\x1b[0m  ${value}`;
    })
    .join('\n');
}

// ─── Box / Panel ────────────────────────────────────────────────────

export function tuiBox(content: string, title?: string): string {
  const lines = content.split('\n');
  const w = getTermWidth() - 4;
  const top = title
    ? `\u250c ${title} ${'─'.repeat(Math.max(0, w - title.length - 3))}\u2510`
    : `\u250c${'─'.repeat(w + 2)}\u2510`;
  const bottom = `\u2514${'─'.repeat(w + 2)}\u2518`;

  const body = lines.map((line) => {
    const visible = stripAnsi(line);
    const pad = Math.max(0, w - visible.length);
    return `\u2502 ${line}${' '.repeat(pad)} \u2502`;
  });

  return [top, ...body, bottom].join('\n');
}

function stripAnsi(s: string): string {
  return s.replace(/\x1b\[[0-9;]*m/g, '');
}
