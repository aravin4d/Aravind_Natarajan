// The nightly checks for my own portfolio. Run them yourself: cd tests && npm i && npx playwright install && npm test
import { defineConfig, devices } from '@playwright/test';
const gl = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
const exe = process.env.CHROME ? { executablePath: process.env.CHROME } : {};
export default defineConfig({
  testDir: '.', testMatch: process.env.LOOK ? /look\.js/ : /site\.spec\.js/, timeout: 150000, expect: { timeout: 20000 }, retries: 2, workers: process.env.CI ? 2 : 1, fullyParallel: true, outputDir: '../.checks/run',
  reporter: [['list'], ['./report.js']],
  use: { baseURL: process.env.SITE || 'https://aravin4d.github.io/Aravind_Natarajan/', trace: 'off', screenshot: 'only-on-failure', timezoneId: 'Asia/Kolkata' },
  /* a Windows machine opens the page the way my own Windows laptop does: a short, scaled-up window in Chrome, drawn by Windows' own graphics system */
  projects: process.platform === 'win32' ? [
    { name: 'Windows', use: { browserName: 'chromium', channel: 'chrome', viewport: { width: 1422, height: 639 }, deviceScaleFactor: 1.35, launchOptions: { args: ['--use-gl=angle', '--use-angle=d3d11-warp', '--ignore-gpu-blocklist'] } } },
  ] : [
    { name: 'Laptop', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 }, launchOptions: { ...gl, ...exe } } },
    { name: 'iPhone', use: { ...devices['iPhone 14'], browserName: 'webkit' }, grepInvert: /@laptop/ },
    { name: 'Android', use: { ...devices['Pixel 7'], browserName: 'chromium', launchOptions: { ...gl, ...exe } }, grepInvert: /@laptop/ },
  ],
});
