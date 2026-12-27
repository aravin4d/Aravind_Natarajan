// The nightly checks for my own portfolio. Run them yourself: cd tests && npm i && npx playwright install && npm test
import { defineConfig, devices } from '@playwright/test';
const gl = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
const exe = process.env.CHROME ? { executablePath: process.env.CHROME } : {};
export default defineConfig({
  testDir: '.', timeout: 90000, expect: { timeout: 12000 }, retries: 1, workers: process.env.CI ? 2 : 1, fullyParallel: true, outputDir: '../.checks/run',
  reporter: [['list'], ['./report.js']],
  use: { baseURL: process.env.SITE || 'https://aravin4d.github.io/Aravind_Natarajan/', trace: 'off', screenshot: 'only-on-failure', timezoneId: 'Asia/Kolkata' },
  projects: [
    { name: 'Laptop', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 }, launchOptions: { ...gl, ...exe } } },
    { name: 'iPhone', use: { ...devices['iPhone 14'], browserName: 'webkit' }, grepInvert: /@laptop/ },
    { name: 'Android', use: { ...devices['Pixel 7'], browserName: 'chromium', launchOptions: { ...gl, ...exe } }, grepInvert: /@laptop/ },
  ],
});
