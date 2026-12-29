/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx}',
    './components/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        base: '#080808',
        ink: '#f2f2ef',
        muted: '#8f8f8a',
        glass: {
          border: '#ffffff0d',
          fill: '#ffffff08',
        },
        accent: {
          DEFAULT: '#7dd3fc',
          soft: '#a78bfa',
        },
      },
      fontFamily: {
        sans: ['var(--font-grotesk)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glass: '0 8px 32px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.04)',
        'glass-lg': '0 24px 70px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.05)',
      },
      borderRadius: {
        '4xl': '28px',
        '5xl': '32px',
      },
    },
  },
  plugins: [],
};
