import { test as base, expect } from '@playwright/test';

/* Every check opens a fresh page. The checks never send anything real: the visitor register, the bug form and the
   visitor counter are all answered here instead. The mountain is left out except where a check is about the mountain. */
const test = base.extend({
  site: async ({ page }, use) => {
    const errors = [], sent = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route(/script\.google(usercontent)?\.com|umami|goatcounter|open-meteo/, r => {
      if (r.request().method() === 'POST') { sent.push(r.request().postData()); return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); }
      return r.abort();
    });
    await page.addInitScript(() => { try { sessionStorage.setItem('opened', '1'); localStorage.setItem('av-snd-tip', '1'); if (!localStorage.getItem('av-time')) localStorage.setItem('av-time', 'dusk'); } catch (e) {} });
    const go = async (o = {}) => {
      if (!o.mountain) await page.route(/three(\.min)?\.js/, r => r.abort());
      if (o.calm) await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('./', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.__site && document.readyState !== 'loading');
      await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    };
    const walk = () => page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { scrollTo(0, y); await new Promise(r => setTimeout(r, 45)); } await new Promise(r => setTimeout(r, 900)); });
    const to = async sel => { await page.locator(sel).first().evaluate(e => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(700); };
    await use({ page, go, walk, to, errors, sent });
  },
});

test.describe('The page', () => {
  test('Opens and scrolls to the bottom without one script error', async ({ site }) => {
    await site.go(); await expect(site.page).toHaveTitle(/Aravind/); await site.walk(); expect(site.errors).toEqual([]);
  });
  test('Every section is there, in order', async ({ site }) => {
    await site.go();
    expect(await site.page.$$eval('main > section[id], main section.s[id], section.hero, section.summit', L => [...new Set(L.map(e => e.id))])).toEqual(['top', 'letter-sec', 'proof', 'command-center', 'cases', 'work', 'leadership', 'built', 'story', 'skills', 'summit', 'offclock', 'education', 'contact']);
  });
  test('Nothing makes the page slide sideways', async ({ site }) => {
    await site.go(); await site.walk();
    expect(await site.page.evaluate(() => { scrollTo(300, 1200); const x = scrollX; scrollTo(0, 0); return x; })).toBe(0);
  });
  test('No text runs out of its box', async ({ site }) => {   // the bug Aravind found on 27 December 2026
    await site.go({ calm: true }); await site.walk();
    const out = await site.page.evaluate(() => {
      const bad = [], range = document.createRange(), clear = c => /, 0\)$|transparent/.test(c);
      const box = e => { const c = getComputedStyle(e); return (parseFloat(c.borderTopWidth) > 0 && !clear(c.borderTopColor)) || !clear(c.backgroundColor); };
      document.querySelectorAll('main *').forEach(e => {
        if (e.closest('dialog, svg, .steps, [aria-hidden=true], [role=tablist]') || /^\d$/.test(e.textContent.trim()) || !e.offsetWidth || getComputedStyle(e).visibility === 'hidden') return;
        if (![...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim())) return;
        let o = 1; for (let a = e; a; a = a.parentElement) o *= +getComputedStyle(a).opacity; if (o < .05) return;
        range.selectNodeContents(e); const q = range.getBoundingClientRect(); if (!q.width) return;
        for (let a = e; a && a.tagName !== 'SECTION' && !a.classList.contains('wrap'); a = a.parentElement) if (box(a)) {
          const r = a.getBoundingClientRect(); if (Math.max(r.left - q.left, q.right - r.right, r.top - q.top, q.bottom - r.bottom) > 3 && getComputedStyle(a).overflow !== 'hidden') bad.push((a.className || a.tagName) + ': ' + e.textContent.trim().slice(0, 40) + ' ' + [r.left - q.left, q.right - r.right, r.top - q.top, q.bottom - r.bottom].map(Math.round)); break; }
      }); return bad;
    });
    expect(out).toEqual([]);
  });
  test('Every picture loads', async ({ site }) => {   // stops at each picture, the way a person would
    await site.go(); await site.walk(); const bad = await site.page.evaluate(async () => {
      const out = [], ready = i => i.complete && i.naturalWidth > 0;
      for (const i of document.querySelectorAll('main img')) { if (!i.offsetWidth) continue; i.scrollIntoView({ block: 'center' }); for (let n = 0; n < 40 && !ready(i); n++) await new Promise(r => setTimeout(r, 150)); if (!ready(i)) out.push(i.currentSrc || i.src); }
      return out; });
    expect(bad).toEqual([]);
  });
  test('Every picture and button says what it is to a screen reader', async ({ site }) => {
    await site.go();
    expect(await site.page.evaluate(() => [...document.querySelectorAll('img:not([alt]), button, a[href]')].filter(e => e.tagName === 'IMG' || (!e.hidden && !e.textContent.trim() && !e.getAttribute('aria-label') && !e.title && !e.querySelector('img[alt]:not([alt=""])') && !e.closest('[aria-hidden=true]'))).map(e => e.outerHTML.slice(0, 90)))).toEqual([]);
  });
  test('Morning, dusk and night all switch', async ({ site }) => {
    await site.go();
    for (const t of ['morning', 'night', 'dusk']) { await site.page.evaluate(t => document.querySelector(`.tod [data-time="${t}"]`).click(), t); await expect(site.page.locator('html')).toHaveAttribute('data-time', t); }
  });
  test('The 2-minute version opens and closes', async ({ site }) => {
    await site.go(); const b = () => site.page.evaluate(() => document.querySelector('.brief-hdr').click()), h = () => site.page.evaluate(() => [...document.querySelectorAll('main > section')].filter(e => e.offsetHeight).length);
    const full = await h(); await b(); await expect.poll(h).toBeLessThan(full); await b(); await expect.poll(h).toBe(full);
  });
  test('Phones get the light mountains, and a short laptop window still gets the full ones', async ({ site }, info) => {   // why my Windows laptop looked worse than my Mac, 1 January 2027
    const phone = /iPhone|Android/.test(info.project.name), got = []; site.page.on('request', r => { const m = /world\/\w+-([dm])\.bin/.exec(r.url()); if (m) got.push(m[1]); });
    if (!phone) await site.page.setViewportSize({ width: 1422, height: 639 }); await site.go(); await expect.poll(() => got[0], { timeout: 30000 }).toBe(phone ? 'm' : 'd'); expect(await site.page.evaluate(() => window.__phone)).toBe(phone);
  });
  test('With animations switched off the page is calm, and one button turns them on', async ({ site }) => {
    const on = site.page.locator('.mo-on'), off = site.page.locator('.mo-off'), calm = () => site.page.evaluate(() => document.readyState === 'complete' && window.__site ? window.__site.reduce : null).catch(() => null);
    await site.go({ calm: true }); await expect(on).toBeVisible(); await expect(off).toBeHidden(); expect(await calm()).toBe(true);
    await on.click(); await expect.poll(calm).toBe(false); await expect(on).toBeHidden(); expect(await site.page.evaluate(() => [...document.styleSheets].some(f => { try { return [...f.cssRules].some(r => r.media && /reduced-motion/.test(r.media.mediaText)); } catch (e) { return false; } }))).toBe(false);
    await off.scrollIntoViewIfNeeded(); await off.click(); await expect.poll(calm).toBe(true); await expect(on).toBeVisible();
  });
  test('The mountain appears @laptop', async ({ site }) => {
    test.setTimeout(240000); await site.go({ mountain: true }); await site.page.waitForFunction(() => window.__world && document.documentElement.classList.contains('has-3d'), null, { timeout: 200000 }); expect(site.errors).toEqual([]);
  });
});

test.describe('Links and contact', () => {
  test('Every link on the page goes somewhere', async ({ site, request, baseURL }) => {
    await site.go(); const L = await site.page.$$eval('a[href]', a => [...new Set(a.map(x => x.getAttribute('href')))]);
    const dead = await site.page.evaluate(L => L.filter(h => h.length > 1 && h[0] === '#' && !document.getElementById(h.slice(1))), L);
    for (const h of L.filter(h => !/^(#|mailto:|tel:|https?:)/.test(h))) { const r = await request.get(new URL(h, baseURL).href); if (!r.ok()) dead.push(h + ' ' + r.status()); }
    expect(dead).toEqual([]);
  });
  test('The résumé downloads and is a real PDF', async ({ site, request, baseURL }) => {
    await site.go(); const h = await site.page.locator('a[href*="QA_Manager.pdf"]').first().getAttribute('href'), r = await request.get(new URL(h, baseURL).href), b = await r.body();
    expect(r.ok()).toBe(true); expect(b.subarray(0, 5).toString()).toBe('%PDF-'); expect(b.length).toBeGreaterThan(30000);
  });
  test('Email, phone and LinkedIn are right', async ({ site }) => {
    await site.go(); for (const h of ['mailto:Aravin4d@gmail.com', 'tel:+917708866113', 'https://www.linkedin.com/in/natarajan-aravind']) await expect(site.page.locator(`a[href="${h}"]`).first()).toBeAttached();
  });
  test('Old links still land on this page', async ({ site, baseURL }) => {
    for (const p of ['quality', 'delivery', 'program']) { await site.page.goto(new URL(p + '/', baseURL).href); await site.page.waitForURL(u => !u.pathname.includes(`/${p}/`)); await expect(site.page.locator('#top')).toBeAttached(); }
  });
});

test.describe('Case studies', () => {
  for (const id of ['governance', 'tracking', 'sos', 'product', 'tools', 'assign', 'meijer', 'flow'])
    test(`“${id}” opens, can be read, and closes`, async ({ site }) => {
      await site.go({ calm: true }); await site.to('#cases .cs-rows'); await site.page.evaluate(i => document.querySelector(`#cases a[data-open="case-${i}"]`).click(), id);
      const d = site.page.locator('#case-' + id); await expect(d).toBeVisible(); expect((await d.innerText()).length).toBeGreaterThan(400);
      await site.page.keyboard.press('Escape'); await expect(d).toBeHidden(); expect(site.errors).toEqual([]);
    });
});

test.describe('Things to play with', () => {
  /* looks at the page itself, not at how much text is on it: sections fade in while you scroll, so counting words gave a false alarm on iPhone */
  const whole = page => page.evaluate(() => ({ left: document.querySelectorAll('.rs, .rs-off').length, hidden: [...document.querySelectorAll('main *')].filter(e => e.style.visibility === 'hidden').length, main: getComputedStyle(document.querySelector('main')).visibility, cls: /rs-/.test(document.documentElement.className) }));
  const intact = { left: 0, hidden: 0, main: 'visible', cls: false };
  test('The red button breaks the page and puts all of it back', async ({ site }) => {
    await site.go({ calm: true }); await site.to('#cases'); await site.page.locator('.rb-btn').click(); await expect(site.page.locator('html')).toHaveClass(/rs-on/);
    await site.page.waitForFunction(() => !window.__red.on(), null, { timeout: 75000 }); await expect.poll(() => whole(site.page)).toEqual(intact); expect(site.errors).toEqual([]);
  });
  test('The red button is there in every chapter, and steps aside for the last one', async ({ site }) => {
    await site.go({ calm: true }); for (const id of ['top', 'proof', 'command-center', 'cases', 'work', 'leadership', 'built', 'story', 'skills', 'offclock']) { await site.to('#' + id); await expect(site.page.locator('.rb-dot'), id).toBeInViewport({ ratio: 0.3 }); }
    await site.to('#contact'); await expect(site.page.locator('#red')).not.toHaveClass(/\bin\b/);
  });
  test('The show never draws the digits hidden in the rolling counters', async ({ site }) => {   // the line of numbers Aravind found on 27 December 2026
    await site.go(); await site.to('#command-center .od'); await site.page.waitForTimeout(2500); const n = await site.page.evaluate(() => { window.__redHold = 1; window.__red.at(1); const out = []; for (const o of document.querySelectorAll('.od')) { const r = o.getBoundingClientRect(); if (!r.width) continue; for (const u of window.__red.debug().U) for (const l of u.L) for (const g of l.G) if (/\d/.test(g[0]) && u.el.contains(o) && l.px > 20 && g[1] + g[2] / 2 > r.left && g[1] + g[2] / 2 < r.right && (l.y < r.top - 2 || l.y > r.bottom + 2)) out.push(g[0] + ' at ' + Math.round(l.y)); } window.__red.end(); return out; }); expect(n).toEqual([]);
  });
  test('You can scroll out of the red button’s show at any time while it rebuilds @laptop', async ({ site }) => {
    await site.go(); await site.to('#leadership'); await site.page.locator('.rb-btn').click(); await site.page.waitForFunction(() => window.__red.T() > window.__red.times().hunt + 1, null, { timeout: 75000 });
    const y = await site.page.evaluate(() => scrollY); await site.page.mouse.move(400, 400); for (let i = 0; i < 6; i++) { await site.page.mouse.wheel(0, 150); await site.page.waitForTimeout(80); }
    await expect.poll(() => site.page.evaluate(() => scrollY)).toBeGreaterThan(y + 200); await site.page.waitForFunction(() => !window.__red.on(), null, { timeout: 90000 }); await expect.poll(() => whole(site.page)).toEqual(intact); expect(site.errors).toEqual([]);
  });
  test('Badminton, the fruit hunt and the run are all there', async ({ site }) => {
    await site.go(); await site.to('#offclock .oc'); const tabs = site.page.locator('#offclock [role=tab]');
    for (const [n, s] of [[0, '#g-match canvas'], [1, '.oc-game:nth-child(2) canvas'], [2, '.oc-game:nth-child(3) canvas']]) { if (await tabs.count() && await tabs.nth(n).isVisible()) await tabs.nth(n).click(); await site.page.locator(s).first().evaluate(e => e.scrollIntoView({ block: 'center' })); await expect(site.page.locator(s).first()).toBeVisible(); }
    expect(site.errors).toEqual([]);
  });
  test('Playing badminton doesn’t move the page @laptop', async ({ site }) => {   // the bug Aravind found on 23 December 2026
    await site.go(); await site.to('#g-match'); await site.page.locator('#g-match .gm-panel .btn').first().click(); await site.page.waitForTimeout(400); const y = await site.page.evaluate(() => scrollY);
    for (const k of ['ArrowDown', 'ArrowUp', 'Space', 'ArrowDown']) await site.page.keyboard.press(k); await site.page.waitForTimeout(600); expect(Math.abs(await site.page.evaluate(() => scrollY) - y)).toBeLessThan(3);
  });
  test('The bug report form works (the test never sends one)', async ({ site }) => {
    await site.go({ calm: true }); await site.to('#under-test'); await site.page.locator('#under-test [data-open="break"]').click(); const f = site.page.locator('#break form');
    await f.locator('button').click(); await expect(f.locator('.bm-st')).toContainText('Tell me what went wrong'); expect(site.sent.length).toBe(0);
    await f.locator('textarea').fill('This is the nightly check typing in the box'); await f.locator('button').click(); await expect(f.locator('.bm-st')).toContainText('Thank you'); expect(JSON.parse(site.sent[0]).note).toContain('BUG: This is the nightly check');
  });
});
