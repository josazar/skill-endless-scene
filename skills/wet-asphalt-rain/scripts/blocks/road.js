// WET-ROAD-BEGIN: the endless wet asphalt road (one unlit TSL quad) and the Play camera.
// The subject and the camera never travel: the road flows past them. One clock integrates the distance; the shader reads
// u = x + distance, so every mark stays painted on the asphalt, and the quad writes its own previous position (x + this
// frame's step) so temporal AA sees the true motion and smears nothing. Nothing is lit by the engine: the material has its
// own overcast light, mirrors an analytic environment (sky, clouds, city, lamps, decks) by Fresnel x gloss, and fogs to
// the scene background. Water: puddles in the low spots, ruts, gutters, cracks; a roughness field blurs most of it, a
// share of the deep puddles stays a sharp mirror. Rain rings, splash crowns, runoff and glints are in the same shader.
// THE CONTRACT: anything placed along the road reads window.WET_ROAD.distance() and the layout in its settings.
const ROAD_DEFAULTS = {
  halfWidth: 7.0, lane: 3.5,     // four lanes of 3.5 m, centre line at z = 0, +z = right of travel
  kerb: 0.25, sidewalk: 3.2,     // flat concrete kerb and sidewalk strips past the asphalt (painted, no geometry)
  extent: [-30, 240, 160],       // m: the quad from x0 to x1 (along the road), z within +-; the fog must be whole before its far edge
  paint: { chipVor: 40, chipShare: 0.15, wet: 0.2, chips: 0.35, chipScale: 50, yellow: '#b8973f', white: '#c2c5c6', centreGap: 0.09, centreWidth: 0.12, edgeInset: 0.35, edgeWidth: 0.15, dash: 3, dashEvery: 10 },
  ground: { asphalt: '#2a2c2e', asphaltLight: '#44474a', patch: '#222425', stone: '#9a9a96', tar: '#121416', metal: '#3a3833', kerb: '#555756', sidewalk: '#3f4241', sidewalkLight: '#4b4e4d', beyond: '#3b3f3c' },
  detail: { stones: 0, aggregate: 1.6, aggSoft: 0.18, dampVar: 0.12, aggScale: [50, 120], aggCoarse: 0.05, patches: 0, cracks: 0.9, crackWidth: 0.035, slab: 1.7, manhole: { every: 17, phase: 0.3, z: 2.2, radius: 0.32 } },
  wet: {
    // rough water: sharpShare of the deep puddles keep a sharp mirror, the rest blurs: the reflected ray's elevation jitters by stretch (rad),
    // cells streakX x streakZ per m (along / across), smooth: share of a slow coherent wave; vary / fieldScale: a slow field of more or less
    // blur; farDrop: less jitter from farFrom to farTo m (no shimmer); contrast: bright lamps compressed; see: the mirror weakens so the
    // asphalt shows through; subjectSoft: the mirrored subject's edge widens (m)
    rough: { on: true, sharpShare: 0.3, blur: 1, stretch: 0.25, spread: 0.03, streakX: 40, streakZ: 25, smooth: 0.3, vary: 0.4, fieldScale: 0.3, selScale: 0.4, farFrom: 20, farTo: 70, farDrop: 0.5, contrast: 0.4, see: 0.4, subjectSoft: 0.12 },
    puddleCover: 0.71, puddleScale: 0.2, puddleStretch: 5, warp: 0.9, edge: 0.03, ragged: 0.12, halo: 0.16, // ragged and halo stay > 0
    leftEdge: 3.2, leftWater: 0.3, crackWater: 0.45, laneRunoff: 0.9, ruts: 0.2, rutWater: 0.12, gutter: 0.2, runoff: 0.06,
    film: 0.35, farFilm: 0.5, filmGloss: 0.35, farGloss: 0.8, aggGloss: 0.12, filmVar: 0.5, filmTint: '#b4b4b0', polish: 0.25, grit: 0.025,
    sheen: 0.6, sheenFilm: 0.45, sheenCover: 2.2, sheenFloor: 0.12, sheenEdge: 0.5, sheenFar: 0.7, sheenTex: 0.3, farStreaks: 1,
    waterMax: 9, waterVar: 0.45, waterTint: '#dcdcd6', waterDark: 0.15, darken: 0.85, darkenDamp: 0.65,
    fresnelFloor: 0.12, waterFloor: 0.15, mirrorNear: 0.9, mirrorMid: 0.3, mirrorFrom: 2, mirrorTo: 6,
    glints: 0.1, glintLo: 0.35, dropsDry: 0.1,   // glintLo: share of the aggregate's reach; at or above its max (roadCheck) no glint ever shows
    ripples: 0.3, ringShare: 0.9, rings: [[8, 0, 2.7], [11, 0.37, 3.1], [14, 0.71, 3.6]], ringWidth: 0.04, wind: 0.02, drops: 0.35, dropScale: 24, dropShare: 0.04,
  },
  sky: {
    haze: '#3d5f58', hazeTop: 0.45, horizon: '#5a857c', zenith: '#2d4844', blue: '#3f78b0', blueShare: 0.5, blueLow: 0, blueHigh: 0.08,
    cloud: '#c9cfcf', cloudScale: 0.8, cloudOffset: 0, cloudCover: 0.5, cloudLit: 2.0, cloudDark: 0.4,
    occluder: ['#121516', 0, 0.08],   // the city hides the low sky in the reflections: colour, from / to elevation
    mirror: 1.3,                      // gain on everything mirrored
    // what the water mirrors besides the sky (shader only, no objects): side decks, crossing bridges, towers with lit windows, lamp rows,
    // car lights and far lights at the horizon. Every length along x must divide the period (checked at load).
    env: { decks: 1, deckH: 8, deckW: 30, deck: '#23282b', rib: '#23282b', beams: 5,
      bridges: 0, bridgeEvery: 85, bridgeW: 24, bridgeH: 7, bridgeLampGain: 3,
      towers: 0.8, towersOther: 0.3, towerMax: 45, towerLit: 0.06, towerWinGain: 2,
      lampEvery: 17, lampLat: 30, lampH: 8, lamp: '#ffe0b0', lampGain: 5, horizonLights: 6,
      cars: 0.4, carGain: 8, carDensity: 15, windows: 0.3, windowTop: 0.09, windowAspect: 0.3, windowGain: 8, windowDensity: 45 },
    light: 1.6,                       // the road's own overcast light (x horizon colour)
    gain: 2.5, fogGain: 1.35,         // linear out x gain; the fog colour x fogGain must land on the scene background on screen: MEASURE it
    fog: '#639489', fogNear: 40, fogScale: 300, fogFar: 200, fogCap: 0.45,
    encode: false,                    // true: encode linear to sRGB in the shader (some files show a custom material unencoded: measure first)
  },
  subject: { on: true, max: 16, light: 0.8, strength: 1, soft: 0.03, softGrow: 0.02, airFade: 0 }, // the subject mirrored in the water (window.WET_SUBJECT capsules)
  shadow: { length: 1.45, width: 0.42, strength: 0.6, reflect: 1,   // a wide soft contact shadow under the subject (m, half sizes)
    core: { strength: 0.9, wheel: 0.8, wheelR: 0.05 },               // with wheels: a tight core under the wheelbase and a spot per wheel
    cast: { on: true, strength: 0.9, soften: 0.08, light: [600, 900, -300] } }, // the capsules thrown along the light (subject light() wins)
  camera: { eye: [-4.3, 1.05, 2.4], aim: [40, 3.55, -1.6], near: 1, orbit: true, pivotY: 0.9, damping: 5, follow: 3, turn: 0.006, zoomStep: 0.0015,
    distance: [1.5, 14], pitch: [-0.35, 1.2], low: { min: 0.18, start: null, rate: 0.5, up: ['KeyR', 'PageUp'], down: ['KeyF', 'PageDown'] }, bob: 0.012, sway: 0.05 },
  debug: 0,                      // 1 masks (asphalt red, paint yellow, puddles blue, damp cyan, cracks black, kerb green), 2 rough (red) vs sharp (blue), 3 cast shadow green, 4 distance stripes
};
const ROAD = wetLock(wetMerge(ROAD_DEFAULTS, (typeof WET_CONFIG !== 'undefined' && WET_CONFIG.road) || {}));
function roadCheck(R) {
  const bad = wetUnknown(ROAD_DEFAULTS, (typeof WET_CONFIG !== 'undefined' && WET_CONFIG.road) || {}).map((k) => 'unknown setting road.' + k);
  const hex = (k, v) => { if (!/^#[0-9a-f]{6}$/i.test(v)) bad.push(k + ' must be #rrggbb'); };
  for (const [k, v] of Object.entries(R.ground)) hex('road.ground.' + k, v);
  for (const k of ['haze', 'horizon', 'zenith', 'blue', 'cloud', 'fog']) hex('road.sky.' + k, R.sky[k]);
  if (!(R.wet.ragged > 0 && R.wet.halo > 0)) bad.push('road.wet.ragged and halo must stay > 0 (at 0 the road blanks)');
  if (!(R.sky.fogFar < R.extent[1] - 20)) bad.push('road.sky.fogFar must end 20 m before the quad (extent[1]): its edge would show');
  if (!(R.extent[0] < 0 && R.extent[1] > 50 && R.extent[2] > R.halfWidth + R.kerb + R.sidewalk)) bad.push('road.extent: [x0 < 0, x1 > 50, half width past the sidewalk]');
  if (!(R.subject.max >= 1 && R.subject.max <= 16)) bad.push('road.subject.max 1 .. 16');
  const aggMax = (0.8 + R.detail.aggCoarse) * 0.5 * R.detail.aggregate;   // the most aggV (the glints' input) can reach
  if (R.wet.glints > 0 && !(R.wet.glintLo < aggMax)) bad.push('road.wet.glintLo ' + R.wet.glintLo + ' is at or above the aggregate max ' + aggMax.toFixed(3) + ': no glint would ever show');
  if (!(R.camera.near > 0 && R.camera.near <= 5)) bad.push('road.camera.near: 0.1 .. 5 scene units, or a low camera loses the near road');
  return bad;
}

// The material. U: uniforms shared with the clock; scales: every pattern along x is registered here (load check).
function roadFactory(R, U, scales) {
  return (three) => {
    const T = three.tsl, m = new three.MeshBasicNodeMaterial(), UNIT = WET_CORE.unit, NS = R.subject.max;
    const lin = (hex) => [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
    const v3 = (c) => T.vec3(c[0], c[1], c[2]), sq = (n) => n.mul(n), one = T.float(1);
    const sx = (s) => { scales.noise.push(s); return s; };   // a noise scale along x: must repeat on the period
    const px = (L) => { scales.period.push(L); return L; };  // a pattern length along x: must divide the period
    U.dist = U.dist || T.uniform(0); U.step = U.step || T.uniform(0); U.time = U.time || T.uniform(0); U.debug = U.debug || T.uniform(R.debug === 1 ? 1 : 0);
    U.foot = U.foot || T.uniform(T.vec4(0, 0, 0, 0));        // subject footprint: centre x, z (m), on (0 .. 1, fades in the air), heading (rad)
    U.wh = U.wh || [0, 1, 2, 3].map(() => T.uniform(T.vec4(0, 0, 0, 0)));   // wheel contacts x, z (m), on
    U.capA = U.capA || Array.from({ length: NS }, () => T.uniform(T.vec4(0, -50, 0, 0))); // capsule end a (m), radius
    U.capB = U.capB || Array.from({ length: NS }, () => T.uniform(T.vec4(0, -50, 0, 0))); // end b (m), on
    U.capC = U.capC || Array.from({ length: NS }, () => T.uniform(T.vec4(0.2, 0.2, 0.2, 0))); // linear albedo, casts a shadow
    const Lf = R.shadow.cast.light, Ll = Math.hypot(...Lf); U.light = U.light || T.uniform(T.vec3(Lf[0] / Ll, Lf[1] / Ll, Lf[2] / Ll));
    m.positionNode = T.Fn((b) => { const q = (T.positionGeometry || T.attribute('position', 'vec3')).toVar(); if (b && b.needsPreviousData && b.needsPreviousData()) T.positionPrevious.assign(q.add(T.vec3(U.step.mul(UNIT), 0, 0))); return q; })();
    m.castShadowPositionNode = T.vec3(0, 0, 0);

    const wp = T.positionWorld.mul(1 / UNIT), x = wp.x.add(U.dist), z = wp.z, p = T.vec2(x, z), cam = T.cameraPosition.mul(1 / UNIT);
    const hash = (q) => T.fract(T.sin(T.dot(T.mod(q, 289), T.vec2(127.1, 311.7))).mul(43758.5453));
    const hash2 = (q) => T.vec2(hash(q), hash(q.add(T.vec2(19.3, 7.1))));
    const vnoise = (q) => { const i = T.floor(q), f = T.fract(q), u = f.mul(f).mul(f.mul(-2).add(3));
      return T.mix(T.mix(hash(i), hash(i.add(T.vec2(1, 0))), u.x), T.mix(hash(i.add(T.vec2(0, 1))), hash(i.add(T.vec2(1, 1))), u.x), u.y); };
    const ns = (s, sz, off) => vnoise(p.mul(T.vec2(sx(s), sz === undefined ? s : sz)).add(off || T.vec2(0, 0)));
    const fbm = (s, n, sz) => { let v = T.float(0), amp = 0.5, sum = 0; for (let k = 0; k < n; k++) { const f = Math.pow(2, k); v = v.add(ns(s * f, (sz === undefined ? s : sz) * f, T.vec2(17.1 * k, 9.3 * k)).mul(amp)); sum += amp; amp *= 0.5; } return v.div(sum); };
    const worley = (s) => { const q = p.mul(sx(s)), i = T.floor(q), f = T.fract(q); let d1 = T.float(8), d2 = T.float(8);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const o = T.vec2(a, b), dd = T.length(o.add(hash2(i.add(o))).sub(f)); d2 = T.min(T.max(d1, dd), d2); d1 = T.min(d1, dd); }
      return { d1, d2 }; };

    // --- layout: straight along x, centre line at z = 0
    const a = T.abs(z), aa = T.max(T.fwidth(a), 0.003);
    const band = (lo, hi) => T.smoothstep(T.float(lo).sub(aa), T.float(lo).add(aa), a).mul(one.sub(T.smoothstep(T.float(hi).sub(aa), T.float(hi).add(aa), a)));
    const hw = R.halfWidth, P = R.paint, G = R.ground, W = R.wet, D = R.detail;
    const asphaltM = one.sub(T.smoothstep(hw - 0.02, hw + 0.02, a));
    const kerbM = band(hw, hw + R.kerb), walkM = T.smoothstep(hw + R.kerb - 0.01, hw + R.kerb + 0.01, a).mul(one.sub(T.smoothstep(hw + R.kerb + R.sidewalk - 0.02, hw + R.kerb + R.sidewalk + 0.02, a)));
    const beyondM = T.smoothstep(hw + R.kerb + R.sidewalk - 0.02, hw + R.kerb + R.sidewalk + 0.02, a);
    const joint = T.abs(T.fract(x.div(px(D.slab)).add(0.5)).sub(0.5)).mul(D.slab);
    const slab = T.max(one.sub(T.smoothstep(0.01, 0.03, joint)), one.sub(T.smoothstep(0.01, 0.03, T.abs(a.sub(hw + R.kerb + R.sidewalk / 2))))).mul(walkM);
    // --- asphalt: grain, mottling, aggregate, repair patches, tar-sealed cracks
    const wear = T.smoothstep(0.2, 0.75, fbm(1.7, 2, 5.3));
    const grain = ns(31).mul(0.55).add(ns(7.3).mul(0.45)), clump = fbm(1.9, 2), mottle = fbm(0.3, 3);
    const stones = T.smoothstep(0.82, 0.95, ns(53, 53, T.vec2(3.3, 1.7)));
    const patchCell = T.floor(p.mul(T.vec2(sx(0.3), 0.6))), patchOn = T.step(1 - D.patches, hash(patchCell.add(3.1))), patchF = T.fract(p.mul(T.vec2(0.3, 0.6)));
    const patchM = patchOn.mul(T.smoothstep(0.08, 0.1, patchF.x)).mul(T.smoothstep(0.08, 0.1, one.sub(patchF.x).sub(hash(patchCell).mul(0.4)))).mul(T.smoothstep(0.1, 0.12, patchF.y)).mul(T.smoothstep(0.1, 0.12, one.sub(patchF.y).sub(hash(patchCell.add(1.3)).mul(0.3)))).mul(asphaltM);
    const cw = worley(0.5), crackLine = one.sub(T.smoothstep(0.0, T.mix(D.crackWidth * 0.3, D.crackWidth * 1.6, ns(0.7)), cw.d2.sub(cw.d1))), crackMask = T.smoothstep(0.55, 0.7, fbm(0.2, 2, 0.4));
    const tarSeam = band(R.lane - 0.12, R.lane - 0.05).add(band(0.5, 0.56)).min(1).mul(T.smoothstep(0.45, 0.6, ns(0.4))).mul(0.6);
    const crackNet = crackLine.mul(crackMask).mul(asphaltM).mul(D.cracks);
    const cracks = T.max(crackLine.mul(crackMask), tarSeam).mul(asphaltM).mul(D.cracks);
    // --- paint, chipped by whole Voronoi cells
    const vorChip = (sc, share) => { const q = p.mul(T.vec2(sx(sc), sc)), i = T.floor(q), f = T.fract(q); let d1 = T.float(8), h = T.float(1);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const o = T.vec2(a, b), dd = T.length(o.add(hash2(i.add(o))).sub(f)), nearer = T.step(dd, d1); h = T.mix(h, hash(i.add(o).add(3.3)), nearer); d1 = T.min(d1, dd); }
      return T.step(h, share); };
    const paintWear = P.chipVor ? T.mix(0.55, 1, wear).mul(one.sub(vorChip(P.chipVor, P.chipShare ?? 0.12)))
      : T.mix(0.55, 1, wear).mul(T.smoothstep(P.chips - 0.03, P.chips + 0.03, ns(P.chipScale ?? 30, P.chipScale ?? 30, T.vec2(2.2, 0)).mul(0.7).add(ns(4, 4, T.vec2(0.7, 4.1)).mul(0.3))));
    const yellowM = band(P.centreGap, P.centreGap + P.centreWidth).mul(paintWear);
    const dashOn = T.step(T.fract(x.div(px(P.dashEvery))), P.dash / P.dashEvery);
    const laneM = band(R.lane - P.edgeWidth / 2, R.lane + P.edgeWidth / 2).mul(dashOn).mul(paintWear);
    const whiteM = band(hw - P.edgeInset - P.edgeWidth, hw - P.edgeInset).mul(paintWear).add(laneM).min(1).mul(asphaltM);
    const MH = D.manhole, mhx = T.fract(x.div(px(MH.every)).add(MH.phase)).sub(0.5).mul(MH.every), mhd = T.length(T.vec2(mhx, z.sub(MH.z)));
    const mhM = one.sub(T.smoothstep(T.float(MH.radius).sub(aa), T.float(MH.radius).add(aa), mhd)), mhRim = one.sub(T.smoothstep(0.02, 0.035, T.abs(mhd.sub(MH.radius - 0.03))));
    const mhGrid = T.mix(0.55, 1, T.step(0.5, T.fract(mhx.add(z).mul(7)))).mul(one.sub(mhRim.mul(0.5)));
    // --- water: domain-warped puddles stretched along the road, wheel ruts, gutters, cracks, paint edges
    const rutAt = (c) => T.exp(sq(a.sub(c).div(0.32)).negate());
    const ruts = T.max(T.max(rutAt(0.9), rutAt(2.6)), T.max(rutAt(4.4), rutAt(6.1))).mul(W.ruts).mul(asphaltM);
    const warp = T.vec2(fbm(0.3, 2).sub(0.5), fbm(0.3, 2, 0.5).sub(0.5)).mul(W.warp);
    const pq = p.add(warp);
    const puddleField = (() => { let v = T.float(0), amp = 0.5, sum = 0; for (let k = 0; k < 3; k++) { const f = W.puddleScale * Math.pow(2, k); v = v.add(vnoise(pq.mul(T.vec2(sx(f), f * W.puddleStretch)).add(T.vec2(5.1 * k, 2.7 * k))).mul(amp)); sum += amp; amp *= 0.5; } return v.div(sum); })();
    const gutter = T.exp(sq(a.sub(hw - 0.25).div(0.45)).negate()).mul(W.gutter);
    const rutBias = T.max(T.max(rutAt(0.9), rutAt(2.6)), T.max(rutAt(4.4), rutAt(6.1))).mul(asphaltM).mul(W.rutWater);
    const ragged = ns(9, 9, T.vec2(3.7, 8.1)).sub(0.5).mul(0.6).add(ns(23, 23, T.vec2(1.1, 6.3)).sub(0.5).mul(0.4)).mul(W.ragged);
    const water = puddleField.add(rutBias).add(gutter).add(patchM.mul(-0.05)).add(ragged).add(T.smoothstep(W.leftEdge, W.leftEdge - 2.2, z).mul(W.leftWater));
    const pud0 = T.smoothstep(W.puddleCover, W.puddleCover + W.edge, water).mul(one.sub(beyondM)).mul(one.sub(kerbM)).mul(one.sub(walkM.mul(0.7)));
    const laneWet = T.max(T.max(band(R.lane - P.edgeWidth / 2 - 0.16, R.lane - P.edgeWidth / 2 - 0.02), band(R.lane + P.edgeWidth / 2 + 0.02, R.lane + P.edgeWidth / 2 + 0.16)), band(P.centreGap + P.centreWidth + 0.02, P.centreGap + P.centreWidth + 0.15)).mul(T.smoothstep(0.35, 0.6, ns(0.5, 4, T.vec2(2.9, 0.4)))).mul(W.laneRunoff);
    const pud = T.max(T.max(pud0, crackNet.mul(W.crackWater)), laneWet);
    const damp = T.smoothstep(W.puddleCover - W.halo, W.puddleCover, water);
    // --- albedo, linear
    let albedo = T.mix(v3(lin(G.asphalt)), v3(lin(G.asphaltLight)), grain.mul(0.6).add(clump.mul(0.25)).add(mottle.mul(0.3)).sub(0.1));
    albedo = T.mix(albedo, v3(lin(G.patch)), patchM.mul(0.85));
    const agg = (fx, fz, off) => { const n = ns(fx, fz, off); const e = D.aggSoft; return T.smoothstep(0.6, 0.6 + e, n).sub(T.smoothstep(0.4, 0.4 - e, n)).mul(0.5).mul(one.sub(T.smoothstep(0.25, 0.7, T.max(T.fwidth(x).mul(fx), T.fwidth(z).mul(fz))))); };
    const aggV = agg(D.aggScale[0], D.aggScale[1], T.vec2(4.4, 2.2)).mul(0.8).add(agg(5, 13, T.vec2(1.9, 7.7)).mul(D.aggCoarse)).mul(D.aggregate);
    albedo = albedo.mul(one.add(aggV).clamp(0.45, 1.8));   // bounded: past ~1.2 the dark speckle drove the albedo negative
    albedo = albedo.mul(T.mix(1 - D.dampVar, 1 + D.dampVar, fbm(2, 2, 1.3)));
    albedo = albedo.add(v3(lin(G.stone)).mul(stones).mul(D.stones));
    albedo = T.mix(albedo, v3(lin(G.tar)), cracks);
    albedo = T.mix(albedo, v3(lin(P.yellow)), yellowM);
    albedo = T.mix(albedo, v3(lin(P.white)).mul(P.wet), whiteM);
    albedo = T.mix(albedo, v3(lin(G.metal)).mul(mhGrid), mhM);
    albedo = T.mix(albedo, v3(lin(G.kerb)).mul(T.mix(0.8, 1.1, grain)), kerbM);
    albedo = T.mix(albedo, T.mix(v3(lin(G.sidewalk)), v3(lin(G.sidewalkLight)), clump).mul(T.mix(0.85, 1.05, grain)).mul(one.sub(slab.mul(0.5))), walkM);
    albedo = T.mix(albedo, v3(lin(G.beyond)).mul(T.mix(0.7, 1.2, clump)), beyondM);
    albedo = albedo.mul(T.mix(W.darken, W.darkenDamp, damp)).mul(T.mix(1, W.waterDark, pud));
    const paintM = T.max(yellowM, whiteM);
    // --- gloss: polished wheel paths, sheen patches of standing film, far streaks; paint and patches less; water = 1
    const farD = T.length(wp.xz.sub(cam.xz)), farK = T.smoothstep(25, 80, farD);
    const streakM = T.smoothstep(0.55, 0.72, ns(0.2, 1.6, T.vec2(7.7, 1.9))).mul(farK).mul(W.farStreaks).mul(asphaltM);
    const sheenLo = 0.62 - 0.17 * W.sheenCover, sheenM = T.smoothstep(sheenLo, sheenLo + W.sheenEdge, fbm(0.8, 2, 2.1)).mul(W.sheen).mul(asphaltM).mul(one.sub(farK.mul(W.sheenFar))).mul(one.sub(T.abs(aggV).mul(W.sheenTex)).clamp(0, 1));
    let gloss = T.float(W.filmGloss).add(aggV.mul(W.aggGloss)).add(ruts.mul(W.polish / W.ruts)).add(damp.mul(0.12)).sub(grain.mul(0.12)).min(0.92);
    gloss = T.mix(gloss, T.max(gloss, W.farGloss), farK);
    gloss = T.max(T.max(gloss, sheenM.mul(0.9)), streakM.mul(0.97));
    gloss = T.mix(gloss, 0.45, paintM).sub(patchM.mul(0.1)).add(cracks.mul(0.2));
    gloss = T.mix(T.mix(gloss, 0.5, T.max(kerbM, walkM)), 0.25, beyondM);
    gloss = T.max(pud, gloss);
    // --- normal: grit on the film, rain rings and wind on the puddles, runoff along the gutters
    const grit = T.vec2(ns(11).sub(0.5), ns(11, 11, T.vec2(5.2, 1.3)).sub(0.5)).mul(T.mix(W.grit, 0.006, pud));
    let rings = T.vec2(0, 0);
    for (const [scale, shift, rate] of W.rings) {
      const q = p.mul(sx(scale)).add(shift), cell = T.floor(q), f = T.fract(q).sub(0.5).sub(hash2(cell).sub(0.5).mul(0.5)), h = hash(cell), phase = T.fract(U.time.mul(rate).add(h.mul(7.13)));
      const r = phase.mul(0.38), dist = T.length(f).max(0.0001), k = dist.sub(r).div(W.ringWidth), on = T.step(1 - W.ringShare, hash(cell.add(7.7)));
      rings = rings.add(f.div(dist).mul(k.mul(T.exp(k.mul(k).negate()))).mul(one.sub(phase).pow(2)).mul(W.ripples).mul(on));
    }
    const wind = T.vec2(ns(1.3, 4, T.vec2(U.time.mul(0.6), 0)).sub(0.5), ns(1.3, 4, T.vec2(3.1, U.time.mul(0.45))).sub(0.5)).mul(W.wind);
    const runoff = T.vec2(ns(3, 14, T.vec2(U.time.mul(-4.5), 0)).sub(0.5), ns(2, 9, T.vec2(U.time.mul(-3.1), 5.5)).sub(0.5).mul(0.5)).mul(W.runoff).mul(T.exp(sq(a.sub(hw - 0.3).div(0.35)).negate()));
    const tilt = grit.add(rings.add(wind).mul(pud)).add(runoff), N = T.normalize(T.vec3(tilt.x, 1, tilt.y));
    // --- rough water: a slow field picks where; there the reflected ray's elevation jitters per 2.5 x 4 cm (value noise, not a
    // hash: seen from a low camera a hash per cell reads as blocks), so a lamp or the subject smears into a speckled vertical streak
    const RG = W.rough; let rgh = T.float(0), Rf;
    const Rf0 = T.reflect(T.normalize(wp.sub(cam)), N);
    if (RG.on) {
      const sel = ns(RG.selScale, RG.selScale, T.vec2(31.7, 12.9)), sh = RG.sharpShare;
      const sharpM = T.smoothstep(1 - sh - 0.08, 1 - sh + 0.08, sel).mul(T.smoothstep(0.5, 0.9, pud));
      rgh = one.sub(sharpM).mul(T.mix(1 - RG.vary, 1, fbm(RG.fieldScale, 2))).mul(RG.blur).mul(one.sub(T.smoothstep(RG.farFrom, RG.farTo, farD).mul(RG.farDrop)));
      const jq = p.mul(T.vec2(sx(RG.streakX), RG.streakZ));
      const j = vnoise(jq).sub(0.5).mul(2.6).mul(1 - RG.smooth).add(ns(RG.streakX / 8, RG.streakZ / 8, T.vec2(7.3, 2.1)).sub(0.5).mul(2).mul(RG.smooth));
      const j2 = vnoise(jq.add(T.vec2(17.3, 5.9))).sub(0.5).mul(2.6);
      Rf = T.normalize(T.vec3(Rf0.x, T.max(Rf0.y.add(j.mul(rgh).mul(RG.stretch)), 0.004), Rf0.z.add(j2.mul(rgh).mul(RG.spread))));
    } else Rf = Rf0;
    const V = T.normalize(wp.sub(cam)), Rb = T.normalize(T.mix(Rf, T.vec3(0, 1, 0), one.sub(gloss).mul(0.6)));
    const cosT = T.clamp(T.dot(V.negate(), N), 0, 1), F = one.sub(cosT).pow(5).mul(0.98).add(0.02);
    // --- the environment the road mirrors (analytic: no probe, no screen-space reflection)
    const SK = R.sky, skyGrad = (y) => T.mix(v3(lin(SK.horizon)), v3(lin(SK.zenith)), T.clamp(y, 0, 1).pow(0.55));
    const GR = WET_CORE.grade * Math.PI / 180, GC = Math.cos(GR), GS = Math.sin(GR);
    const skySample = (dir) => {
      const sd = GR ? T.vec3(dir.x.mul(GC).add(dir.y.mul(GS)), dir.y.mul(GC).sub(dir.x.mul(GS)), dir.z) : dir; // the sky in the world frame: pitched up ahead by the grade
      const uv = sd.xz.div(T.max(sd.y, 0.04)).mul(SK.cloudScale).add(T.vec2(SK.cloudOffset, 0));
      let c = T.float(0), amp = 0.5, sum = 0, q = uv; for (let k = 0; k < 4; k++) { c = c.add(vnoise(q).mul(amp)); sum += amp; amp *= 0.5; q = q.mul(2.03).add(T.vec2(1.7, 9.2)); }
      c = c.div(sum);
      const cloud = T.smoothstep(SK.cloudCover, SK.cloudCover + 0.18, c), core = T.smoothstep(SK.cloudCover + 0.12, SK.cloudCover + 0.35, c);
      let col = T.mix(skyGrad(sd.y), v3(lin(SK.blue)), T.smoothstep(SK.blueShare, 0.0, c).mul(T.smoothstep(SK.blueLow, SK.blueHigh, sd.y)));
      col = T.mix(col, v3(lin(SK.cloud)).mul(T.mix(SK.cloudLit, SK.cloudDark, core)), cloud);
      col = T.mix(col, v3(lin(SK.haze)), T.smoothstep(SK.hazeTop, 0.0, sd.y));
      const occ = SK.occluder; let env = T.mix(v3(lin(occ[0])), col, T.smoothstep(occ[1], occ[2], dir.y));
      const E = SK.env, yy = T.max(dir.y, 0.02), latR = T.abs(dir.z).div(yy);
      if (E.decks) { // undersides of two decks along the road (deckH m up, edges deckW / 2 m out... as a ratio), ribs every `beams` m
        const r0 = E.deckW / E.deckH, along = dir.x.div(yy).mul(E.deckH).add(U.dist);
        const deckM = T.smoothstep(r0, r0 + 0.08, latR).mul(T.smoothstep(0.02, 0.06, dir.y)).mul(E.decks);
        const ribM = T.smoothstep(0.82, 0.95, T.abs(T.fract(along.div(px(E.beams))).sub(0.5)).mul(2));
        env = T.mix(env, T.mix(v3(lin(E.deck)), v3(lin(E.rib)), ribM), deckM);
      }
      if (E.bridges) { // overpasses crossing the road every bridgeEvery m
        const bF = T.float(E.bridgeH).mul(dir.x).div(yy).add(U.dist), bFr = T.fract(bF.div(px(E.bridgeEvery))).mul(E.bridgeEvery);
        const bM = T.smoothstep(0, 0.4, bFr).mul(one.sub(T.smoothstep(E.bridgeW - 0.4, E.bridgeW, bFr))).mul(T.step(0.001, dir.x)).mul(T.smoothstep(0.03, 0.06, dir.y)).mul(E.bridges);
        const bLamp = one.sub(T.smoothstep(0, 0.35, T.abs(bFr.sub(E.bridgeW * 0.5)))).mul(one.sub(T.smoothstep(0.2, 0.5, T.abs(T.fract(dir.z.div(yy).mul(E.bridgeH).div(4)).sub(0.5)).mul(2))));
        env = T.mix(env, v3(lin('#1b2023')).add(v3(lin(E.lamp)).mul(bLamp.mul(E.bridgeLampGain))), bM);
      }
      if (E.towers) { // dark blocks and poles both sides, lit windows: the near water mirrors dark verticals against a bright sky
        const tS = T.float(14).div(T.max(T.abs(dir.z), 0.01)), tAlong = dir.x.mul(tS).add(U.dist), tY = dir.y.mul(tS), tC = T.floor(tAlong.div(px(10)));
        const tSide = T.step(0, dir.z), tH = hash(T.vec2(tC, tSide.add(7.3))), tOn = T.step(T.mix(1 - E.towersOther, 1 - E.towers, tSide), hash(T.vec2(tC, tSide.add(2.1))));
        const tTop = T.mix(6, E.towerMax, tH), tFr = T.fract(tAlong.div(px(10))), tGap = T.smoothstep(0, 0.04, tFr).mul(T.smoothstep(1, 0.96, tFr));
        const tM = one.sub(T.smoothstep(tTop.sub(0.3), tTop, tY)).mul(tOn).mul(tGap).mul(T.step(0.001, dir.x));
        const tPole = one.sub(T.smoothstep(0, 0.012, T.abs(T.fract(tAlong.div(px(17))).sub(0.5)))).mul(T.step(tY, 7)).mul(T.step(0.001, dir.x));
        const twc = T.floor(T.vec2(tAlong.div(px(2)), tY.div(1.3))), tw = T.step(1 - E.towerLit, hash(twc.add(T.vec2(3.3, tSide)))).mul(one.sub(T.smoothstep(0.25, 0.4, T.abs(T.fract(tY.div(1.3)).sub(0.5))))).mul(one.sub(T.smoothstep(0.3, 0.45, T.abs(T.fract(tAlong.div(px(2))).sub(0.5)))));
        const twk = hash(twc.add(T.vec2(8.8, 1.7))), twCol = T.mix(T.mix(v3(lin('#ffc878')), v3(lin('#bfe6ff')), T.step(0.6, twk)), v3(lin('#38d0c0')), T.step(0.88, twk));
        env = T.mix(env, v3(lin('#161b1e')).add(twCol.mul(tw.mul(E.towerWinGain))), T.max(tM, tPole));
      }
      if (E.lampGain) { // a row of lamps both sides, lampLat m out and lampH m up, every lampEvery m: the warm streaks in the water
        const rL = E.lampLat / E.lampH, alongL = dir.x.div(yy).mul(E.lampH).add(U.dist);
        const lampM = one.sub(T.smoothstep(0, 0.1, T.abs(latR.sub(rL)))).mul(one.sub(T.smoothstep(0, 0.05, T.abs(T.fract(alongL.div(px(E.lampEvery))).sub(0.5))))).mul(T.smoothstep(0.03, 0.08, dir.y));
        env = env.add(v3(lin(E.lamp)).mul(lampM.mul(E.lampGain)));
      }
      const ang = dir.z.div(T.max(dir.x, 0.05)).mul(60), hl = T.step(0.9, hash(T.vec2(T.floor(ang), 3.1))).mul(one.sub(T.smoothstep(0.2, 0.5, T.abs(T.fract(ang).sub(0.5)).mul(2)))).mul(one.sub(T.smoothstep(0.005, 0.03, dir.y)));
      env = env.add(v3(lin(E.lamp)).mul(hl.mul(E.horizonLights)));
      if (E.cars) { // tail lights, headlights, indicators low on the horizon: the wet road stretches them into streaks
        const ca = dir.z.div(T.max(dir.x, 0.05)).mul(E.carDensity), cc = T.floor(ca), ch = hash(T.vec2(cc, 11.7)), on = T.step(1 - E.cars, ch);
        const lift = hash(T.vec2(cc, 5.3)).mul(0.012).add(0.004), dot = one.sub(T.smoothstep(0.15, 0.35, T.abs(T.fract(ca).sub(0.5)))).mul(one.sub(T.smoothstep(0.002, 0.006, T.abs(dir.y.sub(lift)))));
        const kind = hash(T.vec2(cc, 2.9)), carCol = T.mix(T.mix(v3(lin('#ff2a18')), v3(lin('#fff2dc')), T.step(0.6, kind)), v3(lin('#ffa020')), T.step(0.88, kind));
        env = env.add(carCol.mul(dot.mul(on).mul(E.carGain)));
      }
      if (E.windows) { // the lit city low on both sides
        const wa = dir.z.div(T.max(dir.x, 0.05)).mul(E.windowDensity), wy = dir.y.mul(E.windowDensity).mul(E.windowAspect), wc = T.floor(T.vec2(wa, wy)), wh = hash(wc.add(T.vec2(4.1, 8.3)));
        const lit = T.step(1 - E.windows, wh).mul(T.smoothstep(0.08, 0.18, T.abs(dir.z.div(T.max(dir.x, 0.05))))).mul(one.sub(T.smoothstep(E.windowTop, E.windowTop + 0.07, dir.y))).mul(T.step(0.004, dir.y));
        const pane = one.sub(T.smoothstep(0.3, 0.42, T.abs(T.fract(wa).sub(0.5)))).mul(one.sub(T.smoothstep(0.28, 0.42, T.abs(T.fract(wy).sub(0.5)))));
        const wk = hash(wc.add(T.vec2(9.9, 1.1))), winCol = T.mix(T.mix(v3(lin('#ffc878')), v3(lin('#bfe6ff')), T.step(0.55, wk)), v3(lin('#38d0c0')), T.step(0.85, wk));
        env = env.add(winCol.mul(lit.mul(pane).mul(E.windowGain)));
      }
      return env.mul(SK.mirror);
    };
    const skyRf = skySample(Rf);   // once: the film and the standing water both use it
    let skyFilm = T.mix(skySample(T.normalize(Rb.add(T.vec3(0, 0.15, 0)))), skyRf, gloss.mul(gloss));
    let skyWater = T.min(skyRf, W.waterMax).mul(T.mix(1 - W.waterVar, 1, fbm(0.5, 2, 0.8))).mul(v3(lin(W.waterTint)));
    // --- the subject in the water: the reflected ray against the capsules; soft coverage that widens with the ray's length and the roughness
    const MR = R.subject;
    if (MR.on) {
      let cov = T.float(0), bestT = T.float(1e4), body = T.vec3(0, 0, 0);
      for (let i = 0; i < NS; i++) {
        const A4 = U.capA[i], B4 = U.capB[i], a0 = A4.xyz, u = B4.xyz.sub(a0), w0 = a0.sub(wp);
        const qa = T.dot(u, u), qb = T.dot(u, Rf), qd = T.dot(u, w0), qe = T.dot(Rf, w0);
        const s = T.clamp(qe.mul(qb).sub(qd).div(T.max(qa.sub(qb.mul(qb)), 1e-5)), 0, 1), t = T.max(qe.add(s.mul(qb)), 0);
        const dd = T.length(w0.add(u.mul(s)).sub(Rf.mul(t))), soft = T.float(MR.soft).add(t.mul(MR.softGrow)).add(rgh.mul(RG.subjectSoft));
        const c = one.sub(T.smoothstep(A4.w.sub(soft), A4.w.add(soft), dd)).mul(B4.w), near = c.mul(T.step(t, bestT));
        body = T.mix(body, U.capC[i].xyz, near); bestT = T.mix(bestT, t, T.step(0.5, near)); cov = T.max(cov, c);
      }
      const bodyCol = body.mul(v3(lin(SK.horizon)).mul(SK.light * MR.light)), bodyK = cov.mul(T.step(0.0, Rf.y)).mul(MR.strength);
      skyFilm = T.mix(skyFilm, bodyCol, bodyK); skyWater = T.mix(skyWater, bodyCol, bodyK);
    }
    if (RG.on && RG.contrast) { const ck = rgh.mul(RG.contrast); skyFilm = skyFilm.div(one.add(skyFilm.mul(ck))); skyWater = skyWater.div(one.add(skyWater.mul(ck))); }
    // --- rain hitting the road: 6 cm splash crowns flash and fade
    const dropQ = p.mul(T.vec2(sx(W.dropScale), W.dropScale)), dropCell = T.floor(dropQ), dropHit = T.step(1 - W.dropShare, hash(dropCell.add(41.7))), dropAge = T.fract(U.time.mul(1.9).add(hash(dropCell).mul(13.1)));
    const dropR = T.length(T.fract(dropQ).sub(0.5).sub(hash2(dropCell).sub(0.5).mul(0.6)));
    const drops = one.sub(T.smoothstep(0.03, 0.09, T.abs(dropR.sub(dropAge.mul(0.22))))).mul(dropHit).mul(one.sub(dropAge).pow(3)).mul(W.drops).mul(T.max(pud, W.dropsDry));
    // --- shadows: no engine shadow reaches an unlit custom material, and the sun's shadow map is the costliest light in the scene.
    // A wide soft ellipse under the subject, a tight core and wheel spots, then the capsules thrown along the light.
    const SH = R.shadow, Fo = U.foot, hc = T.cos(Fo.w), hs = T.sin(Fo.w), dq = T.vec2(wp.x.sub(Fo.x), wp.z.sub(Fo.y));
    const shx = dq.x.mul(hc).sub(dq.y.mul(hs)).div(SH.length), shz = dq.x.mul(hs).add(dq.y.mul(hc)).div(SH.width);
    let shade = one.sub(T.exp(shx.mul(shx).add(shz.mul(shz)).mul(-2.2)).mul(SH.strength).mul(Fo.z));
    const SC = SH.core, wv = U.wh.map((u4) => T.vec2(u4.x, u4.y)), won = U.wh[0].z;
    { const fm = wv[2].add(wv[3]).mul(0.5), rm = wv[0].add(wv[1]).mul(0.5), cen = fm.add(rm).mul(0.5), axV = fm.sub(rm).add(T.vec2(1e-4, 0)), base0 = T.length(axV), ax = axV.div(base0);
      const track = T.length(wv[0].sub(wv[1])).max(0.05), q = T.vec2(wp.x, wp.z).sub(cen);
      const al = T.dot(q, ax).div(base0.mul(0.63)), ac = T.dot(q, T.vec2(ax.y.negate(), ax.x)).div(track.mul(0.8)), e2 = al.mul(al).add(ac.mul(ac));
      let spots = T.float(0); for (const c of wv) spots = T.max(spots, T.exp(T.dot(T.vec2(wp.x, wp.z).sub(c), T.vec2(wp.x, wp.z).sub(c)).div(-(SC.wheelR * SC.wheelR))));
      const on = won.mul(Fo.z);
      shade = shade.mul(one.sub(T.exp(e2.mul(e2).mul(-2)).mul(SC.strength).mul(on))).mul(one.sub(spots.mul(SC.wheel).mul(on))); }
    let castOcc = T.float(0);
    if (SH.cast.on) { const L = U.light;
      for (let i = 0; i < NS; i++) {
        const A4 = U.capA[i], B4 = U.capB[i], ap = A4.xyz.sub(wp), bp = B4.xyz.sub(wp), ta = T.dot(ap, L), tb = T.dot(bp, L);
        const a2 = ap.sub(L.mul(ta)), u = bp.sub(L.mul(tb)).sub(a2), s = T.clamp(T.dot(a2, u).negate().div(T.max(T.dot(u, u), 1e-6)), 0, 1);
        const d = T.length(a2.add(u.mul(s))), t = ta.add(tb).mul(0.5), r = A4.w;
        castOcc = T.max(castOcc, one.sub(T.smoothstep(r.mul(0.7), r.mul(1.3).add(t.mul(SH.cast.soften)), d)).mul(T.step(0, t)).mul(B4.w).mul(U.capC[i].w)); }
      shade = shade.mul(one.sub(castOcc.mul(SH.cast.strength).mul(Fo.z.mul(0.5).add(0.5)))); }
    // --- together: film and standing water shaded apart, then mixed by coverage (mixing their inputs lit every half-covered edge
    // pixel with the bright film sky at water strength: a bright rim round each puddle)
    const base = albedo.mul(v3(lin(SK.horizon)).mul(SK.light)).mul(shade);
    const filmUneven = T.mix(1 - W.filmVar, 1, T.smoothstep(0.3, 0.7, fbm(0.6, 2, 0.9)));
    const Ff = T.max(F, T.max(T.float(W.fresnelFloor).mul(T.max(sheenM, 0.4)), sheenM.mul(W.sheenFloor))); // a painterly floor: from 1 m up real Fresnel leaves the near film dead
    const distGain = T.mix(W.mirrorNear, W.mirrorMid, T.smoothstep(W.mirrorFrom, W.mirrorTo, farD));
    const mFilm = Ff.mul(gloss).mul(distGain).mul(T.max(T.max(T.mix(W.film, W.farFilm, farK).mul(filmUneven), sheenM.mul(W.sheenFilm)), streakM)).mul(T.mix(1, 0.6, cracks)), mWater = T.max(F, T.float(W.waterFloor)).mul(distGain);
    const seeK = one.sub(rgh.mul(RG.on ? RG.see : 0)), mFilmS = mFilm.mul(seeK), mWaterS = mWater.mul(seeK);
    const film = base.mul(one.sub(mFilmS.mul(0.7))).add(skyFilm.mul(v3(lin(W.filmTint))).mul(mFilmS).mul(T.mix(1, shade, SH.reflect)));
    const pool = base.mul(one.sub(mWaterS.mul(0.7))).add(skyWater.mul(mWaterS).mul(T.mix(1, shade, SH.reflect)));
    const glintM = T.smoothstep(W.glintLo, W.glintLo + 0.25, aggV).mul(one.sub(pud)).mul(asphaltM).mul(T.smoothstep(14, 2, farD)).mul(W.glints);
    let colour = T.mix(film, pool, pud).add(skyGrad(0.1).mul(drops)).add(skyGrad(0.4).mul(glintM));
    const fog = T.max(T.min(one.sub(T.exp(T.max(farD.sub(SK.fogNear), 0).div(-SK.fogScale))), SK.fogCap), T.smoothstep(SK.fogFar * 0.85, SK.fogFar, farD));
    colour = T.mix(colour.mul(SK.gain), v3(lin(SK.fog)).mul(SK.fogGain), fog);
    const masks = T.mix(T.mix(T.mix(T.mix(T.mix(T.vec3(0.5, 0.08, 0.08), T.vec3(0.1, 0.6, 0.1), T.max(T.max(walkM, beyondM), kerbM)), T.vec3(0, 0.6, 0.6), damp.mul(0.6)), T.vec3(1, 0.85, 0), paintM), T.vec3(0.1, 0.3, 1), pud), T.vec3(0, 0, 0), cracks);
    colour = T.mix(colour, masks, T.clamp(one.sub(T.abs(U.debug.sub(1))), 0, 1));   // debug 1 (also live: WET_ROAD.uniforms.debug.value = 1)
    if (R.debug === 2) colour = T.vec3(rgh, T.float(0.15), one.sub(rgh));
    if (R.debug === 3) colour = T.mix(colour, T.vec3(0, 3, 0.3), castOcc);
    if (R.debug === 4) colour = T.vec3(T.step(0.5, T.fract(farD.div(2))), T.smoothstep(0, 40, farD), 0);
    colour = T.max(colour, 0);
    m.colorNode = SK.encode ? T.pow(colour.min(1), 1 / 2.2) : colour;   // default: linear out, the renderer encodes it
    m.side = three.DoubleSide;
    return m;
  };
}

async function startRoad() {
  await spline.ready;
  wetBeacon('script start');
  const S = WET_CORE, R0 = ROAD, UNIT = S.unit, bad0 = roadCheck(R0);
  if (bad0.length) return wetBanner(bad0.join('; '));
  const cam = await spline.findObjectByName(S.names.camera);
  if (!cam) return wetBanner('no camera named "' + S.names.camera + '" (the Play camera; see references/setup.md)');
  const U = {};
  // build the material and prove every pattern along x repeats on the period: noise of scale s wraps after 289 cells
  // (period x s / 289 whole), a pattern of length L when period / L is whole. A seam every period metres otherwise.
  async function makeRoad(R) {
    const scales = { noise: [], period: [] };
    let inner = null;
    const material = await spline.createCustomMaterial((three) => { try { return roadFactory(R, U, scales)(three); } catch (e) { inner = e; return new three.MeshBasicNodeMaterial(); } });
    if (inner) throw inner;
    const whole = (v) => Math.abs(v - Math.round(v)) < 1e-6;
    const bad = scales.noise.filter((s) => !whole(S.period * s / 289)).map((s) => 'noise ' + s).concat(scales.period.filter((L) => !whole(S.period / L)).map((L) => 'length ' + L));
    if (bad.length) wetBanner('patterns that do not repeat on the period (a seam every ' + S.period + ' m): ' + bad.join(', '));
    if (!scales.noise.length || !scales.period.length) wetBanner('the road registered no pattern scales: the periodicity check checks nothing');
    wetBeacon('road scales ' + scales.noise.length + ' noise, ' + scales.period.length + ' lengths, ' + bad.length + ' bad');
    return material;
  }
  let material, R = R0;
  try { material = await makeRoad(R); } catch (e) { return wetBanner('the road material failed (' + (e && e.message) + ')'); }
  // the quad, fixed; two quads folded far away keep its bounds wide (never culled)
  const [x0, x1, zw] = R.extent.map((v) => v * UNIT), corners = [[x0, -zw], [x1, -zw], [x0, zw], [x1, zw]];
  const vertices = new Float32Array(36), normals = new Float32Array(36), uvs = new Float32Array(24), indices = [];
  for (let q = 0; q < 3; q++) {
    for (let c = 0; c < 4; c++) { const at = q === 0 ? corners[c] : [q === 1 ? -1e6 : 1e6, q === 1 ? -1e6 : 1e6]; vertices.set([at[0], 0, at[1]], q * 12 + c * 3); normals[q * 12 + c * 3 + 1] = 1; }
    indices.push(q * 4, q * 4 + 2, q * 4 + 1, q * 4 + 1, q * 4 + 2, q * 4 + 3);
  }
  let road = await spline.findObjectByName('Road surface');
  try { if (road) await spline.setMaterial(road.id, material); else road = await spline.createObject('CustomMesh', { name: 'Road surface', position: { x: 0, y: 0, z: 0 }, vertices, uvs, normals, indices, material }); }
  catch (e) { return wetBanner('the road could not be made (' + (e && e.message) + ')'); }
  try { spline.updateObject(road.id, { castShadow: false, receiveShadow: false }); } catch (e) {}
  wetBeacon('materials: road ok');
  async function rebuild(over) { const t0 = performance.now(); R = wetLock(wetMerge(R0, over || {})); const mat = await makeRoad(R); await spline.setMaterial(road.id, mat); wetBeacon('rebuilt in ' + (performance.now() - t0).toFixed(0) + ' ms'); }

  // the subject's numbers, every frame (window.WET_SUBJECT, metres): capsules, colours, wheels, light, speed, air
  const subj = { names: null };
  function readSubject() {
    const W = window.WET_SUBJECT; if (!W || !W.capsules) { U.foot.value.z = 0; return null; }
    if (subj.names !== W.names) { subj.names = W.names; const cast = W.cast || W.names;   // colours and cast flags change only with the name list
      W.names.slice(0, R.subject.max).forEach((n, i) => { const h = (W.colours && W.colours[n]) || '#404040', c = [1, 3, 5].map((k) => Math.pow(parseInt(h.slice(k, k + 2), 16) / 255, 2.2)); U.capC[i].value.set(c[0], c[1], c[2], cast.includes(n) ? 1 : 0); });
      if (W.names.length > R.subject.max) wetBanner('the subject publishes ' + W.names.length + ' capsules, the road mirrors ' + R.subject.max + ' (road.subject.max)'); }
    const caps = W.capsules(), air = W.air ? W.air() : 0, k = Math.max(0, 1 - R.subject.airFade * air);
    let sx = 0, sz = 0, n = 0;
    for (let i = 0; i < R.subject.max; i++) { const c = caps && caps[i];
      if (c && c[3]) { U.capA[i].value.set(c[0][0], c[0][1], c[0][2], c[2]); U.capB[i].value.set(c[1][0], c[1][1], c[1][2], k); sx += c[0][0] + c[1][0]; sz += c[0][2] + c[1][2]; n += 2; } else U.capB[i].value.w = 0; }
    const wh = W.wheels ? W.wheels() : null;
    if (wh) { wh.forEach((w, i) => U.wh[i].value.set(w[0], w[1], 1, 0)); sx = (wh[0][0] + wh[1][0] + wh[2][0] + wh[3][0]) / 4; sz = (wh[0][1] + wh[1][1] + wh[2][1] + wh[3][1]) / 4; n = 1;
      U.foot.value.w = Math.atan2(-((wh[2][1] + wh[3][1]) - (wh[0][1] + wh[1][1])), (wh[2][0] + wh[3][0]) - (wh[0][0] + wh[1][0])); }
    else { U.wh.forEach((u) => { u.value.z = 0; }); if (n) { sx /= n; sz /= n; n = 1; } U.foot.value.w = 0; }
    if (n) { U.foot.value.x = sx; U.foot.value.y = sz; U.foot.value.z = Math.max(0, 1 - air / 0.6); } else U.foot.value.z = 0;
    const l = W.light ? W.light() : null; if (l) { const v = Array.isArray(l) ? l : [l.x, l.y, l.z], m = Math.hypot(v[0], v[1], v[2]) || 1; U.light.value.set(v[0] / m, v[1] / m, v[2] / m); }
    return W;
  }
  // camera: an orbit round the subject's footprint (drag turns, wheel zooms, R / F lower and raise it), or a fixed eye with a little life
  const C = R.camera, M3 = {
    toEuler(m) { const d = 180 / Math.PI, y = Math.asin(Math.max(-1, Math.min(1, m[2])));
      return Math.abs(m[2]) < 1 - 1e-10 ? { x: Math.atan2(-m[5], m[8]) * d, y: y * d, z: Math.atan2(-m[1], m[0]) * d } : { x: Math.atan2(m[7], m[4]) * d, y: y * d, z: 0 }; },
    lookFrom(pos, at) { let z = [pos[0] - at[0], pos[1] - at[1], pos[2] - at[2]]; const zl = Math.hypot(z[0], z[1], z[2]) || 1; z = [z[0] / zl, z[1] / zl, z[2] / zl];
      let x = [z[2], 0, -z[0]]; const xl = Math.hypot(x[0], x[2]) || 1; x = [x[0] / xl, 0, x[2] / xl];
      const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
      return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; } };
  readSubject();   // the subject block poses itself after spline.ready: wait for its footprint, or the orbit measures its start from the origin
  for (let i = 0; i < 40 && window.WET_SUBJECT && !U.foot.value.z; i++) { await new Promise((r) => setTimeout(r, 50)); readSubject(); }
  const pv = () => [(U.foot.value.z ? U.foot.value.x : 0) * UNIT, C.pivotY * UNIT, (U.foot.value.z ? U.foot.value.y : 0) * UNIT]; // the pivot is the subject's footprint at boot and after
  let piv = pv(); const eye = C.eye.map((v) => v * UNIT), off0 = [eye[0] - piv[0], eye[1] - piv[1], eye[2] - piv[2]], r0 = Math.hypot(...off0) / UNIT;
  const orb = { yaw: Math.atan2(off0[2], off0[0]), pitch: Math.asin(off0[1] / (r0 * UNIT)), dist: r0 }, goal = { ...orb };
  const LOW = C.low; let camH = eye[1] / UNIT; const hMax = camH;
  if (LOW.start != null) { camH = Math.max(LOW.min, Math.min(hMax, LOW.start)); goal.pitch = orb.pitch = Math.asin(Math.max(-0.99, Math.min(0.99, (camH - C.pivotY) / goal.dist))); }
  let drag = null; const keys = new Set();
  window.addEventListener('keydown', (e) => { if (LOW.up.includes(e.code) || LOW.down.includes(e.code)) { keys.add(e.code); e.preventDefault(); } });
  window.addEventListener('keyup', (e) => keys.delete(e.code)); window.addEventListener('blur', () => keys.clear());
  window.addEventListener('pointerdown', (e) => { if (e.button === 0) drag = { x: e.clientX, y: e.clientY }; });
  window.addEventListener('pointerup', () => { drag = null; }); window.addEventListener('pointercancel', () => { drag = null; });
  window.addEventListener('pointermove', (e) => { if (!drag || !C.orbit) return; goal.yaw += (e.clientX - drag.x) * C.turn; goal.pitch = Math.min(C.pitch[1], Math.max(C.pitch[0], goal.pitch + (e.clientY - drag.y) * C.turn)); camH = C.pivotY + goal.dist * Math.sin(goal.pitch); drag = { x: e.clientX, y: e.clientY }; });
  window.addEventListener('wheel', (e) => { goal.dist = Math.min(C.distance[1], Math.max(C.distance[0], goal.dist * Math.exp(e.deltaY * C.zoomStep))); }, { passive: true });
  const camEuler = M3.toEuler(M3.lookFrom(eye, C.aim.map((v) => v * UNIT)));
  function cameraStep(dt, t) {
    if (!C.orbit) { spline.updateObject(cam.id, { position: { x: eye[0], y: eye[1] + C.bob * UNIT * Math.sin(t * 7.3) * Math.sin(t * 2.9), z: eye[2] + C.sway * UNIT * Math.sin(t * 0.37) }, rotation: camEuler }); return; }
    const ks = Math.min(dt, 0.05) * LOW.rate; if (LOW.up.some((c) => keys.has(c))) camH = Math.min(hMax * 3, camH + ks); if (LOW.down.some((c) => keys.has(c))) camH = Math.max(LOW.min, camH - ks);
    if (!drag) goal.pitch = Math.min(C.pitch[1], Math.max(C.pitch[0], Math.asin(Math.max(-0.99, Math.min(0.99, (camH - C.pivotY) / goal.dist)))));
    const k = 1 - Math.exp(-C.damping * dt), kf = 1 - Math.exp(-C.follow * dt), p = pv();
    for (const n of ['yaw', 'pitch', 'dist']) orb[n] += (goal[n] - orb[n]) * k;
    piv = piv.map((v, i) => v + (p[i] - v) * kf);
    const r = orb.dist * UNIT, e3 = [piv[0] + r * Math.cos(orb.pitch) * Math.cos(orb.yaw), piv[1] + r * Math.sin(orb.pitch), piv[2] + r * Math.cos(orb.pitch) * Math.sin(orb.yaw)];
    spline.updateObject(cam.id, { position: { x: e3[0], y: e3[1], z: e3[2] }, rotation: M3.toEuler(M3.lookFrom(e3, piv)) });
  }
  // one clock: the distance is integrated once; everything reads it. window.WET_FREEZE = t freezes the ride t seconds in (lab).
  let dist = 0, clock = 0, last = performance.now(), frames = 0, report = 0, worst = 0, sum = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    const W = readSubject(), v = W && W.speed ? W.speed() : S.speed, freeze = window.WET_FREEZE, before = dist;
    if (typeof freeze === 'number') { clock = freeze; dist = freeze * v; } else { clock += dt; dist += v * dt; }
    U.step.value = dist - before; U.dist.value = dist % S.period; U.time.value = clock % 1000;
    cameraStep(dt, clock);
    frames++; sum += dt; worst = Math.max(worst, dt); report += dt;
    if (report > 3) { wetBeacon('frame mean ' + (1000 * sum / frames).toFixed(1) + ' ms max ' + (1000 * worst).toFixed(0) + ' n ' + frames + ' dist ' + dist.toFixed(0)); report = 0; frames = 0; sum = 0; worst = 0; }
  }
  window.WET_ROAD = { settings: () => R, distance: () => dist, speed: () => { const W = window.WET_SUBJECT; return W && W.speed ? W.speed() : S.speed; }, uniforms: U, rebuild,
    orbit: { state: () => ({ ...orb, camH, pivot: piv.map((v) => v / UNIT) }), goal, setHeight: (h) => { camH = h; } } };
  if (C.orbit) cameraStep(1, 0);
  requestAnimationFrame(frame);
}
startRoad().catch((e) => wetBanner('road boot: ' + (e && e.message || e)));
// WET-ROAD-END
