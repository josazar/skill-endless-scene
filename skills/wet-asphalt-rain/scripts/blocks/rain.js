// WET-RAIN-BEGIN: falling rain, ground splashes, wheel spray and drops popping off the subject.
// How games do it: streaks are GPU particles recycled in a volume that wraps around the camera (toroidal: a streak that
// leaves one face re-enters on the other), stretched along their velocity RELATIVE to the camera (fall + wind + the ride:
// the world flows past, so the rain slants back), transparent, never thinner than ~1 px (thinner, temporal AA erases it:
// the width is clamped and the alpha cut by the same ratio). Splashes are short-lived quads snapped to the ground ahead
// of the camera, flowing with the road. Everything is placed in the vertex stage from a seed stored in the vertex
// position: one CustomMesh per layer, one draw call each, no CPU work per particle. Each quad writes positionPrevious (its
// corner one frame back along its own velocity), so temporal AA sees the true motion.
// Tuning in Play: window.WET_RAIN.set({ ... }) rebuilds every material with settings changed (no restart; a count needs one).
const RAIN_DEFAULTS = {
  on: true,
  amount: 0.6,                   // 0 .. 1: scales the streak and splash counts, and fades the streaks a little (x 0.6 + 0.4 amount)
  debug: false,                  // streaks magenta, splashes cyan, spray orange, body drops green, opaque: where each layer draws
  wind: [4, -3.5],               // m/s along x (travel; the ride's own speed is taken off it) and z (+ = right): slants the rain
  sway: [0.35, 0.7],             // turbulence: m/s of side sway, Hz
  shutter: 0.12,                 // s: streak length = relative speed x shutter (a camera's motion blur)
  minPx: 1.2,                    // no streak thinner than minPx device pixels
  colour: '#a9cfc9',             // the rain's colour: a light tint of the sky
  glint: [0.1, 2.5],             // share of streaks that catch a light, their brightness gain
  streaks: [                     // nested volumes: near (big, few) and far (many, thin). box: x along the view, y up, z across (m)
    { name: 'Rain Streaks Near', count: 900, box: [12, 8, 12], ahead: 0.35, fall: [7.5, 9.5], width: 0.006, alpha: 0.4, near: [0.6, 2.0] },
    { name: 'Rain Streaks Far', count: 1500, box: [70, 22, 60], ahead: 0.42, fall: [7.5, 9.5], width: 0.012, alpha: 0.38, near: [5, 9] },
  ],
  fog: [25, 70],                 // m: streaks fade out from / to (the road's fog hides what lies beyond)
  splashes: { name: 'Rain Splashes', count: 700, area: [1.5, 30, 9], life: [0.25, 0.45], size: [0.05, 0.11], alpha: 0.7, ring: 0.25, drops: 6, colour: '#cfe6e2', near: [0.4, 1.2] }, // size: the height (m) a splash's flecks reach
  wheels: { name: 'Rain Wheel Spray', on: true,   // water thrown off the road behind each wheel: droplet streaks + mist (needs WET_SUBJECT.wheels())
    speed: [1.5, 9],             // m/s of ride: spray starts, is full
    drops: [260, 140], mists: [24, 12],            // [rear, front] quads per wheel
    dropLife: [0.2, 0.5], mistLife: [0.35, 0.8],
    up: [0.06, 0.4], mistUp: [0.02, 0.1], frontUp: 0.6,   // launch rise, share of the ride speed
    keep: [0.15, 0.6], fan: [-0.04, 0.12], drag: [3, 7], mistDrag: 1.5, mistKeep: [0.6, 0.9],
    behind: 0.04, low: 0.01, tread: 0.04, outset: 0.01,  // m: born just behind and outside each tyre's contact; tread: the tyre's width
    drop: [0.002, 0.005], shutter: 0.022, maxStreak: 0.18, mistSize: [0.08, 0.4],
    dropAlpha: 0.6, mistAlpha: 0.12, colour: '#c3dcd8', mistColour: '#93aaa7', near: [0.3, 0.8],
    landing: [1.2, 3],           // after a jump (air() back to 0): extra spray x gain, decaying at rate /s
  },
  body: { name: 'Rain Body Splashes', on: true,   // cartoon drops popping off the subject where rain hits: sharp dots and short dashes on short arcs
    count: 700,                  // quads, shared between the subject's capsules by their splash weight (WET_SUBJECT.splash, default 1)
    weights: {},                 // per-capsule weights that override the subject's (e.g. { head: 0.4 })
    life: [0.07, 0.16],          // s
    speed: [0.2, 0.6], pop: 0.12, // m/s off the surface, + straight up
    up: 0.5, lit: 0.6, light: [-0.45, 0.85, 0.3],   // drops leave the upper and lit side: bias of the launch direction; direction to the light
    drag: 2.5,                   // /s: the air slows a drop, so it drifts back from the moving subject
    size: [0.0025, 0.009], sizeBias: 2, shutter: 0.015, maxDash: 0.03,   // m: drop width (sizeBias > 1: most small, a few fat); dash = speed x shutter, at most maxDash
    alpha: 0.95, colour: '#ffffff', minPx: 1.1, near: [0.25, 0.6],
  },
};
const RAIN_MAX_SEGS = 16;
function rainCheck(S, over) {   // loud at load: every setting present and sane, nothing extra
  const bad = wetUnknown(RAIN_DEFAULTS, over || {}).filter((k) => !/^body\.weights\./.test(k)).map((k) => 'unknown setting rain.' + k);
  const fin = Number.isFinite, inR = (v, lo, hi) => fin(v) && v >= lo && v <= hi, pair = (k, v, lo, hi) => { if (!(Array.isArray(v) && v.length === 2 && inR(v[0], lo, hi) && inR(v[1], lo, hi) && v[0] <= v[1])) bad.push(k + ' must be [a <= b] in ' + lo + ' .. ' + hi); };
  const c3 = (v) => /^#[0-9a-f]{6}$/i.test(v);
  if (!(Array.isArray(S.wind) && S.wind.length === 2 && S.wind.every((v) => inR(v, -20, 20)))) bad.push('wind must be [x, z] m/s');
  pair('sway', S.sway, 0, 10); pair('fog', S.fog, 0.5, 500);
  if (!inR(S.amount, 0, 1) || !inR(S.shutter, 0.001, 0.2) || !inR(S.minPx, 0.5, 4) || !inR(S.glint[0], 0, 1) || !inR(S.glint[1], 0, 10)) bad.push('amount 0 .. 1, shutter 0.001 .. 0.2 s, minPx 0.5 .. 4, glint [share 0 .. 1, gain 0 .. 10]');
  if (!c3(S.colour) || !c3(S.splashes.colour)) bad.push('colour, splashes.colour #rrggbb');
  if (!(Array.isArray(S.streaks) && S.streaks.length >= 1 && S.streaks.length <= 4)) bad.push('streaks must be 1 .. 4 layers');
  else S.streaks.forEach((L, i) => { const p = 'streaks[' + i + ']';
    if (typeof L.name !== 'string' || !L.name) bad.push(p + '.name');
    if (!(Number.isInteger(L.count) && L.count >= 1 && L.count <= 40000)) bad.push(p + '.count must be 1 .. 40000');
    if (!(Array.isArray(L.box) && L.box.length === 3 && L.box.every((v) => inR(v, 1, 400)))) bad.push(p + '.box must be 3 sizes in m');
    pair(p + '.fall', L.fall, 0.5, 30); pair(p + '.near', L.near, 0, 50);
    if (!inR(L.ahead, 0, 0.5) || !inR(L.width, 0.0005, 0.1) || !inR(L.alpha, 0, 1)) bad.push(p + ': ahead 0 .. 0.5, width 0.0005 .. 0.1 m, alpha 0 .. 1'); });
  const P = S.splashes;
  if (!(Number.isInteger(P.count) && P.count >= 0 && P.count <= 40000)) bad.push('splashes.count must be 0 .. 40000');
  if (!(Array.isArray(P.area) && P.area.length === 3 && P.area[0] >= 0 && P.area[1] > P.area[0] + 1 && P.area[2] > 0.5)) bad.push('splashes.area must be [from m, to m ahead, half width m]');
  pair('splashes.life', P.life, 0.05, 3); pair('splashes.size', P.size, 0.005, 1); pair('splashes.near', P.near, 0, 20);
  if (!inR(P.alpha, 0, 1) || !inR(P.ring, 0, 1) || !(Number.isInteger(P.drops) && P.drops >= 0 && P.drops <= 8)) bad.push('splashes.alpha 0 .. 1, ring 0 .. 1, drops 0 .. 8');
  const Wh = S.wheels;
  if (typeof Wh.on !== 'boolean' || typeof Wh.name !== 'string') bad.push('wheels: on, name');
  for (const k of ['speed', 'dropLife', 'mistLife', 'up', 'mistUp', 'keep', 'drag', 'mistKeep', 'drop', 'mistSize', 'near', 'landing']) pair('wheels.' + k, Wh[k], 0, 50);
  pair('wheels.fan', Wh.fan, -1, 1);
  if (!(Array.isArray(Wh.drops) && Array.isArray(Wh.mists) && [...Wh.drops, ...Wh.mists].every((n) => Number.isInteger(n) && n >= 0 && n <= 4000))) bad.push('wheels.drops / mists: [rear, front] counts 0 .. 4000');
  for (const k of ['frontUp', 'mistDrag', 'behind', 'low', 'tread', 'outset', 'shutter', 'maxStreak', 'dropAlpha', 'mistAlpha']) if (!inR(Wh[k], 0, 10)) bad.push('wheels.' + k + ' 0 .. 10');
  if (!c3(Wh.colour) || !c3(Wh.mistColour)) bad.push('wheels colours #rrggbb');
  // Spline refuses a CustomMesh over 60 000 vertices in Play: a quad is 4 vertices, each mesh has 2 bound quads
  const overMesh = (name, quads) => { if ((quads + 2) * 4 > 60000) bad.push(name + ': ' + quads + ' quads is over the 60 000-vertex mesh limit (14 998 quads)'); };
  if (Array.isArray(S.streaks)) S.streaks.forEach((L, i) => overMesh('streaks[' + i + ']', Math.round(L.count * S.amount)));
  overMesh('splashes', Math.round(P.count * S.amount));
  if (Array.isArray(Wh.drops) && Array.isArray(Wh.mists)) overMesh('wheel spray', 2 * (Wh.drops[0] + Wh.mists[0] + Wh.drops[1] + Wh.mists[1]));
  const Bd = S.body;
  if (typeof Bd.on !== 'boolean' || typeof Bd.name !== 'string' || !(Number.isInteger(Bd.count) && Bd.count >= 0 && Bd.count <= 8000)) bad.push('body: on, name, count 0 .. 8000');
  if (!Bd.weights || typeof Bd.weights !== 'object' || Object.values(Bd.weights).some((v) => !inR(v, 0, 10))) bad.push('body.weights: { capsule name: 0 .. 10 }');
  pair('body.life', Bd.life, 0.02, 3); pair('body.speed', Bd.speed, 0, 20); pair('body.size', Bd.size, 0.0005, 0.1); pair('body.near', Bd.near, 0, 10);
  for (const k of ['pop', 'up', 'lit', 'drag', 'shutter', 'maxDash', 'alpha', 'minPx', 'sizeBias']) if (!inR(Bd[k], 0, 20)) bad.push('body.' + k + ' 0 .. 20');
  if (!(Array.isArray(Bd.light) && Bd.light.length === 3 && Bd.light.every((v) => inR(v, -1, 1))) || !c3(Bd.colour)) bad.push('body.light [x, y, z], colour #rrggbb');
  return bad;
}

// The seed of each quad rides in its vertex positions (all 4 corners the same, in 0 .. 1 scaled to +-RAIN_BIG): the raw
// bounds are huge, so the mesh is never culled; the vertex stage reads the seed back and places the quad.
const RAIN_BIG = 1e5;
function rainRnd(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function rainQuads(count) {
  const n = count * 4, vertices = new Float32Array(n * 3), normals = new Float32Array(n * 3), uvs = new Float32Array(n * 2), indices = new Uint32Array(count * 6), rnd = rainRnd(0x9e3779b9);
  for (let q = 0; q < count; q++) {
    const s = [rnd(), rnd(), rnd()];
    if (q === 0) s.splice(0, 3, 0, 0, 0); if (q === 1) s.splice(0, 3, 1, 1, 1);   // the two extreme seeds: bounds always span the whole box
    for (let c = 0; c < 4; c++) { const v = q * 4 + c; for (let k = 0; k < 3; k++) vertices[v * 3 + k] = (s[k] * 2 - 1) * RAIN_BIG; normals[v * 3 + 1] = 1; uvs[v * 2] = c & 1; uvs[v * 2 + 1] = c >> 1; }
    indices.set([q * 4, q * 4 + 2, q * 4 + 1, q * 4 + 1, q * 4 + 2, q * 4 + 3], q * 6);
  }
  return { vertices, normals, uvs, indices };
}
// coded quads (spray, body drops): two far quads for wide bounds, then one quad per code in `list`, each with two dice
function rainCodedQuads(list, seed) {
  const count = list.length + 2, vertices = new Float32Array(count * 12), uvs = new Float32Array(count * 8), normals = new Float32Array(count * 12), indices = new Uint32Array(count * 6), rnd = rainRnd(seed);
  for (let q = 0; q < count; q++) {
    const far = q < 2 ? (q ? 1e6 : -1e6) : 0, a = q < 2 ? far : rnd(), b = q < 2 ? far : rnd(), code = q < 2 ? far : list[q - 2];
    for (let c = 0; c < 4; c++) { vertices.set([a, code, b], q * 12 + c * 3); uvs.set([c % 2, c >> 1], q * 8 + c * 2); normals[q * 12 + c * 3 + 1] = 1; }
    indices.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 1, q * 4 + 3, q * 4 + 2], q * 6);
  }
  return { vertices, uvs, normals, indices };
}
function rainWheelQuads(P) { const list = []; for (let w = 0; w < 4; w++) { const r = w < 2 ? 0 : 1; for (let i = 0; i < P.drops[r]; i++) list.push(w); for (let i = 0; i < P.mists[r]; i++) list.push(w + 4); } return rainCodedQuads(list, 0x2545f491); }
function rainBodyQuads(P, weights) { const tot = weights.reduce((a, w) => a + w, 0) || 1, list = []; weights.forEach((w, i) => { for (let j = 0, c = Math.round(P.count * w / tot); j < c; j++) list.push(i); }); return rainCodedQuads(list, 0x51ed270b); }

// Uniforms Un: t, dt, ride (x: ride speed m/s, y: px per m at 1 m, z: ground flow m), off[i] (wind drift), grade (sin, cos),
// wc[w] (wheel contact x, z units, wetness), wv (lateral m/s, clock, landing gain), ba / bb[i] (body segment ends in units, radius / on), bodyA.
function rainStreakMaterial(three, S, L, li, Un) {
  const T = three.tsl, m = new three.MeshBasicNodeMaterial(), UNIT = WET_CORE.unit;
  const lin = (hex) => [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
  const hash = (q) => T.fract(T.sin(T.dot(q, T.vec2(127.1, 311.7))).mul(43758.5453));
  const g = T.positionGeometry || T.attribute('position', 'vec3'), s = g.add(RAIN_BIG).div(2 * RAIN_BIG);
  const r1 = hash(s.xy), r2 = hash(s.yz.add(3.1)), r3 = hash(s.zx.add(7.7)), r4 = hash(s.xz.add(1.3));
  const B = T.vec3(L.box[0], L.box[1], L.box[2]), cam = T.cameraPosition.div(UNIT);
  const f = T.cameraWorldMatrix.mul(T.vec4(0, 0, -1, 0)).xyz, fh = T.normalize(T.vec3(f.x, 0, f.z).add(T.vec3(1e-4, 0, 0)));
  const centre = T.vec3(cam.x, L.box[1] * 0.5 - 0.3, cam.z).add(fh.mul(L.box[0] * L.ahead));   // the box rests on the ground, pushed ahead of the view
  const lo = centre.sub(B.mul(0.5)), O = Un.off[li], t = Un.t;
  const vf = T.mix(T.float(L.fall[0]), T.float(L.fall[1]), r1), ph = r2.mul(6.2832), w = T.float(2 * Math.PI * S.sway[1]).mul(r3.mul(0.6).add(0.7));
  const swayP = T.vec3(T.sin(t.mul(w).add(ph)), 0, T.cos(t.mul(w.mul(0.8)).add(ph))).mul(T.float(S.sway[0]).div(w));
  const swayV = T.vec3(T.cos(t.mul(w).add(ph)), 0, T.sin(t.mul(w.mul(0.8)).add(ph)).mul(-0.8)).mul(S.sway[0]);
  const gs = Un.grade.x, gc = Un.grade.y;   // a downhill grade: rain that falls straight down in the world leans uphill (-x) in the flat ground frame
  const raw = s.mul(B).add(T.vec3(O.x.sub(vf.mul(t).mul(gs)), vf.mul(t).mul(gc).negate(), O.y)).add(swayP);
  const p = lo.add(T.mod(raw.sub(lo), B));                                            // toroidal wrap around the moving box
  const V = T.vec3(T.float(S.wind[0]).sub(Un.ride.x).sub(vf.mul(gs)), vf.mul(gc).negate(), S.wind[1]).add(swayV);   // relative to the camera: the world flows back at the ride speed
  const speed = T.length(V), a = V.div(speed), len = speed.mul(S.shutter).mul(r4.mul(0.5).add(0.75));
  const toCam = cam.sub(p), d = T.length(toCam), side = T.normalize(T.cross(a, toCam.div(d)));
  const pxW = d.div(Un.ride.y), W = T.max(T.float(L.width), pxW.mul(S.minPx));        // never thinner than minPx device pixels
  const uv = T.uv(), corner = a.mul(uv.y.sub(0.5).mul(len)).add(side.mul(uv.x.sub(0.5).mul(W)));
  const world = p.add(corner);
  m.positionNode = T.Fn((b) => { const q = world.mul(UNIT).toVar(); if (b && b.needsPreviousData && b.needsPreviousData()) T.positionPrevious.assign(world.sub(V.mul(Un.dt)).mul(UNIT)); return q; })();
  // fragment: thin core across, tapered tail, brighter head; thin streaks keep their energy (alpha x width / drawn width)
  const x = uv.x.mul(2).sub(1), prof = T.float(1).sub(x.mul(x)).max(0), along = T.smoothstep(0, 0.35, uv.y).mul(T.smoothstep(1, 0.85, uv.y));
  const dw = T.positionWorld.div(UNIT).sub(cam), dd = T.length(dw), keep = T.min(T.float(1), T.float(L.width).div(dd.div(Un.ride.y).mul(S.minPx)));
  const rel = p.sub(centre).div(B), edge = T.smoothstep(0.5, 0.4, T.max(T.abs(rel.x), T.abs(rel.z)));
  const fade = T.smoothstep(L.near[0], L.near[1], dd).mul(T.smoothstep(S.fog[1], S.fog[0], dd)).mul(edge);
  const glint = T.step(T.float(1 - S.glint[0]), hash(s.yx.add(9.1))).mul(S.glint[1]).add(1);
  const c = lin(S.colour), col = T.vec3(c[0], c[1], c[2]).mul(glint).mul(uv.y.mul(0.5).add(0.75));
  const alpha = prof.mul(along).mul(keep).mul(fade).mul(L.alpha);
  m.colorNode = S.debug ? T.vec3(1, 0, 1) : col; m.opacityNode = S.debug ? T.step(0.02, prof.mul(along)).mul(0.9) : alpha.min(1);
  m.transparent = true; m.depthWrite = false; m.depthTest = true; m.side = three.DoubleSide; m.toneMapped = false; m.fog = false;
  m.castShadowPositionNode = T.vec3(0, 0, 0);
  return m;
}
function rainSplashMaterial(three, S, Un) {
  const T = three.tsl, m = new three.MeshBasicNodeMaterial(), UNIT = WET_CORE.unit, P = S.splashes;
  const lin = (hex) => [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
  const hash = (q) => T.fract(T.sin(T.dot(q, T.vec2(127.1, 311.7))).mul(43758.5453));
  const g = T.positionGeometry || T.attribute('position', 'vec3'), s = g.add(RAIN_BIG).div(2 * RAIN_BIG);
  const life = T.mix(T.float(P.life[0]), T.float(P.life[1]), hash(s.xy)), ph = Un.t.div(life).add(s.z), cyc = T.floor(ph), age = ph.sub(cyc);
  const k1 = hash(T.vec2(s.x.add(cyc.mul(0.137)), s.y)), k2 = hash(T.vec2(s.y.add(cyc.mul(0.311)), s.z.add(0.5))), k3 = hash(T.vec2(s.z, cyc.mul(0.071).add(s.x)));
  const cam = T.cameraPosition.div(UNIT), Lx = P.area[1] - P.area[0];
  // a new spot each cycle in an area ahead of the view (any heading: the camera may orbit), flowing back with the road (x)
  const fw = T.cameraWorldMatrix.mul(T.vec4(0, 0, -1, 0)).xyz, fh = T.normalize(T.vec3(fw.x, 0, fw.z).add(T.vec3(1e-4, 0, 0)));
  const mid = cam.add(fh.mul((P.area[0] + P.area[1]) * 0.5)), zHalf = T.mix(T.float(P.area[2]), T.float(Lx * 0.5), T.abs(fh.z));
  const gx = mid.x.sub(Lx * 0.5).add(T.mod(k1.mul(Lx).sub(Un.ride.z), Lx)), gz = mid.z.add(k2.mul(2).sub(1).mul(zHalf));
  const size = T.mix(T.float(P.size[0]), T.float(P.size[1]), k3), base = T.vec3(gx, 0.004, gz);
  const toCam = cam.sub(base), d = T.length(toCam), side = T.normalize(T.vec3(toCam.z, 0, toCam.x.negate()));
  const pxW = d.div(Un.ride.y), H = T.max(size, pxW.mul(4));                            // a far splash keeps 4 px
  const uv = T.uv(), world = base.add(side.mul(uv.x.sub(0.5).mul(H.mul(2.4)))).add(T.vec3(0, uv.y.mul(H.mul(1.4)), 0));
  m.positionNode = T.Fn((b) => { const q = world.mul(UNIT).toVar(); if (b && b.needsPreviousData && b.needsPreviousData()) T.positionPrevious.assign(world.add(T.vec3(Un.ride.x.mul(Un.dt), 0, 0)).mul(UNIT)); return q; })();
  // fragment, in splash units: u -1.2 .. 1.2 across, v 0 .. 1.4 up. A faint ring spreading on the water and a few flecks
  // thrown up and out on parabolas, each a short streak along its own velocity (a crown of arcs and walls read as faces)
  const u = uv.x.sub(0.5).mul(2.4), v = uv.y.mul(1.4), rr = age.sqrt().mul(0.9).add(0.1);
  const ring = T.smoothstep(0.12, 0.0, T.abs(T.length(T.vec2(u.div(rr), v.div(rr.mul(0.22)))).sub(1))).mul(T.smoothstep(0.6, 0.1, age)).mul(P.ring);
  let drops = T.float(0);
  for (let i = 0; i < P.drops; i++) {
    const hd = hash(T.vec2(k1.add(i * 0.37), k3.add(i * 0.53))), he = hash(T.vec2(k2.add(i * 0.71), hd));
    const sx = hd.mul(2).sub(1).mul(1.1), vy = he.mul(2.2).add(1.6), g2 = 6.4, rad = he.mul(0.025).add(0.025);
    const px = sx.mul(age), py = vy.mul(age).sub(age.mul(age).mul(g2 / 2)), wx = sx, wy = vy.sub(age.mul(g2));
    const ax = px.sub(wx.mul(0.08)), ay = py.sub(wy.mul(0.08)), bx = px.sub(ax), by = py.sub(ay), qx = u.sub(ax), qy = v.sub(ay);
    const h = T.clamp(qx.mul(bx).add(qy.mul(by)).div(bx.mul(bx).add(by.mul(by)).add(1e-5)), 0, 1), dl = T.length(T.vec2(qx.sub(bx.mul(h)), qy.sub(by.mul(h))));
    drops = drops.max(T.smoothstep(rad.mul(1.6), rad.mul(0.5), dl).mul(T.step(0, py)));   // gone once it falls back under the water line
  }
  const shape = ring.max(drops), keep = T.min(T.float(1), size.div(H));
  const dd = T.length(T.positionWorld.div(UNIT).sub(cam)), fade = T.smoothstep(P.near[0], P.near[1], dd).mul(T.smoothstep(S.fog[1], S.fog[0], dd));
  const alpha = shape.mul(T.float(1).sub(age).pow(0.8)).mul(keep.mul(0.7).add(0.3)).mul(fade).mul(P.alpha), c = lin(P.colour);
  m.colorNode = S.debug ? T.vec3(0, 1, 1) : T.vec3(c[0], c[1], c[2]); m.opacityNode = S.debug ? T.float(0.9) : alpha.min(1);
  m.transparent = true; m.depthWrite = false; m.depthTest = true; m.side = three.DoubleSide; m.toneMapped = false; m.fog = false;
  m.castShadowPositionNode = T.vec3(0, 0, 0);
  return m;
}
// Wheel spray: quads hold only dice (x, z) and a code (y: wheel + 4 x kind, kind 1 = mist), never written again. Each
// quad's age cycles on the clock; its flight (launch, linear drag, gravity) is worked out from the ride speed (the subject
// stays, the ground flows back at v), then placed at its wheel's contact. Droplets: camera-facing streaks along their
// motion relative to the subject, at least ~1.2 px wide (fainter by as much); mist: a soft puff riding in the wake.
function rainWheelMaterial(three, S, Un) {
  const T = three.tsl, P = S.wheels, m = new three.MeshBasicNodeMaterial(), UNIT = WET_CORE.unit, G = 9.81, one = T.float(1);
  const lin = (hex) => { const c = [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2)); return T.vec3(c[0], c[1], c[2]); };
  const g = T.positionGeometry || T.attribute('position', 'vec3'), corner = T.uv();
  const carried = (node) => (T.varying ? T.varying(node) : node.toVarying ? node.toVarying() : node);
  const dead = T.step(1e5, T.abs(g.x)), code = g.y, kind = T.floor(code.div(4)), wheel = code.sub(kind.mul(4)), mist = kind;
  const dice = (n) => T.fract(T.sin(g.x.mul(12.9898).add(g.z.mul(78.233)).add(code.mul(3.17)).add(n * 1.731)).mul(43758.5453));
  const pick = (a) => T.mix(T.mix(a[0], a[1], T.step(0.5, wheel)), T.mix(a[2], a[3], T.step(2.5, wheel)), T.step(1.5, wheel));
  const C = pick(Un.wc), contact = T.vec3(C.x, 0, C.y), wet = C.z, front = T.step(1.5, wheel), side = T.step(0.5, T.fract(wheel.mul(0.5))).mul(2).sub(1);
  const vx = Un.ride.x, vz = Un.wv.x, speed = T.abs(vx), clock = Un.wv.y;
  const life = T.mix(T.mix(T.float(P.dropLife[0]), T.float(P.dropLife[1]), dice(1)), T.mix(T.float(P.mistLife[0]), T.float(P.mistLife[1]), dice(1)), mist);
  const t = T.fract(clock.div(life).add(g.x)).mul(life), spent = t.div(life);
  const lift = speed.mul(T.mix(T.mix(T.float(P.up[0]), T.float(P.up[1]), T.pow(dice(4), 1.6)), T.mix(T.float(P.mistUp[0]), T.float(P.mistUp[1]), dice(4)), mist)).mul(T.mix(one, T.float(P.frontUp), front)).mul(Un.wv.z);
  const keep = T.mix(T.mix(T.float(P.keep[0]), T.float(P.keep[1]), dice(3)), T.mix(T.float(P.mistKeep[0]), T.float(P.mistKeep[1]), dice(3)), mist);
  const fan = T.mix(T.float(P.fan[0]), T.float(P.fan[1]), dice(5)).mul(side).mul(speed);
  const k = T.mix(T.mix(T.float(P.drag[0]), T.float(P.drag[1]), dice(6)), T.float(P.mistDrag), mist);
  const w0 = T.vec3(vx.mul(keep), lift, fan), decay = T.exp(k.negate().mul(t)), gone = one.sub(decay).div(k), car0 = T.vec3(vx, 0, vz);
  const flight = T.vec3(w0.x.mul(gone), w0.y.add(T.float(G).div(k)).mul(gone).sub(T.float(G).mul(t).div(k)), w0.z.mul(gone)).sub(car0.mul(t));   // m from its birth point
  const rel = T.vec3(w0.x.mul(decay), w0.y.add(T.float(G).div(k)).mul(decay).sub(T.float(G).div(k)), w0.z.mul(decay)).sub(car0);   // velocity relative to the subject
  const born = T.vec3(-P.behind, P.low, dice(7).sub(0.5).mul(P.tread)).add(T.vec3(0, 0, side.mul(P.outset)));
  const centre = born.add(flight).mul(UNIT).add(contact);
  const gate = T.smoothstep(dice(2).sub(0.06), dice(2), wet), show = gate.mul(T.smoothstep(0, 0.01, flight.y.add(P.low))).mul(one.sub(dead)).mul(T.step(0.002, gate));
  const toCamera = T.cameraPosition.sub(centre), far = T.length(toCamera), facing = toCamera.div(far);
  const relLen = T.length(rel).mul(P.shutter), tailScale = T.min(one, T.float(P.maxStreak).div(T.max(relLen, 0.001)));
  const tail = centre.sub(rel.mul(P.shutter * UNIT).mul(tailScale));
  const axisW = centre.sub(tail), axisLen = T.length(axisW), axis = axisW.div(T.max(axisLen, 0.0001));
  const sideW0 = T.cross(axis, facing), sideW = sideW0.div(T.max(T.length(sideW0), 0.0001));
  const pxW = far.div(Un.ride.y).mul(S.minPx), thick = T.mix(T.float(P.drop[0]), T.float(P.drop[1]), dice(8)).mul(UNIT), width = T.max(thick, pxW), thin = thick.div(width);
  const puff = T.mix(T.float(P.mistSize[0]), T.float(P.mistSize[1]), T.pow(spent, 0.6)).mul(dice(8).mul(0.5).add(0.75)).mul(UNIT);
  const right = T.normalize(T.cross(T.vec3(0, 1, 0), facing)), top = T.cross(facing, right);
  const across = corner.x.sub(0.5), along = corner.y.sub(0.5), drawn = show.mul(T.step(0.0005, show));
  const dropAt = centre.add(tail).mul(0.5).add(axis.mul(along.mul(axisLen.add(width.mul(2))))).add(sideW.mul(across.mul(width.mul(2))));
  const mistAt = centre.add(right.mul(across.mul(puff))).add(top.mul(along.mul(puff)));
  const at = T.mix(centre, T.mix(dropAt, mistAt, mist), drawn);   // a hidden quad folds to a point: no pixels
  m.positionNode = T.Fn((b) => { const q = at.toVar(); if (b && b.needsPreviousData && b.needsPreviousData()) T.positionPrevious.assign(at.add(rel.mul(Un.dt.mul(UNIT)).negate().mul(one.sub(mist)))); return q; })();
  m.castShadowPositionNode = T.vec3(0, 0, 0);
  const near = T.smoothstep(P.near[0] * UNIT, P.near[1] * UNIT, far);
  const fade = T.smoothstep(0, 0.08, spent).mul(T.pow(one.sub(spent), T.mix(T.float(1.2), T.float(1.6), mist)));
  const kept = carried(T.vec4(mist, 0, fade.mul(near).mul(drawn).mul(T.mix(thin.mul(P.dropAlpha), T.float(P.mistAlpha), mist)), dice(9)));
  const q = T.vec2(across, along).mul(2), r2 = T.dot(q, q);
  const streak = T.pow(T.clamp(one.sub(q.x.mul(q.x)), 0, 1), 2).mul(T.clamp(one.sub(q.y.mul(q.y)), 0, 1));
  const disc = T.pow(T.clamp(one.sub(r2), 0, 1), 3);
  m.colorNode = S.debug ? T.vec3(1, 0.5, 0) : T.mix(lin(P.colour), lin(P.mistColour), kept.x).mul(kept.w.mul(0.3).add(0.85));
  m.opacityNode = S.debug ? T.step(0.001, kept.z).mul(0.9) : T.mix(streak, disc, kept.x).mul(kept.z);
  m.transparent = true; m.depthWrite = false; m.depthTest = true; m.side = three.DoubleSide; m.toneMapped = false; m.fog = false;
  return m;
}
// Body drops: each quad holds its segment index (y) and two dice (x, z); every life cycle it is reborn at a new point on its
// capsule's surface, launched up and toward the light, flies a short arc (gravity, drag that leaves it behind the moving
// subject) and is drawn as a sharp capsule: a dot, or a dash along its motion when fast. No CPU per drop.
function rainBodyMaterial(three, S, Un) {
  const T = three.tsl, P = S.body, m = new three.MeshBasicNodeMaterial(), UNIT = WET_CORE.unit, G = 9.81, one = T.float(1);
  const lin = (hex) => { const c = [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2)); return T.vec3(c[0], c[1], c[2]); };
  const g = T.positionGeometry || T.attribute('position', 'vec3'), corner = T.uv();
  const carried = (node) => (T.varying ? T.varying(node) : node.toVarying ? node.toVarying() : node);
  const dead = T.step(1e5, T.abs(g.x)), seg = g.y;
  const pick = (arr) => { let r = arr[0]; for (let i = 1; i < arr.length; i++) r = T.mix(r, arr[i], T.step(i - 0.5, seg)); return r; };
  const A = pick(Un.ba), B = pick(Un.bb);
  const life = T.mix(T.float(P.life[0]), T.float(P.life[1]), T.fract(g.z.mul(7.31).add(g.x.mul(3.7))));
  const ph = Un.t.div(life).add(g.x), cyc = T.floor(ph), spent = T.fract(ph), t = spent.mul(life);
  const h = (n) => T.fract(T.sin(g.x.mul(127.1).add(g.z.mul(311.7)).add(cyc.mul(74.7)).add(n * 19.19)).mul(43758.5453));
  const cz = h(1).mul(2).sub(1), th = h(2).mul(6.2832), sr = T.sqrt(T.max(one.sub(cz.mul(cz)), 0));
  const Lw = Math.hypot(...P.light), Ld = T.vec3(P.light[0] / Lw, P.light[1] / Lw, P.light[2] / Lw);
  const n0 = T.vec3(sr.mul(T.cos(th)), cz, sr.mul(T.sin(th))), n = T.normalize(n0.add(T.vec3(0, P.up, 0)).add(Ld.mul(P.lit)));
  const facing = T.smoothstep(-0.2, 0.7, n.y.add(T.dot(n, Ld).mul(0.5)));   // rain lands on what faces up (and the lit side reads)
  const hit = T.step(h(3), facing).mul(B.w).mul(Un.bodyA.x).mul(one.sub(dead));
  const base = T.mix(A.xyz, B.xyz, h(4)).add(n.mul(A.w.mul(1.08 * UNIT)));
  const k = T.float(P.drag), v = Un.ride.x, sp = T.mix(T.float(P.speed[0]), T.float(P.speed[1]), h(5));
  const vel0 = n.mul(sp).add(T.vec3(0, P.pop, 0)), decay = T.exp(k.negate().mul(t)), gone = one.sub(decay).div(k);
  const fly = vel0.mul(t).add(T.vec3(v.negate().mul(t.sub(gone)), T.float(-0.5 * G).mul(t).mul(t), 0));   // m: the drop leaves at the subject's speed, the air slows it
  const rv = vel0.add(T.vec3(v.negate().mul(one.sub(decay)), T.float(-G).mul(t), 0));
  const centre = base.add(fly.mul(UNIT));
  const toCam = T.cameraPosition.sub(centre), far = T.length(toCam), look = toCam.div(far);
  const dash = T.min(T.length(rv).mul(P.shutter), T.float(P.maxDash)).mul(UNIT), axis = T.normalize(rv.add(T.vec3(0, 1e-5, 0)));
  const side0 = T.cross(axis, look), side = side0.div(T.max(T.length(side0), 0.0001));
  const pxW = far.div(Un.ride.y).mul(P.minPx * 0.5), thick = T.mix(T.float(P.size[0]), T.float(P.size[1]), T.pow(h(6), P.sizeBias)).mul(UNIT * 0.5), w = T.max(thick, pxW);
  const across = corner.x.sub(0.5), along = corner.y.sub(0.5), Lq = dash.add(w.mul(2));
  const shown = hit.mul(T.step(0.0005, hit));
  const at = T.mix(centre, centre.sub(axis.mul(dash.mul(0.5))).add(axis.mul(along.mul(Lq))).add(side.mul(across.mul(w.mul(2)))), shown);
  m.positionNode = T.Fn((b) => { const q = at.toVar(); if (b && b.needsPreviousData && b.needsPreviousData()) T.positionPrevious.assign(at.sub(rv.mul(Un.dt.mul(UNIT)))); return q; })();
  m.castShadowPositionNode = T.vec3(0, 0, 0);
  const near = T.smoothstep(P.near[0] * UNIT, P.near[1] * UNIT, far);
  const fade = T.smoothstep(0, 0.06, spent).mul(one.sub(T.smoothstep(0.7, 1, spent)));
  const glow = T.clamp(T.dot(n, Ld), 0, 1).mul(0.35).add(0.75);
  const kept = carried(T.vec4(fade.mul(near).mul(shown).mul(thick.div(w)).mul(P.alpha), Lq.div(w.mul(2)), dash.div(w.mul(2)), glow));
  const qx = across.mul(2), qy = along.mul(2).mul(kept.y), d = T.length(T.vec2(qx, T.max(T.abs(qy).sub(kept.z), 0)));
  m.colorNode = S.debug ? T.vec3(0, 1, 0.3) : lin(P.colour).mul(kept.w);
  m.opacityNode = S.debug ? T.step(0.001, kept.x).mul(0.95) : T.smoothstep(1, 0.55, d).mul(kept.x);
  m.transparent = true; m.depthWrite = false; m.depthTest = true; m.side = three.DoubleSide; m.toneMapped = false; m.fog = false;
  return m;
}

async function startRain() {
  await spline.ready;
  wetBeacon('rain start');
  const over0 = (typeof WET_CONFIG !== 'undefined' && WET_CONFIG.rain) || {}, S0 = wetLock(wetMerge(RAIN_DEFAULTS, over0)), bad0 = rainCheck(S0, over0);
  if (bad0.length) return wetBanner('rain settings: ' + bad0.join('; '));
  if (!S0.on) return wetBeacon('rain off');
  const UNIT = WET_CORE.unit, Un = {}, objs = {};
  let S = S0, bodyNames = null;
  const mk = (T, a, b, c, d) => T.uniform(T.vec4(a, b, c, d));
  async function material(build) {   // createCustomMaterial with the inner error kept (it swallows it otherwise)
    let inner = null;
    const mat = await spline.createCustomMaterial((three) => { try { const T = three.tsl;
      if (!Un.t) { Un.t = T.uniform(0); Un.dt = T.uniform(0); Un.ride = mk(T, WET_CORE.speed, 1000, 0, 0); Un.off = [0, 1, 2, 3].map(() => mk(T, 0, 0, 0, 0)); Un.grade = mk(T, 0, 1, 0, 0);
        Un.wc = [0, 1, 2, 3].map(() => mk(T, 0, 0, 0, 0)); Un.wv = mk(T, 0, 0, 1, 0); Un.ba = Array.from({ length: RAIN_MAX_SEGS }, () => mk(T, 0, -1e4, 0, 0)); Un.bb = Array.from({ length: RAIN_MAX_SEGS }, () => mk(T, 0, -1e4, 0, 0)); Un.bodyA = mk(T, 0, 0, 0, 0); }
      return build(three); } catch (e) { inner = e; return new three.MeshBasicNodeMaterial(); } });
    if (inner) throw inner; return mat;
  }
  async function place(name, mat, quads, remake) {   // remake: a new object (its quad count may differ), the old one hidden; else the material only
    const id = objs[name];
    if (id && !remake) { await spline.setMaterial(id, mat); spline.updateObject(id, { visible: true }); return; }
    if (id) spline.updateObject(id, { visible: false });
    const o = await spline.createObject('CustomMesh', Object.assign({ name, position: { x: 0, y: 0, z: 0 } }, quads(), { material: mat }));
    objs[name] = o.id; try { spline.updateObject(o.id, { castShadow: false, receiveShadow: false }); } catch (e) {}
  }
  const hide = (name) => { if (objs[name]) spline.updateObject(objs[name], { visible: false }); };
  async function buildBody(S1, remake) {
    const W = window.WET_SUBJECT;
    if (!S1.body.on || !S1.body.count || !W || !W.names) { hide(S1.body.name); return 'off'; }
    const names = W.names.slice(0, RAIN_MAX_SEGS), weights = names.map((n) => S1.body.weights[n] ?? (W.splash && W.splash[n]) ?? 1);
    bodyNames = W.names;
    await place(S1.body.name, await material((three) => rainBodyMaterial(three, S1, Un)), () => rainBodyQuads(S1.body, weights), remake);
    return names.length + ' capsules';
  }
  async function build(S1, remake) {
    const t0 = performance.now(), few = (c) => Math.max(1, Math.round(c * S1.amount)), splashN = S1.splashes.count > 0 && S1.amount > 0 ? few(S1.splashes.count) : 0;
    for (let i = 0; i < S1.streaks.length; i++) { const L = { ...S1.streaks[i], count: few(S1.streaks[i].count), alpha: S1.streaks[i].alpha * (0.6 + 0.4 * S1.amount) };
      await place(L.name, await material((three) => rainStreakMaterial(three, S1, L, i, Un)), () => rainQuads(L.count), remake); }
    if (splashN > 0) await place(S1.splashes.name, await material((three) => rainSplashMaterial(three, S1, Un)), () => rainQuads(splashN), remake); else hide(S1.splashes.name);
    if (S1.wheels.on) await place(S1.wheels.name, await material((three) => rainWheelMaterial(three, S1, Un)), () => rainWheelQuads(S1.wheels), remake); else hide(S1.wheels.name);
    const body = await buildBody(S1, remake);
    wetBeacon('materials: rain ok in ' + (performance.now() - t0).toFixed(0) + ' ms (' + S1.streaks.map((L) => few(L.count)).join(' + ') + ' streaks, ' + splashN + ' splashes, spray ' + (S1.wheels.on ? 'on' : 'off') + ', body ' + body + ')');
  }
  try { await build(S, true); } catch (e) { return wetBanner('the rain failed to build (' + (e && e.message || e) + ')'); }
  // one clock: wind drift and ground flow integrated here; the ride speed is the road's (or the subject's)
  let t = 0, last = performance.now(), flow = 0, lastZ = null, vzS = 0, wash = [0, 0, 0, 0], wasAir = 0, kick = 0, bodyBusy = false;
  const off = [0, 0, 0, 0].map(() => [0, 0]);
  const sm = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    const f = window.WET_FREEZE, step = typeof f === 'number' ? 0 : dt, W = window.WET_SUBJECT;
    const v = window.WET_ROAD ? window.WET_ROAD.speed() : (W && W.speed ? W.speed() : WET_CORE.speed);
    t = typeof f === 'number' ? f : (t + step) % 600; flow = (flow + v * step) % 10000;
    S.streaks.forEach((L, i) => { off[i][0] = (off[i][0] + (S.wind[0] - v) * step) % L.box[0]; off[i][1] = (off[i][1] + S.wind[1] * step) % L.box[2]; Un.off[i].value.set(off[i][0], off[i][1], 0, 0); });
    const c = [...document.querySelectorAll('canvas')].sort((p, q) => q.width * q.height - p.width * p.height)[0], H = c ? c.height : 1080;
    const air = W && W.air ? W.air() : 0, wh = S.wheels.on && W && W.wheels ? W.wheels() : null;
    if (wh) {   // contacts in metres -> units; lateral speed from the contacts' mean z; no spray in the air, a burst on landing
      const z = (wh[0][1] + wh[1][1] + wh[2][1] + wh[3][1]) / 4, Wh = S.wheels;
      if (lastZ !== null && step > 0) vzS += ((z - lastZ) / step - vzS) * (1 - Math.exp(-8 * step)); lastZ = z;
      if (wasAir > 0.03 && air <= 0.01) kick = 1; wasAir = air; kick *= Math.exp(-Wh.landing[1] * step);
      const on = air > 0.02 ? 0 : sm(Wh.speed[0], Wh.speed[1], v) * (1 + kick * Wh.landing[0]);
      wh.forEach((p, w) => { wash[w] += (Math.min(1, on) - wash[w]) * (1 - Math.exp(-(on > wash[w] ? 10 : 3) * step)); Un.wc[w].value.set(p[0] * UNIT, p[1] * UNIT, wash[w], 0); });
      Un.wv.value.set(vzS, t, 1 + kick * Wh.landing[0], 0);
    } else Un.wc.forEach((u) => { u.value.z = 0; });
    if (S.body.on && W && W.capsules) {   // the subject's capsules (metres) -> units; a new name list rebuilds the layer once
      if (W.names !== bodyNames && !bodyBusy) { bodyBusy = true; buildBody(S, true).catch((e) => wetBanner('body drops: ' + (e && e.message || e))).finally(() => { bodyBusy = false; }); }
      const caps = W.capsules(); let ok = 0;
      for (let i = 0; i < RAIN_MAX_SEGS; i++) { const k = caps && caps[i];
        if (k && k[3]) { ok++; Un.ba[i].value.set(k[0][0] * UNIT, k[0][1] * UNIT, k[0][2] * UNIT, k[2]); Un.bb[i].value.set(k[1][0] * UNIT, k[1][1] * UNIT, k[1][2] * UNIT, 1); } else Un.bb[i].value.w = 0; }
      Un.bodyA.value.set(ok ? 1 : 0, 0, 0, 0);
    }
    const g = WET_CORE.grade * Math.PI / 180; Un.grade.value.set(Math.sin(g), Math.cos(g), 0, 0);
    Un.t.value = t; Un.dt.value = step > 0 ? step : 1 / 60; Un.ride.value.set(v, H / (2 * Math.tan(WET_CORE.fov * Math.PI / 360)), flow, 0);
  }
  requestAnimationFrame(frame);
  window.WET_RAIN = { settings: () => S,
    set: async (over) => { const S1 = wetLock(wetMerge(RAIN_DEFAULTS, wetMerge(over0, over || {}))), bad = rainCheck(S1, wetMerge(over0, over || {})); if (bad.length) { wetBanner('refused: ' + bad.join('; ')); return 'refused'; } S = S1; await build(S, false); return 'ok'; },
    show: (on) => { for (const id of Object.values(objs)) spline.updateObject(id, { visible: !!on }); } };
}
startRain().catch((e) => wetBanner('rain boot: ' + (e && e.message || e)));
// WET-RAIN-END
