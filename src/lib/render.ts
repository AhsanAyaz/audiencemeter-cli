import {
  createTestBackendState,
  createTestBackend,
  createTerminal,
  testBackendCellAt,
  type Cell,
} from 'terminui';
import { terminalDrawJsx } from 'terminui/jsx';
import type { JsxNode } from 'terminui/jsx-runtime';

// ── ANSI Color Conversion (shared with node-backend.ts) ──────────────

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

const RESET = '\x1b[0m';

export function fgAnsi(c: CellColor | undefined): string {
  if (!c || c.type === 'reset') return '';
  if (c.type === 'rgb') return `\x1b[38;2;${c.r};${c.g};${c.b}m`;
  if (c.type === 'indexed') return `\x1b[38;5;${c.index}m`;
  return NAMED_FG[c.type] ? `\x1b[${NAMED_FG[c.type]}m` : '';
}

export function bgAnsi(c: CellColor | undefined): string {
  if (!c || c.type === 'reset') return '';
  if (c.type === 'rgb') return `\x1b[48;2;${c.r};${c.g};${c.b}m`;
  if (c.type === 'indexed') return `\x1b[48;5;${c.index}m`;
  return NAMED_BG[c.type] ? `\x1b[${NAMED_BG[c.type]}m` : '';
}

export function modAnsi(mod: number | undefined): string {
  if (!mod) return '';
  let s = '';
  if (mod & 1) s += '\x1b[1m';   // Bold
  if (mod & 2) s += '\x1b[2m';   // Dim
  if (mod & 4) s += '\x1b[3m';   // Italic
  if (mod & 8) s += '\x1b[4m';   // Underline
  if (mod & 64) s += '\x1b[7m';  // Reversed
  return s;
}

/**
 * Convert a terminui Cell to an ANSI escape string (style + symbol).
 */
export function cellToAnsi(cell: Cell): string {
  const fg = fgAnsi(cell.fg as CellColor);
  const bg = bgAnsi(cell.bg as CellColor);
  const mod = modAnsi(cell.modifier);
  const style = fg + bg + mod;
  if (style) {
    return style + cell.symbol + RESET;
  }
  return cell.symbol;
}

// ── Render JSX to String (static commands) ───────────────────────────

/**
 * Renders a JSX node tree to a styled ANSI string using the test backend.
 * Used for print-and-exit commands (list, show, create, delete, auth).
 */
export function renderJsxToString(width: number, height: number, node: JsxNode): string {
  const state = createTestBackendState(width, height);
  const terminal = createTerminal(createTestBackend(state));
  terminalDrawJsx(terminal, node);

  // Reconstruct ANSI-styled output from the cell grid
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

// ── Utilities ────────────────────────────────────────────────────────

/**
 * Returns the usable terminal width, capped at 120 columns.
 */
export function getTermWidth(): number {
  return Math.min(process.stdout.columns || 80, 120);
}

/**
 * Strips all ANSI escape sequences from a string.
 */
export function stripAnsi(s: string): string {
  return s.replace(/\x1b\[[0-9;]*m/g, '');
}
