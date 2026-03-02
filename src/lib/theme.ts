// ANSI escape helpers for consistent CLI theming
const esc = (code: string) => `\x1b[${code}m`;
const reset = esc('0');

export const color = {
  // Brand colors
  brand: (s: string) => `${esc('38;5;135')}${s}${reset}`,       // Purple
  brandBold: (s: string) => `${esc('1;38;5;135')}${s}${reset}`, // Bold purple

  // Semantic colors
  success: (s: string) => `${esc('32')}${s}${reset}`,
  error: (s: string) => `${esc('31')}${s}${reset}`,
  warn: (s: string) => `${esc('33')}${s}${reset}`,
  info: (s: string) => `${esc('36')}${s}${reset}`,

  // Text styles
  bold: (s: string) => `${esc('1')}${s}${reset}`,
  dim: (s: string) => `${esc('2')}${s}${reset}`,
  italic: (s: string) => `${esc('3')}${s}${reset}`,
  underline: (s: string) => `${esc('4')}${s}${reset}`,

  // Status colors
  live: (s: string) => `${esc('1;32')}${s}${reset}`,      // Bold green
  ended: (s: string) => `${esc('2')}${s}${reset}`,         // Dim
  upcoming: (s: string) => `${esc('36')}${s}${reset}`,     // Cyan

  // Specific use
  pin: (s: string) => `${esc('1;33')}${s}${reset}`,        // Bold yellow
  url: (s: string) => `${esc('4;36')}${s}${reset}`,        // Underline cyan
  label: (s: string) => `${esc('2')}${s}${reset}`,         // Dim
  value: (s: string) => `${esc('1')}${s}${reset}`,         // Bold
};

export const icon = {
  session: '\u25cf',      // ●
  live: '\u25cf',         // ●
  ended: '\u25cb',        // ○
  upcoming: '\u25d4',     // ◔
  check: '\u2714',        // ✔
  cross: '\u2718',        // ✘
  arrow: '\u276f',        // ❯
  dot: '\u00b7',          // ·
  bar: '\u2503',          // ┃
  dash: '\u2500',         // ─
  star: '\u2605',         // ★
  sparkle: '\u2728',      // ✨
};

export const BRAND = {
  name: 'AudienceMeter',
  tagline: 'Speaker feedback, beautifully managed',
  version: '0.2.0',
};

export function statusStyle(status: string): string {
  switch (status) {
    case 'live': return color.live(`${icon.live} live`);
    case 'ended': return color.ended(`${icon.ended} ended`);
    case 'upcoming': return color.upcoming(`${icon.upcoming} upcoming`);
    default: return color.dim(status);
  }
}
