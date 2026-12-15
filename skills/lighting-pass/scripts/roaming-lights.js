// ROAMING-LIGHTS-BEGIN
// A few real point lights, made once in the editor (shadows off), moved each frame so the subject is lit by the
// sources around it (car lamps, street lamps, fixtures) that are drawn as cards and shader terms.
//
// Why moved, not dimmed: the document cannot set a light's intensity at runtime, so a light's level at the subject is
// set by its distance. A point light with decay 2 falls off as (1 - d / range)^2 over its range (measured in Play), so
// a wanted level w in 0..1 is the distance range * (1 - sqrt(w)) along the source's bearing.
//
// Paste this block into the scene's HTML-content document, then call
//   const roam = await startRoamingLights(spline, ROAM_SETTINGS, getSubject, getSources, onProblem);
// getSubject() -> { x, y, z } in metres, world (the point to light: chest height of a character, or null)
// getSources() -> [{ id, x, y, z, ax, az, kind }] in metres, world: lamp position, unit beam axis in plan (ax, az; 0, 0
//                 for a lamp that shines all round), kind = which light may take it ('head', 'tail', 'lamp' ...), id =
//                 a stable key (optional: without it the index is the key, so keep the list's order fixed)
// Both are read every frame: return arrays you reuse, never something you build with the bridge (async, lags).
// Lab hooks on the returned object: state(), off(true|false), pin(i, [x, y, z] | null).

const ROAM_SETTINGS = Object.freeze({
  unit: 100,                                   // scene units per metre
  lights: Object.freeze([
    // name: the editor light; reach: its range in metres (the editor light's `distance` / unit: keep them equal);
    // cone: full level inside the first angle off the source's axis, none past the second (degrees; wide cones give
    // the side spill that a chase camera actually sees); mode 'follow' = the single best source, 'merge' = all
    // sources of the kind summed into one light (a row of fixtures).
    Object.freeze({ name: 'Roam Light Warm', kind: 'head', reach: 30, cone: Object.freeze([60, 120]), mode: 'follow' }),
    Object.freeze({ name: 'Roam Light Red', kind: 'tail', reach: 15, cone: Object.freeze([70, 120]), mode: 'follow' })
  ]),
  swap: Object.freeze({ rate: 8, lead: 1.4, floor: 0.02, swing: 100 }),
  // rate: how fast a light eases to its place during a handover (1/s); a light leaves its source once another
  // source's level passes lead x its own + floor, or its own falls under floor / 2; swing: a handover that turns the
  // light further round the subject than this (degrees) backs out of range first, then comes in from the new side.
  clear: 4,                                    // how far past its reach a light backs out (m)
  cap: 0.64,                                   // 'merge' mode: the summed level is capped here before it sets the distance
  park: Object.freeze([0, -50, 0])             // where an idle light waits (m): out of range of everything you see
});

function roamCheck(S) {
  const bad = [];
  const frozen = (o) => o && Object.isFrozen(o);
  if (!frozen(S) || !frozen(S.lights) || !frozen(S.swap) || !S.lights.every((K) => frozen(K) && frozen(K.cone))) bad.push('settings are not frozen');
  if (!(S.unit > 0)) bad.push('unit > 0');
  S.lights.forEach((K, i) => {
    if (!(typeof K.name === 'string' && K.name && typeof K.kind === 'string')) bad.push('light ' + i + ': name and kind');
    if (!(K.reach > 1)) bad.push('light ' + i + ': reach > 1 m');
    if (!(K.cone[0] >= 0 && K.cone[1] > K.cone[0] && K.cone[1] <= 180)) bad.push('light ' + i + ': a rising cone within 0 .. 180 deg');
    if (!(K.mode === 'follow' || K.mode === 'merge')) bad.push('light ' + i + ": mode 'follow' or 'merge'");
  });
  const W = S.swap;
  if (!(W.rate > 0 && W.lead >= 1 && W.floor > 0 && W.floor < 0.5 && W.swing > 0 && W.swing <= 180)) bad.push('swap: rate > 0, lead >= 1, floor in 0 .. 0.5, swing in 0 .. 180');
  if (!(S.clear >= 1 && S.cap > 0 && S.cap < 1 && S.park.length === 3)) bad.push('clear >= 1, cap in 0 .. 1, park [x, y, z]');
  return bad;
}

function createRoamingLights(S) {
  const smooth = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));          // shortest signed turn a -> b (rad)
  // How much one source reaches the subject, in plan view: level 0..1, its bearing from the subject, its distance.
  function reachOf(K, s, sub) {
    const dx = sub.x - s.x, dz = sub.z - s.z, dist = Math.max(Math.hypot(dx, dz), 1e-3);
    let cone = 1;
    if (s.ax || s.az) {
      const off = Math.acos(Math.max(-1, Math.min(1, (dx * s.ax + dz * s.az) / dist))) * 180 / Math.PI;
      cone = 1 - smooth(K.cone[0], K.cone[1], off);
    }
    const fall = Math.pow(Math.max(0, 1 - dist / K.reach), 2);
    return { level: cone * fall, bearing: Math.atan2(-dz, -dx), dist, y: s.y };
  }
  // The distance from the subject that gives level w with the light's own falloff.
  const distFor = (K, w) => K.reach * (1 - Math.sqrt(Math.max(0, Math.min(1, w))));
  const state = S.lights.map(() => ({ src: null, bearing: 0, dist: Infinity, y: 0, out: true, phase: 'track', handover: false, ob: 0, od: 0, oy: 0, easing: false, level: 0 }));
  const pins = S.lights.map(() => null);
  let off = false;

  // A source is known by its `id` when it has one, else by its index: keep the list's order fixed between frames.
  function follow(K, L, i, sub, sources, taken) {
    let own = null, best = null, bestR = null;
    for (let j = 0; j < sources.length; j++) {
      const s = sources[j], key = s.id !== undefined ? s.id : j;
      if (s.kind !== K.kind || taken.has(key)) continue;
      const r = reachOf(K, s, sub);
      if (key === L.src) own = r;
      if (r.level > 0 && (!bestR || r.level > bestR.level)) { best = key; bestR = r; }
    }
    let target = own, src = L.src;
    const W = S.swap;
    if (!own || own.level < W.floor / 2 || (bestR && best !== L.src && bestR.level > W.lead * own.level + W.floor)) {
      if (src !== best) L.handover = true;
      src = best; target = bestR;
    }
    if (src !== null) taken.add(src);
    L.src = src;
    return target;
  }

  function merge(K, sub, sources) {
    let energy = 0, vx = 0, vz = 0, vy = 0;
    for (const s of sources) {
      if (s.kind !== K.kind) continue;
      const r = reachOf(K, s, sub);
      if (!r.level) continue;
      energy += r.level; vx += Math.cos(r.bearing) * r.level; vz += Math.sin(r.bearing) * r.level; vy += r.y * r.level;
    }
    if (!energy || Math.hypot(vx, vz) < 1e-9) return null;
    return { level: Math.min(S.cap, energy), bearing: Math.atan2(vz, vx), y: vy / energy };
  }

  function step(dt, sub, sources) {
    const taken = new Set(), k = 1 - Math.exp(-S.swap.rate * Math.max(0, dt)), out = [];
    S.lights.forEach((K, i) => {
      const L = state[i], away = K.reach + S.clear;
      if (pins[i]) { out.push(pins[i].slice()); L.level = 0; return; }
      if (!sub) { L.out = true; L.src = null; L.level = 0; out.push(S.park.slice()); return; }   // no subject yet: park
      const target = off ? null : (K.mode === 'merge' ? merge(K, sub, sources) : follow(K, L, i, sub, sources, taken));
      if (!target) {                                     // nothing to light: back out, then park
        L.phase = 'track'; L.ob = L.od = L.oy = 0;
        if (!L.out) { L.dist += (away - L.dist) * k; if (L.dist > away - 0.05) L.out = true; }
      } else {
        const want = distFor(K, target.level);
        if (L.out) {                                     // coming in from out of range, on the source's bearing
          L.out = false; L.phase = 'track'; L.ob = 0; L.od = away - want; L.oy = 0; L.handover = false;
        } else if (L.handover) {                         // a new source: start from where the light is now
          L.handover = false;
          const swing = Math.abs(turn(L.bearing, target.bearing)) * 180 / Math.PI;
          if (swing > S.swap.swing) L.phase = 'out';
          else { L.phase = 'track'; L.ob = turn(target.bearing, L.bearing); L.od = L.dist - want; L.oy = L.y - target.y; }
        }
        if (L.phase === 'out') {
          // too wide a turn round the subject: leave range on the old bearing, then come in on the new one
          L.dist += (away - L.dist) * k;
          if (L.dist > K.reach) { L.phase = 'track'; L.ob = 0; L.od = L.dist - want; L.oy = 0; }
        }
        if (L.phase === 'track') {
          // follow the source exactly; what is left of the handover is an offset that decays at swap.rate
          L.ob *= 1 - k; L.od *= 1 - k; L.oy *= 1 - k;
          L.bearing = target.bearing + L.ob; L.dist = Math.max(0, want + L.od); L.y = target.y + L.oy;
        }
      }
      L.easing = L.phase === 'out' || Math.abs(L.od) > 0.05 || Math.abs(L.ob) > 0.02;
      L.level = L.out ? 0 : Math.pow(Math.max(0, 1 - L.dist / K.reach), 2);
      out.push(L.out ? S.park.slice() : [sub.x + Math.cos(L.bearing) * L.dist, L.y, sub.z + Math.sin(L.bearing) * L.dist]);
    });
    return out;
  }

  return {
    step,
    state: () => state.map((L, i) => ({ name: S.lights[i].name, source: L.src, level: L.level, easing: L.easing, out: L.out })),
    off: (v = true) => { off = !!v; },
    pin: (i, p) => { pins[i] = p ? p.slice() : null; }
  };
}

async function startRoamingLights(spline, S, getSubject, getSources, onProblem) {
  const problems = roamCheck(S);
  const ids = [];
  for (const K of S.lights) {
    const o = await spline.findObjectByName(K.name);
    if (!o) problems.push('no light named "' + K.name + '" (make it in the editor: point light, shadows off)');
    else ids.push(o.id);
  }
  if (problems.length) { onProblem && onProblem('roaming lights: ' + problems.join('; ')); return null; }
  const roam = createRoamingLights(S), sent = ids.map(() => null);
  let last = 0, failed = false;
  function frame(now) {
    if (failed) return;
    try {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
      const P = roam.step(dt, getSubject(), getSources() || []);
      P.forEach((p, i) => {
        if (!p.every(Number.isFinite)) throw Error('a light position is not a number (' + S.lights[i].name + ')');
        const q = sent[i];
        if (q && Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]) < 1e-4) return;   // parked or still: no bridge call
        spline.updateObject(ids[i], { position: { x: p[0] * S.unit, y: p[1] * S.unit, z: p[2] * S.unit } });
        sent[i] = p;
      });
    } catch (e) { failed = true; onProblem && onProblem('roaming lights stopped: ' + e.message); return; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return roam;
}
// ROAMING-LIGHTS-END
