/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,ts,tsx}'],
  theme: {
    extend: {
      // Redesign 2026: oranye + editorial terang
      colors: { primary: '#FF4A1C', 'primary-hover': '#E8410F', subtle: '#F3F1EC', dark: '#0D0D0E', paper: '#FBFAF7' },
      maxWidth: { content: '1200px' },
      fontFamily: {
        sans: ['Instrument Sans', 'system-ui', 'sans-serif'],
        mono: ['Instrument Sans', 'system-ui', 'sans-serif'],
        serif: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
      borderRadius: { card: '20px', image: '16px' },
    },
  },
};
