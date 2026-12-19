/** @type {import('tailwindcss').Config} */
const opacity = Object.fromEntries(Array.from({ length: 101 }, (_, i) => [String(i), i / 100]));

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#173F5F',
        'ink-deep': '#0E2A40',
        teal: '#55A99A',
        ivory: '#F5F2E9',
        gold: '#E9B96E',
      },
      fontFamily: {
        ui: ['"IBM Plex Sans Arabic"', 'Tajawal', 'system-ui', 'sans-serif'],
        display: ['Tajawal', '"IBM Plex Sans Arabic"', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 18px 50px -24px rgba(23,63,95,0.35)',
        card: '0 1px 2px rgba(23,63,95,0.06), 0 12px 32px -18px rgba(23,63,95,0.30)',
      },
      borderRadius: { xl2: '1.35rem' },
      opacity,
    },
  },
  plugins: [],
};
