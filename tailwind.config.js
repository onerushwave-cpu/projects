/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#EDF5F1',
          100: '#D5E8DE',
          200: '#A8CFBB',
          300: '#73B094',
          400: '#3D8D69',
          500: '#1E7A4A',
          600: '#14603C',
          700: '#0E4E31',
          800: '#0A3D2A',
          900: '#072B1E',
          950: '#041D14',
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
          800: '#5C4109',
          900: '#403006',
        },
        cream: {
          50: '#FDFBF7',
          100: '#F8F4ED',
          200: '#F0EADF',
          300: '#E4DBCB',
          400: '#D3C6B0',
        },
        ink: {
          DEFAULT: '#1F2521',
          soft: '#4A544E',
          mute: '#6E7A72',
          faint: '#97A29B',
        },
        sage: {
          100: '#E3EBE5',
          200: '#C9D8CD',
          300: '#A7BFAE',
          400: '#82A28B',
        },
        chart: {
          green: '#1E7A4A',
          gold: '#C08A10',
          blue: '#3E6FB0',
          clay: '#B85C4A',
        },
        status: {
          good: '#1E7A4A',
          warn: '#B47708',
          fail: '#B3382C',
          info: '#3E6FB0',
        },
      },
      fontFamily: {
        display: ['Sora', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(31,37,33,0.05), 0 4px 12px rgba(31,37,33,0.06), inset 0 1px 0 rgba(255,255,255,0.9)',
        'card-lift': '0 2px 4px rgba(31,37,33,0.06), 0 12px 28px rgba(31,37,33,0.12), inset 0 1px 0 rgba(255,255,255,0.9)',
        pressed: 'inset 0 2px 4px rgba(31,37,33,0.12), inset 0 1px 2px rgba(31,37,33,0.14)',
        'btn-gold': '0 1px 2px rgba(92,65,9,0.35), 0 4px 10px rgba(192,138,16,0.28), inset 0 1px 0 rgba(255,235,180,0.7), inset 0 -2px 3px rgba(122,87,11,0.35)',
        'btn-forest': '0 1px 2px rgba(4,29,20,0.4), 0 4px 10px rgba(10,61,42,0.3), inset 0 1px 0 rgba(115,176,148,0.45), inset 0 -2px 3px rgba(4,29,20,0.5)',
        sidebar: '4px 0 24px rgba(7,43,30,0.25)',
        bottomnav: '0 -4px 20px rgba(31,37,33,0.10)',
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
