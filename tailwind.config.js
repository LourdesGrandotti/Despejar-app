/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        'fog-dark': '#1A1F2B',
        'fog-mid': '#2E3648',
        'mist': '#3A4457',
        'mist-2': '#8A93A6',
        'clarity': '#F3ECDD',
        'clarity-2': '#C7CDD9',
        'spark': '#E2892C',
        'steady': '#7C9885',
        'alert': '#D9694F',
      },
      fontFamily: {
        serif: ['Georgia', 'Times New Roman', 'serif'],
      },
    },
  },
  plugins: [],
};
