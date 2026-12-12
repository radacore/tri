/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,ts,tsx}'],
  theme: {
    extend: {
      // Redesign 2026: oranye + editorial terang
      colors: { primary: '#0158FE', 'primary-hover': '#2177FE', subtle: '#E2E7F9', dark: '#0D0D0E', paper: '#FFFFFF' },
      maxWidth: { content: '1200px' },
      fontFamily: {
        sans: ['Instrument Sans', 'system-ui', 'sans-serif'],
        mono: ['Instrument Sans', 'system-ui', 'sans-serif'],
        serif: ['Satoshi', 'system-ui', 'sans-serif'],
      },
      borderRadius: { card: '20px', image: '16px' },
    },
  },
};
