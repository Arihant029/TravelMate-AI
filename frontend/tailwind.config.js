import forms from '@tailwindcss/forms'

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        'dark-surface': '#181C20',
        'dark-surface-card': '#242A30',
        'dark-surface-secondary': '#30383D',
        'dark-accent': '#79B8A1',
        'dark-on-accent': '#181C20',
        'dark-accent-container': '#213531',
        'dark-warning': '#E3B36B',
        'dark-warning-container': '#332A1E',
        'dark-on-surface': '#E8E6E1',
        'dark-on-surface-variant': '#A0A8AE',
        'dark-outline': '#454E54',
        'dark-outline-variant': '#353D43',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'sans-serif'],
        headline: ['"Plus Jakarta Sans"', 'sans-serif'],
        title: ['"Plus Jakarta Sans"', 'sans-serif'],
        body: ['"Manrope"', 'sans-serif'],
        label: ['"Manrope"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      fontSize: {
        'display-xl': ['72px', { lineHeight: '1.03', letterSpacing: '-0.035em', fontWeight: '800' }],
        'display-xl-mobile': ['36px', { lineHeight: '1.08', letterSpacing: '-0.025em', fontWeight: '800' }],
        'display-md': ['44px', { lineHeight: '1.12', letterSpacing: '-0.03em', fontWeight: '800' }],
        'display-md-mobile': ['28px', { lineHeight: '1.15', letterSpacing: '-0.02em', fontWeight: '800' }],
        'headline-lg': ['44px', { lineHeight: '1.12', letterSpacing: '-0.025em', fontWeight: '700' }],
        'headline-lg-mobile': ['28px', { lineHeight: '1.16', letterSpacing: '-0.02em', fontWeight: '700' }],
        'headline-md': ['26px', { lineHeight: '1.22', letterSpacing: '-0.015em', fontWeight: '700' }],
        'title-lg': ['18px', { lineHeight: '1.35', letterSpacing: '-0.01em', fontWeight: '600' }],
        'body-lg': ['18px', { lineHeight: '1.6', letterSpacing: '0em', fontWeight: '400' }],
        'body-md': ['15px', { lineHeight: '1.6', letterSpacing: '0em', fontWeight: '400' }],
        'body-sm': ['13px', { lineHeight: '1.5', letterSpacing: '0.01em', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '1.4', letterSpacing: '0.01em', fontWeight: '600' }],
        'label-md': ['13px', { lineHeight: '1.4', letterSpacing: '0.02em', fontWeight: '600' }],
        'label-sm': ['12px', { lineHeight: '1.3', letterSpacing: '0.03em', fontWeight: '600' }],
      },
      borderRadius: {
        sm: '8px',
        DEFAULT: '14px',
        md: '18px',
        lg: '24px',
        xl: '32px',
        full: '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '36px',
        section: '96px',
      },
    },
  },
  plugins: [forms],
}
