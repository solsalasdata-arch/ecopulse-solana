import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3164";

export default defineConfig({
  testDir: "./tests",
  testMatch: "demo.e2e.ts",
  use: { ...devices["Desktop Chrome"], baseURL, locale: "es-AR", trace: "retain-on-failure" },
  webServer: {
    command: "npm run start -- -H 127.0.0.1 -p 3164",
    url: `${baseURL}/app`,
    env: { ECOPULSE_DEMO_MODE: "1", NEXT_TELEMETRY_DISABLED: "1" },
  },
});
