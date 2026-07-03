/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        emergency: {
          DEFAULT: "#C0392B",
          dark: "#922B21",
          light: "#FADBD8",
        },
        navy: {
          DEFAULT: "#1A1A2E",
          light: "#2C3E50",
        },
        success: {
          DEFAULT: "#1E8449",
          light: "#D5F5E3",
        },
        warning: {
          DEFAULT: "#D68910",
          light: "#FEF3C7",
        },
        info: {
          DEFAULT: "#2563EB",
          light: "#DBEAFE",
        },
        surface: {
          DEFAULT: "#F4F6F8",
          card: "#FFFFFF",
          muted: "#E9ECEF",
        },
        border: {
          DEFAULT: "#DEE2E6",
          strong: "#CED4DA",
        },
        muted: {
          DEFAULT: "#5C6670",
          foreground: "#3D4650",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      borderRadius: {
        card: "0.75rem",
      },
      boxShadow: {
        card: "0 1px 3px rgba(26, 26, 46, 0.08), 0 1px 2px rgba(26, 26, 46, 0.04)",
        elevated:
          "0 4px 12px rgba(26, 26, 46, 0.1), 0 2px 4px rgba(26, 26, 46, 0.06)",
      },
      minHeight: {
        touch: "44px",
        action: "48px",
        emergency: "64px",
      },
    },
  },
  plugins: [],
};
