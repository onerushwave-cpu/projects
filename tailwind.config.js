/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Brand: bright blue
        azure: {
          50: '#EDF5FE',
          100: '#D8E9FC',
          200: '#B0D2F8',
          300: '#7FB3F0',
          400: '#4E92E4',
          500: '#2E77D0',
          600: '#1F5FB2',
          700: '#194E93',
          800: '#153F76',
          900: '#102E57',
          950: '#0A1F3B',
        },
        // Hint of silver: cool metallic grays
        silver: {
          50: '#F7F9FB',
          100: '#EEF2F6',
          200: '#DFE6ED',
          300: '#C9D3DD',
          400: '#AAB8C6',
          500: '#8494A6',
          600: '#66788C',
          700: '#516073',
          800: '#3E4A59',
          900: '#2C3540',
        },
        // Cool white surfaces
        ice: {
          50: '#FBFDFF',
          100: '#F4F8FC',
          200: '#E8EEF5',
          300: '#D8E2EC',
          400: '#C0CEDD',
        },
        ink: {
          DEFAULT: '#1C2430',
          soft: '#465363',
          mute: '#66748A',
          faint: '#93A1B3',
        },
        // Status-only ramps (pass / paid = green, warn / VIP = gold)
        forest: {
          50: '#EDF5F1',
          100: '#D5E8DE',
          200: '#A8CFBB',
          400: '#3D8D69',
          500: '#1E7A4A',
          600: '#14603C',
          700: '#0E4E31',
          800: '#0A3D2A',
        },
        gold: {
          50: '#FBF6E9',
          100: '#F5EACB',
          200: '#EAD494',
          300: '#DFBD5F',
          400: '#D4AF37',
          500: '#C08A10',
          600: '#9C700C',
          700: '#7A570B',
        },
        chart: {
          blue: '#2E77D0',
          gold: '#C08A10',
          green: '#1E7A4A',
          violet: '#8A5BC8',
        },
        status: {
          good: '#1E7A4A',
          warn: '#B47708',
          fail: '#B3382C',
          info: '#2E77D0',
        },
      },
      fontFamily: {
        display: ['Sora', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(28,36,48,0.05), 0 4px 12px rgba(28,36,48,0.06), inset 0 1px 0 rgba(255,255,255,0.9)',
        'card-lift': '0 2px 4px rgba(28,36,48,0.06), 0 12px 28px rgba(28,36,48,0.12), inset 0 1px 0 rgba(255,255,255,0.9)',
        pressed: 'inset 0 2px 4px rgba(28,36,48,0.10), inset 0 1px 2px rgba(28,36,48,0.12)',
        'btn-azure': '0 1px 2px rgba(16,46,87,0.35), 0 4px 10px rgba(46,119,208,0.30), inset 0 1px 0 rgba(216,233,252,0.55), inset 0 -2px 3px rgba(16,46,87,0.40)',
        sidebar: '4px 0 24px rgba(28,36,48,0.06)',
        bottomnav: '0 -4px 20px rgba(28,36,48,0.10)',
      },
      borderRadius: {
        xl2: '1.125rem',
      },
      keyframes: {
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(14px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.96)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
      },
      animation: {
        'slide-up': 'slide-up 0.45s cubic-bezier(0.22,1,0.36,1) both',
        'fade-in': 'fade-in 0.3s ease-out both',
        'scale-in': 'scale-in 0.25s cubic-bezier(0.22,1,0.36,1) both',
      },
    },
  },
  plugins: [],
}
