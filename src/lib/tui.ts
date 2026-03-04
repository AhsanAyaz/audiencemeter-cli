import {
  createTestBackendState,
  createTestBackend,
  testBackendToString,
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
  return testBackendToString(state);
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
