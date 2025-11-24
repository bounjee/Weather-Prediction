/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'Manrope'", "Inter", "system-ui", "sans-serif"],
      },
      colors: {
        primary: {
          50: "#f2fbf5",
          100: "#d9f5e0",
          200: "#b7eac2",
          300: "#86da9a",
          400: "#51c470",
          500: "#2f9e44",
          600: "#238636",
          700: "#1e6f2f",
        },
      },
    },
  },
  plugins: [],
};
