/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: 'rgb(var(--bg-base-rgb) / <alpha-value>)',
        surface: {
          DEFAULT: 'rgb(var(--bg-surface-rgb) / <alpha-value>)',
          elevated: 'rgb(var(--bg-elevated-rgb) / <alpha-value>)',
        },
        border: {
          DEFAULT: 'var(--border-subtle)',
          active: 'var(--border-active)',
          cyan: 'var(--cyan-border)',
          purple: 'var(--purple-border)',
        },
        text: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
        },
        primary: {
          DEFAULT: 'rgb(var(--cyan-rgb) / <alpha-value>)',
          hover: 'var(--cyan)',
          glow: 'var(--cyan-glow)',
        },
        secondary: {
          DEFAULT: 'rgb(var(--purple-rgb) / <alpha-value>)',
          hover: 'var(--purple)',
          glow: 'var(--purple-glow)',
        },
        accent: {
          cyan: 'rgb(var(--cyan-rgb) / <alpha-value>)',
          purple: 'rgb(var(--purple-rgb) / <alpha-value>)',
          safe: 'rgb(var(--green-rgb) / <alpha-value>)',
          warning: 'rgb(var(--amber-rgb) / <alpha-value>)',
          danger: 'rgb(var(--red-rgb) / <alpha-value>)',
          red: 'rgb(var(--red-rgb) / <alpha-value>)',
          'red-hover': 'var(--red)',
          'red-glow': 'var(--red-glow)',
        },
        hover: {
          border: 'var(--cyan)',
          surface: 'var(--bg-elevated)',
        }
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Space Mono', 'ui-monospace', 'monospace'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'glow-cyan': '0 0 16px var(--cyan-glow)',
        'glow-cyan-lg': '0 0 24px var(--cyan-glow)',
        'glow-purple': '0 0 16px var(--purple-glow)',
        'glow-red': '0 0 16px var(--red-glow)',
        'glow-green': '0 0 16px var(--green-glow)',
      }
    },
  },
  plugins: [],
}
