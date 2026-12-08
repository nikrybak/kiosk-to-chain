import { defineConfig, devices } from "@playwright/test";

const port = 3210;
const wide = { width: 1440, height: 900 };
const narrow = { width: 390, height: 844 };

export default defineConfig({
  testDir: "e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 240_000,
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "wide",
      testMatch: /scenario\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], viewport: wide },
    },
    {
      name: "narrow",
      testMatch: /scenario\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], viewport: narrow, hasTouch: true },
    },
    {
      name: "screenshots-wide",
      testMatch: /screenshots\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], viewport: wide },
    },
    {
      name: "screenshots-narrow",
      testMatch: /screenshots\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], viewport: narrow, hasTouch: true },
    },
  ],
  webServer: {
    command: `npm run start -- -p ${port}`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { GAME_DB_PATH: "data/e2e.sqlite" },
  },
});
