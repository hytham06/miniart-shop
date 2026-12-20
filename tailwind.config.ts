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
        brand: {
          cream: '#F5F1EB',
          olive: '#8D9473',
          'olive-deep': '#686E4E',
          pink: '#D9A7B0',
        },
        studio: {
          light: '#F5F1EB',
          'light-elevated': '#FBF9F5',
          'light-muted': '#EBE4D9',
          dark: '#161813',
          'dark-elevated': '#1E211A',
          'dark-muted': '#292D23',
          ink: '#686E4E',
          'ink-soft': '#7B8163',
          accent: '#8D9473',
          'accent-dark': '#D9A7B0',
          sage: '#8D9473',
          gold: '#D9A7B0',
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
