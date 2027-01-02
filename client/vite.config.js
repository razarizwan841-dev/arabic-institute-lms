
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],

  server: {
    allowedHosts: ["swept-custodian-mulled.ngrok-free.dev"],

    headers: {
      "ngrok-skip-browser-warning": "true",
    },

    // CHANGE: Added API proxy.
    // REASON: Forward public frontend API requests to the local Express backend.
    proxy: {
      "/api": {
        target: "http://localhost:5000",
        changeOrigin: true,
      },
    },
  },
});
