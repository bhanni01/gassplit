/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        ink: '#0a0a0a',
        paper: '#ffffff',
        muted: '#737373',
        line: '#e5e5e5',
        accent: '#0a0a0a',
      },
      fontFamily: {
        sans: ['System'],
      },
    },
  },
  plugins: [],
};
