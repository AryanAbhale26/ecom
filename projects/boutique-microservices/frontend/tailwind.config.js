/** @type {import('tailwindcss').Config} */

// Design tokens: warm-cream editorial system (getdesign.md "claude" spec).
// Keep these in sync with src/theme/tokens.ts, which feeds the MUI theme.
const serif = ['"EB Garamond"', '"Tiempos Headline"', 'Garamond', '"Times New Roman"', 'serif'];
const sans = ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'];

module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  corePlugins: {
    // The rest of the app is styled with MUI + CssBaseline. Tailwind's reset
    // (preflight) would restyle those pages, so it stays off. New runway
    // components set their own base styles explicitly.
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        canvas: '#faf9f5',
        'surface-soft': '#f5f0e8',
        'surface-card': '#efe9de',
        'surface-strong': '#e8e0d2',
        'surface-dark': '#181715',
        'surface-dark-elevated': '#252320',
        ink: '#141413',
        'body-strong': '#252523',
        body: '#3d3d3a',
        muted: '#6c6a64',
        'muted-soft': '#8e8b82',
        hairline: '#e6dfd8',
        'hairline-soft': '#ebe6df',
        coral: { DEFAULT: '#cc785c', active: '#a9583e' },
        'on-dark': '#faf9f5',
        'on-dark-soft': '#a09d96',
        error: '#c64545',
      },
      fontFamily: {
        display: serif,
        serif,
        sans,
        // Legacy aliases used across the runway/checkout components.
        rw: sans,
        nav: sans,
      },
      borderRadius: {
        sm: '6px',
        md: '8px',
        lg: '12px',
        xl: '16px',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in-right': { from: { transform: 'translateX(100%)' }, to: { transform: 'translateX(0)' } },
        'slide-up': { from: { transform: 'translateY(100%)' }, to: { transform: 'translateY(0)' } },
      },
      animation: {
        'fade-up': 'fade-up 220ms ease-out both',
        'slide-in-right': 'slide-in-right 300ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'slide-up': 'slide-up 280ms cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
};
