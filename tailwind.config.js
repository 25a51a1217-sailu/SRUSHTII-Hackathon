/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        earth: {
          50: '#faf8f4',
          100: '#f3eee4',
          200: '#e5dac7',
          300: '#d2bfa0',
          400: '#bc9f75',
          500: '#a88454',
          600: '#8f6b42',
          700: '#745437',
          800: '#5f4530',
          900: '#4e3a2a',
        },
      },
    },
  },
  plugins: [],
};
