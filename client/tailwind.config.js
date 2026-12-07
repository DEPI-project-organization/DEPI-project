/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Cairo', 'Segoe UI', 'Tahoma', 'sans-serif'],
      },
      colors: {
        bg: 'var(--color-bg)',
        surface: 'var(--color-surface)',
        content: {
          DEFAULT: 'var(--color-text)',
          muted: 'var(--color-text-secondary)',
        },
        line: {
          DEFAULT: 'var(--color-border)',
          soft: 'var(--color-border-soft)',
        },
        primary: {
          DEFAULT: 'var(--color-primary)',
          hover: 'var(--color-primary-hover)',
        },
        sidebar: {
          DEFAULT: 'var(--color-sidebar)',
          text: 'var(--color-sidebar-text)',
          muted: 'var(--color-sidebar-muted)',
          active: 'var(--color-sidebar-active)',
        },
        info: {
          bg: 'var(--color-info-bg)',
          text: 'var(--color-info-text)',
        },
        warning: {
          bg: 'var(--color-warning-bg)',
          text: 'var(--color-warning-text)',
        },
        success: {
          bg: 'var(--color-success-bg)',
          text: 'var(--color-success-text)',
        },
        danger: {
          bg: 'var(--color-danger-bg)',
          text: 'var(--color-danger-text)',
        },
      },
      borderRadius: {
        card: 'var(--radius-card)',
        control: 'var(--radius-control)',
        badge: 'var(--radius-badge)',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
      },
    },
  },
  plugins: [],
};
