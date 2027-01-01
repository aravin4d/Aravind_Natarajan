// Turns a run into status/latest.json, the file the page reads. It writes down what happened, including failures.
import fs from 'node:fs'; import path from 'node:path';
export default class Report {
  constructor(){ this.r = new Map(); this.t0 = Date.now(); }
  onTestEnd(test, res){ this.r.set(test.id, { test, ok: res.status === 'passed', ms: res.duration, tries: res.retry + 1 }); }
  onEnd(){
    const out = process.env.STATUS_FILE; if (!out || !this.r.size) return;
    let old = {}; try { old = JSON.parse(fs.readFileSync(out, 'utf8')); } catch {}
    const by = new Map(); let passed = 0, total = 0;
    for (const { test, ok, ms, tries } of this.r.values()){
      const t = test.titlePath(), device = t[1], group = t[3], name = test.title.replace(/\s*@\w+/g, ''), key = group + '|' + name;
      if (!by.has(key)) by.set(key, { group, name, ok: true, devices: [] });
      const c = by.get(key); c.devices.push({ name: device, ok, ms, tries }); c.ok = c.ok && ok; total++; if (ok) passed++;
    }
    /* the Windows machine writes its own file first; its results are added here. If it never finished, that counts as a failure */
    if (process.env.ALSO){ let w = null; try { w = JSON.parse(fs.readFileSync(process.env.ALSO, 'utf8')); } catch {}
      if (w) for (const c of w.checks){ const key = c.group + '|' + c.name, h = by.get(key); if (h){ h.devices.push(...c.devices); h.ok = h.ok && c.ok; } else by.set(key, c); total += c.devices.length; passed += c.devices.filter(d => d.ok).length; }
      else { by.set('windows', { group: 'The page', name: 'The Windows machine finished its checks', ok: false, devices: [{ name: 'Windows', ok: false, ms: 0, tries: 1 }] }); total++; } }
    const at = Date.now(), run = process.env.GITHUB_RUN_ID ? `https://github.com/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}` : null;
    const history = (old.history || []).concat({ at, passed, total }).slice(-30);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify({ at, passed, total, ms: at - this.t0, site: process.env.SITE, run, checks: [...by.values()], history }, null, 1));
  }
}
