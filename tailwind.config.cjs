/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./components/**/*.{js,ts,jsx,tsx}",
    "./services/**/*.{js,ts,jsx,tsx}",
    "./contexts/**/*.{js,ts,jsx,tsx}",
    "./index.tsx",
    "./App.tsx",
  ],
  theme: {
    extend: {
      colors: {
        // サイト（corsweb）と同じ主色。tokens.css の --color-action と --color-action-hover の値
        // （navy/20 のように透かして使うため、var() ではなく値で書く）。
        navy: {
          DEFAULT: '#1a4da0',
          dark: '#123a7c',
        },
      },
    },
  },
  plugins: [],
}