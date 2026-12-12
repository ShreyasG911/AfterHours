/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#0B0B0C',
        surface: '#141416',
        elevated: '#1C1C20',
        warmwhite: '#F5F3EE',
        muted: '#A1A1AA',
        subtle: '#71717A',
        accent: {
          DEFAULT: '#1ED760',
          hover: '#1FDF64',
        },
        warning: '#F59E0B',
        danger: '#EF4444',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
