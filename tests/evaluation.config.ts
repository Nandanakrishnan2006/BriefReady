import { defineConfig } from "@playwright/test";
// Run local candidate replay without launching Next.js, a browser or a network provider.
export default defineConfig({
  testDir: ".",
  testMatch: "classification.spec.ts",
  grep: /synthetic candidate|strict candidates|semantic safeguards/,
  workers: 1,
  outputDir: "../test-results/evaluation",
});
