/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Core brand (Catalyst Orange)
        primary: "#f97316", // orange-500
        "primary-container": "#fb923c", // orange-400
        "primary-fixed": "#ffedd5", // orange-100
        "primary-fixed-dim": "#fed7aa", // orange-200
        "on-primary": "#ffffff",
        "on-primary-container": "#fff7ed",
        
        // Secondary
        secondary: "#6b7280", // gray-500
        "secondary-container": "#f3f4f6", // gray-100
        "on-secondary": "#ffffff",
        "on-secondary-container": "#1f2937", // gray-800
        
        // Surface & Background
        background: "#f9fafb", // gray-50
        "on-background": "#111827", // gray-900
        surface: "#ffffff", // white
        "on-surface": "#111827", // gray-900
        "surface-variant": "#f3f4f6", // gray-100
        "on-surface-variant": "#6b7280", // gray-500
        "surface-container-lowest": "#ffffff",
        "surface-container-low": "#f9fafb",
        "surface-container": "#f3f4f6",
        "surface-container-high": "#e5e7eb",
        "surface-container-highest": "#d1d5db",
        
        // Outline / Borders
        outline: "#e5e7eb", // gray-200
        "outline-variant": "#f3f4f6", // gray-100
        
        // Success
        success: "#10b981", // emerald-500
        "success-container": "#d1fae5", // emerald-100
        "on-success": "#ffffff",
        "on-success-container": "#065f46", // emerald-800
        
        // Error
        error: "#ef4444", // red-500
        "error-container": "#fee2e2", // red-100
        "on-error": "#ffffff",
        "on-error-container": "#991b1b", // red-800
        
        // Info / Neutral
        info: "#3b82f6", // blue-500
        "info-container": "#dbeafe", // blue-100
        "on-info": "#ffffff",
        "on-info-container": "#1e40af", // blue-800
        
        warning: "#eab308", // yellow-500
      },
      fontFamily: {
        sans: ["Inter", "sans-serif"],
        headline: ["Inter", "sans-serif"],
        body: ["Inter", "sans-serif"],
        label: ["Inter", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      borderRadius: {
        DEFAULT: "0.25rem",
        md: "0.375rem",
        lg: "0.5rem",
        xl: "0.75rem",
        "2xl": "1rem",
        "3xl": "1.5rem",
        full: "9999px",
      },
      boxShadow: {
        sm: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
        DEFAULT: "0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.1)",
        md: "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1)",
        lg: "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1)",
        card: "0 2px 10px -2px rgba(0,0,0,0.05)",
        "card-hover": "0 10px 20px -4px rgba(249,115,22,0.1)",
      },
    },
  },
  plugins: [],
};
