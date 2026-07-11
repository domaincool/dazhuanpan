import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'media',
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        cream: '#FFFBF0',
        flame: '#FF6B35',
        ink: '#2F2A26',
      },
      boxShadow: {
        wheel: 'inset 0 0 28px rgba(47, 42, 38, 0.16), 0 18px 45px rgba(47, 42, 38, 0.14)',
      },
    },
  },
  plugins: [],
};

export default config;
