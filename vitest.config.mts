import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // Makes `@/` mean `src/`, as it does in the app.
  resolve: { tsconfigPaths: true },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    // Only these: the Playwright specs in e2e/ are not Vitest's to run.
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
