import {
  createTestBackendState,
  createTestBackend,
  createTerminal,
  terminalDraw,
  testBackendCellAt,
  createGauge,
  createLineGauge,
  createSparkline,
  createTable,
  createTableState,
  createTableCell,
  createRow,
  createBarChart,
  createBar,
  createBarGroup,
  createTitle,
  blockBordered,
  rawText,
  lengthConstraint,
  fillConstraint,
  renderGauge,
  renderLineGauge,
  renderSparkline,
  renderStatefulTable,
  renderBarChart,
  frameRenderWidget,
  frameRenderStatefulWidget,
  type Constraint,
} from 'terminui';

// Render a terminui frame to a plain string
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
    for (let x = 0; x < width; x++) {
      const cell = testBackendCellAt(state, x, y);
      line += cell ? cell.symbol : ' ';
    }
    lines.push(line.trimEnd());
  }
  // Trim trailing empty lines
  while (lines.length > 0 && lines[lines.length - 1]!.trim() === '') {
    lines.pop();
  }
  return lines.join('\n');
}

function getTermWidth(): number {
  return Math.min(process.stdout.columns || 80, 120);
}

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

  const tc = (s: string) => createTableCell(rawText(s));

  const headerRow = createRow(columns.map((c) => tc(c.header)));
  const dataRows = rows.map((r) => createRow(r.map((cell) => tc(cell))));

  const tableHeight = rows.length + (title ? 4 : 2);
  const table = createTable(dataRows, widths, {
    header: headerRow,
    ...(title
      ? { block: blockBordered({ titles: [createTitle(` ${title} `)] }) }
      : {}),
  });

  const tableState = createTableState();
  return renderToString(termW, tableHeight, (frame) => {
    frameRenderStatefulWidget(
      frame,
      renderStatefulTable(table),
      frame.area,
      tableState
    );
  });
}

// ─── Gauge ──────────────────────────────────────────────────────────

export function tuiGauge(
  ratio: number,
  title: string,
  width?: number
): string {
  const w = width || Math.min(getTermWidth(), 50);
  return renderToString(w, 3, (frame) => {
    const gauge = createGauge({
      ratio: Math.max(0, Math.min(1, ratio)),
      useUnicode: true,
      block: blockBordered({ titles: [createTitle(` ${title} `)] }),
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
  return renderToString(w, 3, (frame) => {
    const gauge = createLineGauge({
      ratio: Math.max(0, Math.min(1, ratio)),
      block: blockBordered({ titles: [createTitle(` ${title} `)] }),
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
  return renderToString(w, h, (frame) => {
    const sparkline = createSparkline(data, {
      block: blockBordered({ titles: [createTitle(` ${title} `)] }),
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
  const groups = data.map((d) =>
    createBarGroup([createBar(d.value)], d.label)
  );
  return renderToString(w, h, (frame) => {
    const chart = createBarChart(groups, {
      block: blockBordered({ titles: [createTitle(` ${title} `)] }),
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
