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
    const at = Date.now(), run = process.env.GITHUB_RUN_ID ? `https://github.com/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}` : null;
    const history = (old.history || []).concat({ at, passed, total }).slice(-30);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify({ at, passed, total, ms: at - this.t0, site: process.env.SITE, run, checks: [...by.values()], history }, null, 1));
  }
}
