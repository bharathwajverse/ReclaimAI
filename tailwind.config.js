/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: '#153F35',
          hover: '#0F3028',
        },
        lime: {
          soft: '#D5EBAC',
        },
        ivory: '#F7F7F2',
        sage: {
          DEFAULT: '#F0F2EB',
          selected: '#DDE7D5',
        },
        ink: '#17251F',
        muted: '#617168',
        subtle: '#DDE2D8',
      },
      fontFamily: {
        display: ['Manrope', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
