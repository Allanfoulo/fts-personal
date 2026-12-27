import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [tailwindcss()],
  optimizeDeps: {
    include: [
      "@convex-dev/auth/react",
      "@convex-dev/auth/methods/username-password/react",
      "@convex-dev/auth/methods/email-password/react",
    ],
  },
});
