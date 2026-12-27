// Not a check: takes pictures of the page in the iPhone and Android browsers, so I can look at them myself. Only when a run is started by hand.
import { test } from '@playwright/test';
test('look', async ({ page }, info) => {
  test.setTimeout(900000);
  const say = []; page.on('pageerror', e => say.push(e.message)); await page.addInitScript(() => { try { sessionStorage.setItem('opened', '1'); localStorage.setItem('av-snd-tip', '1'); localStorage.setItem('av-time', 'morning'); } catch (e) {} });
  await page.goto('./', { waitUntil: 'load' }); await page.waitForTimeout(9000); const shot = n => page.screenshot({ path: `../.checks/look/${info.project.name}-${n}.jpg`, type: 'jpeg', quality: 80, timeout: 120000 });
  console.log(info.project.name, await page.evaluate(() => [document.documentElement.classList.contains('has-3d'), innerWidth, innerHeight].join(' ')));
  await shot('0-top'); await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; }); let n = 1;
  for (const s of ['#bf', '.mk', '#red', '#command-center', '#cases .cs-rows', '#leadership .ld-hire', '#under-test', '#offclock .oc', '#contact']) { await page.locator(s).first().evaluate(e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(2500); await shot(n++ + '-' + s.replace(/[^a-z-]/g, '')); }
  await page.locator('.rb-btn').evaluate(e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(1500);
  for (const t of [1, 1.9, 4.6, 7, 10, 20, 28, 34]) { await page.evaluate(async t => { window.__redHold = 1; window.__red.at(t); await new Promise(r => setTimeout(r, 1500)); window.__red.at(t); }, t); await shot('red-' + t); }
  console.log(info.project.name, 'errors:', JSON.stringify(say));
});
