/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Be Vietnam Pro"', '"Chakra Petch"', 'sans-serif'],
        display: ['"Chakra Petch"', '"Be Vietnam Pro"', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Be Vietnam Pro"', 'monospace'],
        pixel: ['"Chakra Petch"', '"Be Vietnam Pro"', 'sans-serif'],
      },
      colors: {
        abyss: {
          950: '#040710',
          900: '#050a14',
          800: '#0a1224',
          700: '#101d38',
          line: '#1e3258',
        },
        krill: {
          pink: '#ff2e74',
          cyan: '#00e5ff',
          gold: '#ffd166',
          amber: '#ffb000',
          emerald: '#10e58f',
          blue: '#3b82f6',
          violet: '#c77dff',
        },
      },
    },
  },
  plugins: [],
};
