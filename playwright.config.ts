import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:3100", ...devices["Desktop Chrome"], actionTimeout: 15000, navigationTimeout: 20000, trace: "retain-on-failure" },
  webServer: {
    command: "pnpm build && pnpm start --hostname 127.0.0.1 --port 3100", url: "http://127.0.0.1:3100", reuseExistingServer: false,
    env: { NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "", APP_URL: "", AUTH_FLOW_SECRET: "", CG_LOCAL_AUTH_TEST: "0", CG_LOCAL_AUTH_BUILD: "1" },
    timeout: 180_000,
  },
});
