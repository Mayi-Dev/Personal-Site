/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    './src/**/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        border: "hsl(220 15% 16%)",
        input: "hsl(220 15% 16%)",
        ring: "hsl(45 70% 55%)",
        background: "hsl(220 15% 6%)",
        foreground: "hsl(0 0% 98%)",
        primary: {
          DEFAULT: "hsl(45 70% 55%)",
          foreground: "hsl(220 15% 6%)",
        },
        secondary: {
          DEFAULT: "hsl(220 15% 16%)",
          foreground: "hsl(0 0% 98%)",
        },
        destructive: {
          DEFAULT: "hsl(0 84.2% 60.2%)",
          foreground: "hsl(0 0% 98%)",
        },
        muted: {
          DEFAULT: "hsl(220 15% 16%)",
          foreground: "hsl(220 10% 65%)",
        },
        accent: {
          DEFAULT: "hsl(220 15% 16%)",
          foreground: "hsl(45 70% 55%)",
        },
        popover: {
          DEFAULT: "hsl(220 15% 10%)",
          foreground: "hsl(0 0% 98%)",
        },
        card: {
          DEFAULT: "hsl(220 15% 10%)",
          foreground: "hsl(0 0% 98%)",
        },
      },
      borderRadius: {
        lg: "0.5rem",
        md: "calc(0.5rem - 2px)",
        sm: "calc(0.5rem - 4px)",
      },
      fontFamily: {
        outfit: ['Outfit', 'sans-serif'],
        inter: ['Inter', 'sans-serif'],
      },
      boxShadow: {
        'gold-glow': '0 0 20px -5px rgba(212, 175, 55, 0.3)',
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
}