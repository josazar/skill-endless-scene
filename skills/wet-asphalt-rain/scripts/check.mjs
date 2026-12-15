#!/usr/bin/env node
// Offline check of a generated document, before any send:
//   node check.mjs <wet-road.html>            syntax, settings, every material built against a TSL stub, periodicity
//   node check.mjs <wet-road.html> --mutate   the same, plus deliberate bugs that each must be caught (run once per change of the checks)
// The TSL stub throws when a node is used as a JS number (`0.5 - node` compiles to NaN in Spline, silently).
import fs from 'fs';

const [docPath, flag] = process.argv.slice(2);
if (!docPath) { console.error('usage: node check.mjs <wet-road.html> [--mutate]'); process.exit(2); }
const html = fs.readFileSync(docPath, 'utf8');
const m = html.match(/<script>\n([\s\S]*)\n<\/script>/);
if (!m) { console.log('FAIL no <script> block'); process.exit(1); }
const script = m[1];

const node = () => { const f = function () { return node(); }; return new Proxy(f, { get: (t, k) => k === Symbol.toPrimitive ? () => { throw new Error('a node used as a JS number'); } : k === 'value' ? { set() {}, x: 0, y: 0, z: 0, w: 0 } : node(), apply: () => node() }); };
const T = new Proxy({}, { get: () => node() });
const three = { tsl: T, MeshBasicNodeMaterial: function () { return {}; }, DoubleSide: 2 };

// Load the blocks with a browser and a bridge that never become ready: the top level runs (settings, checks), the boots wait.
function load(src, configOverride) {
  const banners = [];
  const sandbox = {
    window: {}, document: { getElementById: () => null, createElement: () => ({ style: {} }), body: { appendChild() {} }, querySelectorAll: () => [] },
    spline: { ready: new Promise(() => {}) }, console: { error() {}, log() {} }, setTimeout: (f) => f(), requestAnimationFrame() {}, performance: { now: () => 0 },
  };
  let body = src;
  if (configOverride) body = body.replace(/const WET_CONFIG = [^\n]*;/, 'const WET_CONFIG = ' + JSON.stringify(configOverride) + ';');
  const names = ['WET_CONFIG', 'WET_CORE', 'ROAD', 'ROAD_DEFAULTS', 'roadCheck', 'roadFactory', 'wetMerge', 'wetLock'];
  const rainNames = ['RAIN_DEFAULTS', 'rainCheck', 'rainQuads', 'rainWheelQuads', 'rainBodyQuads', 'rainStreakMaterial', 'rainSplashMaterial', 'rainWheelMaterial', 'rainBodyMaterial'];
  const hasRain = /WET-RAIN-BEGIN/.test(src), hasSubject = /WET-SUBJECT-BEGIN/.test(src);
  const exp = names.concat(hasRain ? rainNames : []).concat(hasSubject ? ['SUBJECT', 'subjectCheck'] : []);
  const fn = new Function(...Object.keys(sandbox), 'wetBannerHook', body.replace(/function wetBanner\(text\) \{/, 'function wetBanner(text) { wetBannerHook(text); return;') + '\nreturn { ' + exp.join(', ') + ' };');
  const lib = fn(...Object.values(sandbox), (t) => banners.push(t));
  return { lib, banners, hasRain, hasSubject, window: sandbox.window };
}

function checkAll(src, configOverride) {
  const fails = [];
  let L;
  try { L = load(src, configOverride); } catch (e) { return ['load: ' + e.message]; }
  const { lib, banners } = L;
  if (banners.length) fails.push(...banners.map((b) => 'banner at load: ' + b));
  const over = lib.WET_CONFIG || {};
  const rb = lib.roadCheck(lib.ROAD); if (rb.length) fails.push('road settings: ' + rb.join('; '));
  if (!Object.isFrozen(lib.ROAD) || !Object.isFrozen(lib.ROAD.wet.rough)) fails.push('road settings are not frozen');
  // the road material against the stub, and its periodicity on the core period
  const scales = { noise: [], period: [] };
  try { lib.roadFactory(lib.ROAD, {}, scales)(three); } catch (e) { fails.push('road material: ' + e.message); }
  for (const dbg of [2, 3, 4]) { try { lib.roadFactory(lib.wetLock(lib.wetMerge(lib.ROAD, { debug: dbg })), {}, { noise: [], period: [] })(three); } catch (e) { fails.push('road debug ' + dbg + ': ' + e.message); } }
  const whole = (v) => Math.abs(v - Math.round(v)) < 1e-6, P = lib.WET_CORE.period;
  const bad = scales.noise.filter((s) => !whole(P * s / 289)).map((s) => 'noise ' + s).concat(scales.period.filter((x) => !whole(P / x)).map((x) => 'length ' + x));
  if (bad.length) fails.push('patterns that do not repeat on the period ' + P + ' m: ' + bad.join(', '));
  if (!scales.noise.length || !scales.period.length) fails.push('no pattern scales registered');
  if (L.hasSubject) { const sb = lib.subjectCheck(lib.SUBJECT); if (sb.length) fails.push('subject: ' + sb.join('; '));
    const names = lib.SUBJECT.capsules.map((c) => c.name); if (new Set(names).size !== names.length) fails.push('subject capsule names must be unique');
    if (names.length > lib.ROAD.subject.max) fails.push('subject has ' + names.length + ' capsules, the road mirrors ' + lib.ROAD.subject.max); }
  if (L.hasRain) {
    const RS = lib.wetLock(lib.wetMerge(lib.RAIN_DEFAULTS, over.rain || {})), b = lib.rainCheck(RS, over.rain || {});
    if (b.length) fails.push('rain settings: ' + b.join('; '));
    const Un = { t: node(), dt: node(), ride: node(), off: [node(), node(), node(), node()], grade: node(), wc: [node(), node(), node(), node()], wv: node(), ba: Array.from({ length: 16 }, node), bb: Array.from({ length: 16 }, node), bodyA: node() };
    for (const debug of [false, true]) { const S1 = lib.wetMerge(RS, { debug });
      S1.streaks.forEach((Ly, i) => { try { lib.rainStreakMaterial(three, S1, Ly, i, Un); } catch (e) { fails.push('streaks ' + i + ': ' + e.message); } });
      try { lib.rainSplashMaterial(three, S1, Un); } catch (e) { fails.push('splashes: ' + e.message); }
      try { lib.rainWheelMaterial(three, S1, Un); } catch (e) { fails.push('wheel spray: ' + e.message); }
      try { lib.rainBodyMaterial(three, S1, Un); } catch (e) { fails.push('body drops: ' + e.message); } }
    const q = lib.rainQuads(5); if (q.vertices.length !== 60 || q.indices.length !== 30) fails.push('rain quads');
    const wq = lib.rainWheelQuads(RS.wheels), nq = 2 + 2 * (RS.wheels.drops[0] + RS.wheels.mists[0] + RS.wheels.drops[1] + RS.wheels.mists[1]); if (wq.vertices.length !== nq * 12) fails.push('wheel quads');
    const bq = lib.rainBodyQuads(RS.body, [1, 1, 2]); if (Math.abs(bq.vertices.length / 12 - 2 - RS.body.count) > 3) fails.push('body quads ' + (bq.vertices.length / 12 - 2) + ' vs ' + RS.body.count);
    const total = RS.streaks.reduce((a, Ly) => a + Math.round(Ly.count * RS.amount), 0) + Math.round(RS.splashes.count * RS.amount);
    if (total > 12000) fails.push('rain budget: ' + total + ' streak + splash quads (keep under 12000; amount scales them)');
  }
  return fails;
}

const fails = checkAll(script);
if (flag === '--mutate') {   // each deliberate bug must be caught; a check that catches none of them checks nothing
  const cfg0 = load(script).lib.WET_CONFIG;
  const mut = (name, over) => { const c = JSON.parse(JSON.stringify(cfg0)); for (const [k, v] of Object.entries(over)) c[k] = Object.assign({}, c[k] || {}, v); return [name, c]; };
  const cases = [
    mut('non-periodic noise (rough.streakX 41)', { road: { wet: Object.assign({}, (cfg0.road || {}).wet, { rough: Object.assign({}, ((cfg0.road || {}).wet || {}).rough, { streakX: 41 }) }) } }),
    mut('typo in a road key', { road: { halfWidht: 7 } }),
    mut('ragged at 0 (blanks the road)', { road: { wet: Object.assign({}, (cfg0.road || {}).wet, { ragged: 0 }) } }),
    mut('fog past the quad', { road: { sky: Object.assign({}, (cfg0.road || {}).sky, { fogFar: 400 }) } }),
    mut('rain count out of range', { rain: { streaks: [{ count: -1 }] } }),
    mut('rain over budget', { rain: { amount: 1, streaks: [{ count: 20000 }] } }),
    mut('glint cutoff above its input max (dead glints)', { road: { wet: Object.assign({}, (cfg0.road || {}).wet, { glintLo: 1.15 }) } }),
    mut('wheel spray mesh over the 60 000-vertex limit', { rain: { wheels: { drops: [4000, 4000] } } }),
  ];
  for (const [name, c] of cases) { const f = checkAll(script, c); if (!f.length) fails.push('mutation not caught: ' + name); else console.log('caught: ' + name + ' -> ' + f[0].slice(0, 110)); }
  // a node used as a number inside a material must be caught by the stub
  const broken = script.replace('const sheenLo = 0.62 - 0.17 * W.sheenCover', 'const sheenLo = 0.62 - T.float(0.17).mul(W.sheenCover)');
  if (broken === script) fails.push('mutation anchor for the stub not found');
  else { const f = checkAll(broken); if (!f.some((x) => /number/.test(x))) fails.push('mutation not caught: a node used as a JS number'); else console.log('caught: a node used as a JS number'); }
}
console.log(fails.length ? 'FAIL\n' + fails.join('\n') : 'ok: ' + docPath + ' (' + html.length + ' chars)');
process.exit(fails.length ? 1 : 0);
