import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        royal: {
          plum: '#4A0D3F',
          plumDeep: '#3D0231',
          plumMid: '#580142',
          plumAccent: '#720156',
          gold: '#E2BF71',
          goldBright: '#FCE8A8',
          goldDeep: '#B8801C',
          ivory: '#FFFDF8',
          champagne: '#FDF5E6',
        },
        brand: {
          cream: '#FFFDF8',
          ivory: '#FDF5E6',
          gold: '#E2BF71',
          'gold-light': '#FCE8A8',
          'gold-border': '#DFBE76',
          dark: '#4A0D3F',
          muted: '#6F4B62',
          emerald: '#0D2E20',
        },
        admin: {
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          800: '#1e293b',
          900: '#0f172a',
          950: '#020617',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['var(--font-display)', 'Georgia', 'serif'],
        serif: ['var(--font-display)', 'Georgia', 'serif'],
        cinzel: ['var(--font-display)', 'Georgia', 'serif'],
        montserrat: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        script: ['var(--font-display)', 'Georgia', 'serif'],
        'great-vibes': ['var(--font-display)', 'Georgia', 'serif'],
        signature: ['var(--font-signature)', 'Georgia', 'cursive'],
      },
    },
  },
  plugins: [],
};

export default config;
