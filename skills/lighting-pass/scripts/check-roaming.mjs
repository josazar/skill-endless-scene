#!/usr/bin/env node
// Offline check of the roaming-lights block: simulated rides at 60 Hz, no Spline needed (Node 18+, no packages).
//   node check-roaming.mjs [path/to/roaming-lights.js | document.html] [--mutate]
// Reads the block between ROAMING-LIGHTS-BEGIN and -END (so it also checks the copy inside your document).
// --mutate injects known bugs one at a time; each must make at least one check fail.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const mutate = args.includes('--mutate');
const path = args.find((a) => !a.startsWith('--')) || join(here, 'roaming-lights.js');
const text = readFileSync(path, 'utf8');
const m = text.match(/\/\/ ROAMING-LIGHTS-BEGIN[\s\S]*?\/\/ ROAMING-LIGHTS-END/);
if (!m) { console.error('FAIL: no ROAMING-LIGHTS-BEGIN .. END block in ' + path); process.exit(1); }
const block = m[0];

const load = (src) => new Function(src + '\nreturn { ROAM_SETTINGS, roamCheck, createRoamingLights, startRoamingLights };')();
const deepFreeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; };
const settings = (lights, extra = {}) => deepFreeze({
  unit: 100, lights, swap: { rate: 8, lead: 1.4, floor: 0.02, swing: 100 }, clear: 4, cap: 0.64, park: [0, -50, 0], ...extra
});
const HEAD = { name: 'Warm', kind: 'head', reach: 30, cone: [60, 120], mode: 'follow' };
const lvl = (K, s, sub) => {                                     // the wanted level, written independently of the block
  const dx = sub.x - s.x, dz = sub.z - s.z, d = Math.max(Math.hypot(dx, dz), 1e-3);
  let cone = 1;
  if (s.ax || s.az) {
    const off = Math.acos(Math.max(-1, Math.min(1, (dx * s.ax + dz * s.az) / d))) * 180 / Math.PI;
    const u = Math.max(0, Math.min(1, (off - K.cone[0]) / (K.cone[1] - K.cone[0]))); cone = 1 - u * u * (3 - 2 * u);
  }
  return cone * Math.max(0, 1 - d / K.reach) ** 2;
};
const effective = (K, p, sub) => Math.max(0, 1 - Math.hypot(p[0] - sub.x, p[2] - sub.z) / K.reach) ** 2;
const bearing = (p, sub) => Math.atan2(p[2] - sub.z, p[0] - sub.x);
const angle = (a, b) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) * 180 / Math.PI;

// A ride: the subject at 8 m/s along +x past cars parked on alternating sides, headlamps facing it.
function ride(R, S, seconds = 30, extra = () => []) {
  const roam = R.createRoamingLights(S), K = S.lights[0], dt = 1 / 60, rows = [];
  const parked = []; for (let i = 0; i < 12; i++) parked.push({ x: 15 + i * 18, y: 0.66, z: i % 2 ? 3.5 : -3.5, ax: -1, az: 0, kind: 'head' });
  for (let f = 0; f < seconds * 60; f++) {
    const t = f * dt, sub = { x: 8 * t, y: 1, z: 0 }, src = parked.concat(extra(t));
    const p = roam.step(dt, sub, src)[0], want = Math.max(0, ...src.filter((s) => s.kind === K.kind).map((s) => lvl(K, s, sub)));
    rows.push({ t, sub, p, eff: effective(K, p, sub), want, st: roam.state()[0], src });
  }
  return rows;
}

function checks(R) {
  const fails = [];
  const ok = (cond, what) => { if (!cond) fails.push(what); };
  // 1. settings
  ok(R.roamCheck(R.ROAM_SETTINGS).length === 0, 'the shipped settings pass roamCheck');
  ok(R.roamCheck({ ...R.ROAM_SETTINGS }).length > 0, 'unfrozen settings are refused');
  ok(R.roamCheck(settings([{ ...HEAD, cone: [120, 60] }])).length > 0, 'a falling cone is refused');
  // 2-3. a ride: no jump, no flash
  const S = settings([HEAD]), rows = ride(R, S);
  let jump = 0, flash = 0;   // jump: how much more the light changed in one frame than the best source itself did
  for (let i = 1; i < rows.length; i++) { jump = Math.max(jump, Math.abs(rows[i].eff - rows[i - 1].eff) - Math.abs(rows[i].want - rows[i - 1].want)); flash = Math.max(flash, rows[i].eff - rows[i].want); }
  ok(jump < 0.1, 'no blink between frames on a ride (largest step beyond the sources ' + jump.toFixed(3) + ')');
  ok(flash < 0.02, 'never brighter than the best source (largest excess ' + flash.toFixed(3) + ')');
  ok(rows.some((r) => r.eff > 0.3), 'the ride lights the subject at some point');
  // 4-5. settled: on the lamp inside the cone; the distance encodes the level outside it
  {
    const roam = R.createRoamingLights(S), sub = { x: 0, y: 1, z: 0 };
    const lamp = { x: 10, y: 0.66, z: 0, ax: -1, az: 0, kind: 'head' };
    let p; for (let f = 0; f < 120; f++) p = roam.step(1 / 60, sub, [lamp])[0];
    ok(Math.hypot(p[0] - lamp.x, p[2] - lamp.z) < 0.01 && Math.abs(p[1] - lamp.y) < 0.01, 'settled inside the cone: the light sits on the lamp');
    const side = { x: 6, y: 0.66, z: 0, ax: 0, az: 1, kind: 'head' };     // subject 90 deg off this lamp's axis: cone 0.5
    const roam2 = R.createRoamingLights(S); for (let f = 0; f < 240; f++) p = roam2.step(1 / 60, sub, [side])[0];
    ok(Math.abs(effective(HEAD, p, sub) - lvl(HEAD, side, sub)) < 1e-3, 'settled outside the cone: level at the subject = cone x falloff');
  }
  // 6. parked with nothing to light
  {
    const roam = R.createRoamingLights(S), sub = { x: 0, y: 1, z: 0 };
    let p; for (let f = 0; f < 60; f++) p = roam.step(1 / 60, sub, [{ x: 5, y: 0.66, z: 0, ax: 0, az: 0, kind: 'head' }])[0];
    for (let f = 0; f < 240; f++) p = roam.step(1 / 60, sub, [])[0];
    ok(p[0] === 0 && p[1] === -50 && p[2] === 0, 'with no source the light backs out and parks');
    ok(R.createRoamingLights(S).step(1 / 60, null, [])[0][1] === -50, 'with no subject the light parks');
  }
  // 7. same-side handover: no dark gap
  {
    const roam = R.createRoamingLights(S); let gap = 1;
    for (let f = 0; f < 600; f++) {
      const t = f / 60, sub = { x: 0, y: 1, z: 0 };
      const a = { x: 6, y: 0.66, z: -2 + 0.5 * t, ax: 0, az: 0, kind: 'head' }, b = { x: 6, y: 0.66, z: 3 - 0.4 * t, ax: 0, az: 0, kind: 'head' };
      const A = { ...a, x: 6 + t * 1.2 }, B = { ...b, x: 12 - t * 0.6 };                 // A leaves, B comes in, same side
      const p = roam.step(1 / 60, sub, [A, B])[0];
      if (f > 60 && lvl(HEAD, A, sub) > 0.15 && lvl(HEAD, B, sub) > 0.15) gap = Math.min(gap, effective(HEAD, p, sub));
    }
    ok(gap > 0.1, 'same-side handover keeps the subject lit (lowest ' + gap.toFixed(3) + ')');
  }
  // 8. wide swing: the light never sweeps round the subject while in range
  {
    const roam = R.createRoamingLights(S), sub = { x: 0, y: 1, z: 0 };
    const A = { id: 'a', x: 5, y: 0.66, z: 0, ax: 0, az: 0, kind: 'head' }, B = { id: 'b', x: -5, y: 0.66, z: 0.5, ax: 0, az: 0, kind: 'head' };
    let worst = 0;
    for (let f = 0; f < 300; f++) {
      const p = roam.step(1 / 60, sub, f < 60 ? [A] : [B])[0];
      if (effective(HEAD, p, sub) > 0.01) worst = Math.max(worst, Math.min(angle(bearing(p, sub), bearing([A.x, 0, A.z], sub)), angle(bearing(p, sub), bearing([B.x, 0, B.z], sub))));
    }
    ok(worst < 10, 'a wide handover backs out of range before turning (worst ' + worst.toFixed(1) + ' deg off both sources while lit)');
  }
  // 9. hysteresis: two near-equal sources do not make the light flap
  {
    const roam = R.createRoamingLights(S), sub = { x: 0, y: 1, z: 0 }; let swaps = 0, prev = -2;
    for (let f = 0; f < 600; f++) {
      const w = 0.3 * Math.sin(f * 0.7);
      const p = roam.step(1 / 60, sub, [{ x: 6 + w, y: 0.66, z: 2, ax: 0, az: 0, kind: 'head' }, { x: 6 - w, y: 0.66, z: -2, ax: 0, az: 0, kind: 'head' }]);
      const s = roam.state()[0].source; if (s !== prev && prev !== -2) swaps++; prev = s;
    }
    ok(swaps <= 1, 'no flapping between two near-equal sources (' + swaps + ' swaps in 10 s)');
  }
  // 10. two lights of one kind take two different sources
  {
    const S2 = settings([{ ...HEAD, name: 'A' }, { ...HEAD, name: 'B' }]), roam = R.createRoamingLights(S2), sub = { x: 0, y: 1, z: 0 };
    let P; for (let f = 0; f < 120; f++) P = roam.step(1 / 60, sub, [{ x: 5, y: 0.66, z: 2, ax: 0, az: 0, kind: 'head' }, { x: 5, y: 0.66, z: -2, ax: 0, az: 0, kind: 'head' }]);
    ok(Math.abs(P[0][2] - P[1][2]) > 3, 'two lights of one kind sit on two different sources');
  }
  // 11. merge mode: a row of fixtures becomes one light on their weighted bearing, level capped
  {
    const K = { ...HEAD, name: 'M', kind: 'lamp', mode: 'merge', reach: 20 }, S3 = settings([K]), roam = R.createRoamingLights(S3), sub = { x: 0, y: 1, z: 0 };
    let p; for (let f = 0; f < 240; f++) p = roam.step(1 / 60, sub, [{ x: 3, y: 6, z: 3, ax: 0, az: 0, kind: 'lamp' }, { x: 3, y: 6, z: -3, ax: 0, az: 0, kind: 'lamp' }])[0];
    ok(Math.abs(p[2]) < 0.01 && p[0] > 0, 'merge: two symmetric fixtures give a light between them');
    ok(Math.abs(effective(K, p, sub) - 0.64) < 1e-3, 'merge: the summed level is capped');
  }
  // 12. the driver: units, no bridge call while still, a missing light reported
  return Promise.resolve().then(async () => {
    const calls = [], frames = []; let problem = null;
    globalThis.requestAnimationFrame = (fn) => frames.push(fn);
    const spline = { findObjectByName: async (n) => (n === 'Warm' ? { id: 'id-warm' } : null), updateObject: (id, v) => calls.push([id, v]) };
    const sub = { x: 1, y: 1, z: 0 }, src = [{ x: 4, y: 0.66, z: 0, ax: -1, az: 0, kind: 'head' }];
    const roam = await R.startRoamingLights(spline, S, () => sub, () => src, (p) => { problem = p; });
    ok(!!roam && !problem, 'the driver starts when the light exists');
    for (let f = 0; f < 200 && frames.length; f++) frames.shift()(f * 16.7);
    const lastCall = calls[calls.length - 1];
    ok(lastCall && lastCall[0] === 'id-warm' && Math.abs(lastCall[1].position.x - 400) < 1 && Math.abs(lastCall[1].position.y - 66) < 1, 'the driver writes positions in scene units on the lamp');
    const n = calls.length; for (let f = 0; f < 30 && frames.length; f++) frames.shift()((200 + f) * 16.7);
    ok(calls.length === n, 'no bridge call while the light is still');
    const none = await R.startRoamingLights({ ...spline, findObjectByName: async () => null }, S, () => sub, () => src, (p) => { problem = p; });
    ok(none === null && /no light named/.test(problem || ''), 'a missing editor light is reported, not ignored');
    return fails;
  });
}

const MUTATIONS = [
  ['level encoded linearly in distance', 'K.reach * (1 - Math.sqrt(Math.max(0, Math.min(1, w))))', 'K.reach * (1 - Math.max(0, Math.min(1, w)))'],
  ['handover snaps instead of easing', 'L.ob *= 1 - k; L.od *= 1 - k; L.oy *= 1 - k;', 'L.ob = L.od = L.oy = 0;'],
  ['no back-out on a wide swing', 'if (swing > S.swap.swing) L.phase = \'out\';', 'if (false) L.phase = \'out\';'],
  ['no hysteresis', 'bestR.level > W.lead * own.level + W.floor', 'bestR.level > own.level'],
  ['never parks', 'out.push(L.out ? S.park.slice()', 'out.push(false ? S.park.slice()'],
  ['driver forgets the unit', 'x: p[0] * S.unit, y: p[1] * S.unit', 'x: p[0], y: p[1]'],
  ['two lights share a source', 'if (s.kind !== K.kind || taken.has(key)) continue;', 'if (s.kind !== K.kind) continue;'],
  ['merge forgets the cap', 'level: Math.min(S.cap, energy)', 'level: energy']
];

const fails = await checks(load(block));
if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('ok: roaming lights, 20 checks');
if (mutate) {
  let missed = 0;
  for (const [name, from, to] of MUTATIONS) {
    if (!block.includes(from)) { console.log('MUTATION ANCHOR MISSING: ' + name); missed++; continue; }
    let f; try { f = await checks(load(block.replace(from, to))); } catch (e) { f = ['threw: ' + e.message]; }
    console.log((f.length ? 'caught  ' : 'MISSED  ') + name + (f.length ? ' (' + f[0] + ')' : ''));
    if (!f.length) missed++;
  }
  if (missed) { console.log(missed + ' mutation(s) not caught'); process.exit(1); }
  console.log('ok: ' + MUTATIONS.length + ' of ' + MUTATIONS.length + ' mutations caught');
}
