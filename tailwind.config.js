/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        ink: '#0a0a0a',
        paper: '#EEEBE6',
        muted: '#737373',
        line: '#d9d6d0',
        accent: '#0a0a0a',
      },
      fontFamily: {
        sans: ['System'],
      },
    },
  },
  plugins: [],
};
