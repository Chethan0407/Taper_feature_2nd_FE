/** @type {import('tailwindcss').Config} */
import colors from 'tailwindcss/colors'

export default {
  // Required so Appearance (localStorage + <html class="dark">) overrides OS preference.
  // Default 'media' ignores .dark and only uses prefers-color-scheme.
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontSize: {
        xs: ['0.8125rem', { lineHeight: '1.15rem' }],
        sm: ['0.90625rem', { lineHeight: '1.4rem' }],
      },
      colors: {
                // Muted greys follow the theme: lifted in dark for readability, darker in light
        gray: { ...colors.zinc, 400: 'rgb(var(--muted-400) / <alpha-value>)', 500: 'rgb(var(--muted-500) / <alpha-value>)' },
        slate: { ...colors.zinc, 400: 'rgb(var(--muted-400) / <alpha-value>)', 500: 'rgb(var(--muted-500) / <alpha-value>)' },
        // Brandable primary scale — channels set by applyBrandTheme()
        primary: {
          50: '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: 'rgb(var(--brand-primary-rgb) / <alpha-value>)',
          500: 'rgb(var(--brand-primary-rgb) / <alpha-value>)',
          600: 'rgb(var(--brand-primary-rgb) / <alpha-value>)',
          700: 'rgb(var(--brand-primary-hover-rgb) / <alpha-value>)',
          800: '#065f46',
          900: '#064e3b',
        },
        dark: {
          50: '#fafafa',
          100: '#f4f4f5',
          200: '#e4e4e7',
          300: '#d4d4d8',
          400: '#b9b9c1',
          500: '#9a9aa3',
          600: '#52525b',
          700: '#36373d',
          800: '#1f2024',
          900: '#18191c',
          950: '#111214',
        },
        light: {
          50: '#ffffff',
          100: '#f8fafc',
          200: '#f1f5f9',
          300: '#e2e8f0',
          400: '#cbd5e1',
          500: '#94a3b8',
          600: '#64748b',
          700: '#475569',
          800: '#334155',
          900: '#1e293b',
          950: '#0f172a',
        },
        neon: {
          // Live branding: primary → neon-blue, secondary → neon-purple
          blue: 'rgb(var(--brand-primary-rgb) / <alpha-value>)',
          green: '#10b981',
          purple: 'rgb(var(--brand-secondary-rgb) / <alpha-value>)',
          teal: '#14b8a6',
          amber: '#f59e0b',
          indigo: '#6366f1',
          pink: '#ec4899',
        },
        brand: {
          primary: 'rgb(var(--brand-primary-rgb) / <alpha-value>)',
          secondary: 'rgb(var(--brand-secondary-rgb) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Figtree', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      animation: {
        'glow': 'glow 2s ease-in-out infinite alternate',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float': 'float 5s ease-in-out infinite',
        'float-delayed': 'float 6s ease-in-out 1.2s infinite',
        'shimmer': 'shimmer 3.5s linear infinite',
      },
      keyframes: {
        glow: {
          '0%, 100%': { boxShadow: '0 4px 14px rgb(var(--brand-primary-rgb) / 0.22)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '200% 0' },
          '100%': { backgroundPosition: '-200% 0' },
        },
      },
      backdropBlur: {
        xs: '2px',
      }
    },
  },
  plugins: [],
}
