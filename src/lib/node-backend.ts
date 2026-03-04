import type { Backend, Cell } from 'terminui';
import { cellToAnsi } from './render.js';

const CSI = '\x1b[';

/**
 * Creates a Node.js stdout Backend implementing terminui's Backend interface.
 * Used for persistent full-screen TUI modes (dashboard, interactive list).
 *
 * The draw() method converts terminui Cell objects to ANSI escape sequences
 * and writes them to stdout with cursor positioning.
 */
export function createNodeBackend(): Backend {
  const stdout = process.stdout;

  return {
    size: () => ({
      width: stdout.columns || 80,
      height: stdout.rows || 24,
    }),

    draw: (content) => {
      let out = '';
      for (const { x, y, cell } of content) {
        // Move cursor to position (1-indexed)
        out += `${CSI}${y + 1};${x + 1}H`;
        out += cellToAnsi(cell);
      }
      stdout.write(out);
    },

    flush: () => {
      // stdout.write is already unbuffered for TTY -- no-op
    },

    hideCursor: () => {
      stdout.write(`${CSI}?25l`);
    },

    showCursor: () => {
      stdout.write(`${CSI}?25h`);
    },

    getCursorPosition: () => ({ x: 0, y: 0 }),

    setCursorPosition: (pos) => {
      stdout.write(`${CSI}${pos.y + 1};${pos.x + 1}H`);
    },

    clear: () => {
      stdout.write(`${CSI}2J${CSI}H`);
    },
  };
}
