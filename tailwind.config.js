/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'app-bg': '#0b0f14',
        'app-surface': '#131920',
        'app-raised': '#1c242e',
        'app-muted': '#9aa7b5',
        'app-ink': '#04151f',
        'app-border': 'rgba(255, 255, 255, 0.10)',
        'app-cyan': '#38bdf8',
        'app-cyan-dark': '#007fa8',
        'app-text': '#e8edf2',
        'app-dim': 'rgba(150, 210, 230, 0.42)',
        'app-gold': '#ffd60a',
        'app-red': '#e63946',
        'app-blue': '#3a86ff',
        'app-green': '#00e676',
        'app-orange': '#ff6b0f',
        'home': '#e63946',
        'away': '#3a86ff',
      },
      fontFamily: {
        'sans': ['-apple-system', 'SF Pro Display', 'Helvetica Neue', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
