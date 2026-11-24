/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#f9f9f7',
        sidebar: '#f7f7f5',
      },
      boxShadow: {
        card: '0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)',
        'card-hover': '0 4px 12px rgba(0,0,0,0.10)',
        'card-selected': '0 0 0 2px rgba(26,115,232,0.25), 0 4px 12px rgba(0,0,0,0.10)',
        toolbar: '0 2px 8px rgba(0,0,0,0.08)',
        popover: '0 4px 16px rgba(0,0,0,0.15)',
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
