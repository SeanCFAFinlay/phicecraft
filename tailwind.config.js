/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'app-bg': '#060b12',
        'app-surface': '#0d1520',
        'app-border': 'rgba(148, 163, 184, 0.14)',
        'app-cyan': '#38bdf8',
        'app-cyan-dark': '#0284c7',
        'app-text': '#f1f5f9',
        'app-dim': 'rgba(203, 213, 225, 0.56)',
        'app-gold': '#fbbf24',
        'app-red': '#ef4444',
        'app-blue': '#3b82f6',
        'app-green': '#10b981',
        'app-orange': '#f97316',
        'home': '#ef4444',
        'away': '#3b82f6',
      },
      // Opacity steps the components use that Tailwind's default scale (0, 5,
      // 10 ... 95, 100) lacks. Without them a class like `bg-[#07131e]/98`
      // generates NO CSS at all - menus and panels rendered with no
      // background, white text straight over the white ice.
      opacity: {
        2: '0.02',
        8: '0.08',
        12: '0.12',
        88: '0.88',
        92: '0.92',
        94: '0.94',
        97: '0.97',
        98: '0.98',
      },
      fontFamily: {
        'sans': ['"Plus Jakarta Sans"', '-apple-system', 'BlinkMacSystemFont', 'Inter', 'system-ui', 'sans-serif'],
        'mono': ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
