import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        studio: {
          light: '#f7f7f5',
          'light-elevated': '#ffffff',
          'light-muted': '#ecece8',
          dark: '#0d0d0f',
          'dark-elevated': '#16161a',
          'dark-muted': '#1f1f25',
          ink: '#141416',
          'ink-soft': '#5b5b63',
          accent: '#c96f4b',
          'accent-dark': '#e28862',
          sage: '#6e8c78',
          gold: '#c7a45b',
        },
      },
      fontFamily: {
        arabic: ['var(--font-cairo)', 'var(--font-ibm-arabic)', 'system-ui', 'sans-serif'],
        latin: ['var(--font-inter)', 'var(--font-cairo)', 'system-ui', 'sans-serif'],
        display: ['var(--font-cairo)', 'var(--font-playfair)', 'serif'],
      },
      boxShadow: {
        gallery: '0 24px 60px -18px rgba(0, 0, 0, 0.22), 0 8px 20px -8px rgba(0, 0, 0, 0.12)',
        'gallery-dark': '0 28px 70px -14px rgba(0, 0, 0, 0.72), 0 0 40px -12px rgba(226, 136, 98, 0.18)',
        card: '0 10px 30px -12px rgba(0, 0, 0, 0.08)',
      },
      animation: {
        marquee: 'marquee 34s linear infinite',
        'marquee-rtl': 'marquee-rtl 34s linear infinite',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        'marquee-rtl': {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(50%)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
