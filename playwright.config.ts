import { defineConfig } from "@playwright/test";
const url = "http://127.0.0.1:3197";
export default defineConfig({
  testDir: "tests",
  workers: 1,
  use: {
    baseURL: url,
    channel: process.platform === "win32" ? "msedge" : undefined,
    permissions: ["clipboard-read", "clipboard-write"],
  },
  webServer: [
    {
      command:
        "node --import ./tests/mock-provider.mjs node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3197",
      url,
      env: {
        INSTANCE_RPM: "200",
        VERCEL: "1",
        LLM_PROVIDER: "openai",
        LLM_MODEL: "mock",
        LLM_API_KEY: "local-test-only",
        REQUESTS_PER_MINUTE: "10",
        MAX_INPUT_LENGTH: "12000",
      },
    },
    {
      command:
        "node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3198",
      url: "http://127.0.0.1:3198",
      env: {
        INSTANCE_RPM: "200",
        LLM_PROVIDER: "gemini",
        LLM_API_KEY: "",
        LLM_MODEL: "gemini-3.5-flash-lite",
      },
    },
    {
      command:
        "node --import ./tests/mock-gemini.mjs node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3199",
      url: "http://127.0.0.1:3199",
      env: {
        INSTANCE_RPM: "200",
        LLM_PROVIDER: "gemini",
        LLM_API_KEY: "local-test-only",
        LLM_MODEL: "gemini-3.5-flash-lite",
        REQUESTS_PER_MINUTE: "100",
      },
    },
  ],
});
