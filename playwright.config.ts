import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "personal-os-v2-screenshots.spec.ts",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://localhost:5173",
    browserName: "chromium",
    extraHTTPHeaders: {
      "oai-authenticated-user-id": "personal-os-visual-qa",
      "oai-authenticated-user-email": "visual-qa@example.test",
      "oai-authenticated-user-full-name": "Personal OS Visual QA",
    },
  },
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:5173/@vite/client",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
