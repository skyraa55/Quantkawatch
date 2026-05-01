/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#1E3A8A',
        'primary-container': '#2554c7',
        secondary: '#0f172a',
        surface: '#eef3f8',
        'surface-container-lowest': '#ffffff',
        'surface-container-low': '#f8fafc',
        'surface-container': '#eef2f7',
        'surface-container-high': '#e2e8f0',
        'surface-container-highest': '#cbd5e1',
        outline: '#64748b',
        'outline-variant': '#cbd5e1',
        success: '#2e7d32',
        error: '#dc2626',
        'error-container': '#fee2e2',
      },
      fontFamily: {
        headline: ['Manrope', 'sans-serif'],
        body: ['Plus Jakarta Sans', 'sans-serif'],
        sans: ['Plus Jakarta Sans', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        card: '0 18px 40px rgba(15, 23, 42, 0.08)',
        'card-sm': '0 10px 24px rgba(15, 23, 42, 0.06)',
        'card-lg': '0 28px 64px rgba(15, 23, 42, 0.12)',
        'card-xl': '0 36px 90px rgba(15, 23, 42, 0.16)',
      },
    },
  },
  plugins: [],
};
