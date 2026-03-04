import readline from 'node:readline';

// ── Types ────────────────────────────────────────────────────────────

export interface KeypressInfo {
  name: string;
  ctrl: boolean;
  meta: boolean;
  shift: boolean;
  sequence: string;
}

// ── Alternate Screen Constants ───────────────────────────────────────

const ENTER_ALT_SCREEN = '\x1b[?1049h';
const EXIT_ALT_SCREEN = '\x1b[?1049l';
const HIDE_CURSOR = '\x1b[?25l';
const SHOW_CURSOR = '\x1b[?25h';

// Module-level flag to track whether full screen is active.
// Cleanup handlers only run exitFullScreen when this is true,
// avoiding interference with normal non-fullscreen commands.
let isFullScreen = false;

// ── Keyboard Input ───────────────────────────────────────────────────

/**
 * Sets up keyboard input in raw mode and attaches a keypress handler.
 * Returns a cleanup function that removes the listener, disables raw mode,
 * and pauses stdin.
 */
export function setupKeyboardInput(handler: (key: KeypressInfo) => void): () => void {
  readline.emitKeypressEvents(process.stdin);

  if (process.stdin.isTTY) {
    process.stdin.setRawMode(true);
  }
  process.stdin.resume();

  const listener = (_str: string, key: { name: string; ctrl: boolean; meta: boolean; shift: boolean; sequence: string }) => {
    if (key) {
      handler({
        name: key.name ?? '',
        ctrl: key.ctrl ?? false,
        meta: key.meta ?? false,
        shift: key.shift ?? false,
        sequence: key.sequence ?? '',
      });
    }
  };

  process.stdin.on('keypress', listener);

  // Return cleanup function
  return () => {
    process.stdin.removeListener('keypress', listener);
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(false);
    }
    process.stdin.pause();
  };
}

// ── Full Screen Management ───────────────────────────────────────────

/**
 * Enters alternate screen buffer and hides the cursor.
 * Registers cleanup handlers for safe terminal restoration.
 */
export function enterFullScreen(): void {
  if (isFullScreen) return;
  isFullScreen = true;
  process.stdout.write(ENTER_ALT_SCREEN);
  process.stdout.write(HIDE_CURSOR);
}

/**
 * Shows the cursor and exits alternate screen buffer.
 * Safe to call multiple times (idempotent via flag check).
 */
export function exitFullScreen(): void {
  if (!isFullScreen) return;
  isFullScreen = false;
  process.stdout.write(SHOW_CURSOR);
  process.stdout.write(EXIT_ALT_SCREEN);
}

// ── Process Cleanup Handlers ─────────────────────────────────────────
// These ensure the terminal is restored if the process exits while
// full screen is active. The flag check prevents interference with
// normal non-fullscreen commands.

process.on('exit', () => {
  if (isFullScreen) {
    // Synchronous writes needed in 'exit' handler
    try { process.stdout.write(SHOW_CURSOR); } catch { /* ignore */ }
    try { process.stdout.write(EXIT_ALT_SCREEN); } catch { /* ignore */ }
    isFullScreen = false;
  }
});

process.on('SIGINT', () => {
  if (isFullScreen) {
    exitFullScreen();
  }
  process.exit(0);
});

process.on('SIGTERM', () => {
  if (isFullScreen) {
    exitFullScreen();
  }
  process.exit(0);
});

process.on('uncaughtException', (err) => {
  if (isFullScreen) {
    exitFullScreen();
  }
  console.error(err);
  process.exit(1);
});
