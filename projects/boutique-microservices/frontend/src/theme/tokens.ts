/**
 * Design tokens: warm-cream editorial system (getdesign.md "claude" spec).
 * Keep in sync with tailwind.config.js, which exposes the same values as utilities.
 */
export const colors = {
  canvas: '#faf9f5',
  surfaceSoft: '#f5f0e8',
  surfaceCard: '#efe9de',
  surfaceStrong: '#e8e0d2',
  surfaceDark: '#181715',
  surfaceDarkElevated: '#252320',
  ink: '#141413',
  bodyStrong: '#252523',
  body: '#3d3d3a',
  muted: '#6c6a64',
  mutedSoft: '#8e8b82',
  hairline: '#e6dfd8',
  hairlineSoft: '#ebe6df',
  coral: '#cc785c',
  coralActive: '#a9583e',
  onPrimary: '#ffffff',
  onDark: '#faf9f5',
  onDarkSoft: '#a09d96',
  teal: '#5db8a6',
  amber: '#e8a55a',
  success: '#5db872',
  warning: '#d4a017',
  error: '#c64545',
} as const;

export const fonts = {
  serif: '"EB Garamond", "Tiempos Headline", Garamond, "Times New Roman", serif',
  sans: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace',
} as const;

export const radius = { xs: 4, sm: 6, md: 8, lg: 12, xl: 16, pill: 9999 } as const;
