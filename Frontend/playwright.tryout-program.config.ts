import { defineConfig } from "@playwright/test";
import local from "./playwright.laravel.config";

export default defineConfig({
  ...local,
  testMatch: "tryout-program.spec.ts",
  webServer: Array.isArray(local.webServer) ? local.webServer.map(server => server.command.includes("laravel-browser-server") ? { ...server, command: `${server.command} --tryout-program` } : server) : local.webServer,
  timeout: 180_000,
  use: { ...local.use, actionTimeout: 15_000 },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 1000 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
});
