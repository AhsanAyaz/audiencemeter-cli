import { rgbColor, type Color } from 'terminui';

// Brand colors as terminui Color objects (no ANSI escape strings)
export const BRAND_COLORS: Record<string, Color> = {
  purple: rgbColor(175, 95, 255),     // Brand purple
  cyan: rgbColor(80, 220, 220),       // Info/borders
  green: rgbColor(80, 220, 120),      // Success/gauges
  yellow: rgbColor(255, 200, 60),     // PINs
  dimCyan: rgbColor(60, 160, 170),    // Borders, labels
  red: rgbColor(255, 100, 100),       // Errors
  dim: rgbColor(128, 128, 128),       // Dimmed text
  white: rgbColor(230, 230, 230),     // Primary text
};

export const icon = {
  session: '\u25cf', // ●
  live: '\u25cf',    // ●
  ended: '\u25cb',   // ○
  upcoming: '\u25d4', // ◔
  check: '\u2714',   // ✔
  cross: '\u2718',   // ✘
  arrow: '\u276f',   // ❯
  dot: '\u00b7',     // ·
  bar: '\u2503',     // ┃
  dash: '\u2500',    // ─
  star: '\u2605',    // ★
  sparkle: '\u2728', // ✨
};

export const BRAND = {
  name: 'AudienceMeter',
  tagline: 'Speaker feedback, beautifully managed',
  version: '0.2.0',
};
