import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Space Grotesk", "ui-sans-serif", "system-ui"]
      },
      colors: {
        panel: "rgba(9, 15, 38, 0.62)",
        borderGlow: "rgba(83, 203, 255, 0.32)",
        deep: "#02030A"
      },
      boxShadow: {
        glass: "0 10px 30px rgba(0, 0, 0, 0.4)",
        neon: "0 0 24px rgba(34, 211, 238, 0.35)"
      },
      keyframes: {
        "pulse-soft": {
          "0%, 100%": { opacity: "0.45" },
          "50%": { opacity: "0.85" }
        },
        drift: {
          "0%": { transform: "translate3d(0, 0, 0)" },
          "50%": { transform: "translate3d(0, -8px, 0)" },
          "100%": { transform: "translate3d(0, 0, 0)" }
        }
      },
      animation: {
        "pulse-soft": "pulse-soft 2.6s ease-in-out infinite",
        drift: "drift 9s ease-in-out infinite"
      }
    }
  },
  plugins: []
};

export default config;
