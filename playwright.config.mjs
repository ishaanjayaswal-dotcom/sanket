// Real-user journeys: `npx playwright test` (or one file: `npx playwright test journeys/lesson.spec.mjs`).
// Serves the repo with python's static server; runs every journey at phone and laptop width in installed Chrome
// (it plays H.264 clips and has a fake camera for camera journeys).
import { defineConfig } from "@playwright/test";

const fakeCam = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"];
export default defineConfig({
  testDir: "journeys",
  testMatch: /.*\.spec\.mjs/,
  timeout: 60000,
  // Two workers: python's static server drops connections (ERR_CONNECTION_RESET) under 6 parallel browsers.
  workers: 2,
  retries: 0,
  reporter: [["list"]],
  webServer: { command: "python3 -m http.server 8790 --bind 127.0.0.1", url: "http://127.0.0.1:8790/",
    reuseExistingServer: true },
  use: { baseURL: "http://127.0.0.1:8790/", channel: "chrome", permissions: ["camera", "microphone"],
    launchOptions: { args: fakeCam } },
  projects: [
    { name: "phone", use: { viewport: { width: 390, height: 844 }, isMobile: false, hasTouch: true } },
    { name: "laptop", use: { viewport: { width: 1440, height: 900 } } },
  ],
});
