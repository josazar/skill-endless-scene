// WET-SUBJECT-BEGIN: publishes window.WET_SUBJECT for a simple subject (a group of primitives described by capsules).
// Skip this block when the scene's own subject code publishes the contract itself (references/subject-contract.md).
// The road mirrors the capsules and throws their shadow; the rain pops drops off them and sprays water at the wheels.
// Local frame of the group: metres, x forward (the road flows toward -x), y up from the road surface, z to the right.
const SUBJECT_DEFAULTS = {
  on: true,
  group: null,                   // the subject's group name (null = WET_CORE.names.subject); its x, z rest position is read once; y = 0 is the road
  capsules: [                    // name, a and b ends (local m), radius (m), sRGB albedo as seen under the scene's light, cast a shadow, splash weight
    { name: 'body', a: [0, 0.5, 0], b: [0, 1.2, 0], r: 0.25, colour: '#b84e14', cast: true, splash: 1 },
  ],
  wheels: null,                  // null, or 4 ground contacts [x, z] local m: rear left, rear right, front left, front right
  weave: [0, 6],                 // [m, s]: a slow side-to-side weave across the lane (0 = still), and its period
  lean: 0,                       // deg of roll into the weave
  yawFollow: 1,                  // share of the weave's heading the group turns by
  bob: [0, 2],                   // [m, Hz]: vertical bob (a push, a stride)
};
const SUBJECT = wetLock(wetMerge(SUBJECT_DEFAULTS, (typeof WET_CONFIG !== 'undefined' && WET_CONFIG.subject) || {}));
function subjectCheck(S) {
  const bad = wetUnknown(SUBJECT_DEFAULTS, (typeof WET_CONFIG !== 'undefined' && WET_CONFIG.subject) || {}).map((k) => 'unknown setting subject.' + k);
  const v3 = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), hex = (v) => /^#[0-9a-f]{6}$/i.test(v);
  if (!Array.isArray(S.capsules) || S.capsules.length < 1 || S.capsules.length > 16) bad.push('subject.capsules: 1 .. 16');
  else S.capsules.forEach((c, i) => { if (typeof c.name !== 'string' || !v3(c.a) || !v3(c.b) || !(c.r > 0 && c.r < 3) || !hex(c.colour)) bad.push('subject.capsules[' + i + ']: name, a, b [x, y, z] m, r m, colour #rrggbb'); });
  if (S.wheels !== null && !(Array.isArray(S.wheels) && S.wheels.length === 4 && S.wheels.every((w) => Array.isArray(w) && w.length === 2 && w.every(Number.isFinite)))) bad.push('subject.wheels: null or 4 [x, z]');
  if (!(Array.isArray(S.weave) && S.weave.length === 2 && S.weave[1] > 0) || !(Array.isArray(S.bob) && S.bob.length === 2)) bad.push('subject.weave / bob: [amount, period or Hz]');
  return bad;
}
(function startSubject() {
  const S = SUBJECT, bad = subjectCheck(S);
  if (bad.length) { setTimeout(() => wetBanner(bad.join('; ')), 0); return; }
  if (!S.on) return;
  const UNIT = WET_CORE.unit, n = S.capsules.length, caps = S.capsules.map((c) => [[0, 0, 0], [0, 0, 0], c.r, 0]), wh = S.wheels ? S.wheels.map(() => [0, 0]) : null;
  const pose = { x: 0, z: 0, yaw: 0, lift: 0, ok: false };
  const put = (p, out) => { const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw); out[0] = pose.x + p[0] * c + p[2] * s; out[1] = p[1] + pose.lift; out[2] = pose.z - p[0] * s + p[2] * c; return out; };
  function refresh() {
    S.capsules.forEach((c, i) => { put(c.a, caps[i][0]); put(c.b, caps[i][1]); caps[i][3] = pose.ok ? 1 : 0; });
    if (wh) S.wheels.forEach((w, i) => { const p = put([w[0], 0, w[1]], [0, 0, 0]); wh[i][0] = p[0]; wh[i][1] = p[2]; });
  }
  window.WET_SUBJECT = {
    names: S.capsules.map((c) => c.name),
    colours: Object.fromEntries(S.capsules.map((c) => [c.name, c.colour])),
    cast: S.capsules.filter((c) => c.cast !== false).map((c) => c.name),
    splash: Object.fromEntries(S.capsules.map((c) => [c.name, c.splash ?? 1])),
    capsules: () => caps, wheels: () => (wh && pose.ok ? wh : null), air: () => 0,
    speed: () => WET_CORE.speed, light: () => null,
  };
  (async () => {
    await spline.ready;
    const g = await spline.findObjectByName(S.group || WET_CORE.names.subject);
    if (!g) return wetBanner('no subject group named "' + (S.group || WET_CORE.names.subject) + '" (set subject.on: false when there is none)');
    const rest = { ...g.position }, rot = { ...g.rotation }, t0 = performance.now();
    pose.x = rest.x / UNIT; pose.z = rest.z / UNIT; pose.ok = true; refresh();
    const moving = S.weave[0] > 0 || S.bob[0] > 0;
    function frame(now) {
      if (moving) requestAnimationFrame(frame);
      const t = (now - t0) / 1000, w = 2 * Math.PI / S.weave[1], z = S.weave[0] * Math.sin(w * t), dz = S.weave[0] * w * Math.cos(w * t), v = Math.max(WET_CORE.speed, 0.1);
      pose.yaw = -Math.atan2(dz, v) * S.yawFollow; pose.z = rest.z / UNIT + z; pose.lift = S.bob[0] * Math.max(0, Math.sin(2 * Math.PI * S.bob[1] * t));
      refresh();
      spline.updateObject(g.id, { position: { x: rest.x, y: rest.y + pose.lift * UNIT, z: rest.z + z * UNIT }, rotation: { x: rot.x + S.lean * (dz / (S.weave[0] * w || 1)), y: rot.y + pose.yaw * 180 / Math.PI, z: rot.z } });
    }
    requestAnimationFrame(frame);
  })().catch((e) => wetBanner('subject: ' + (e && e.message || e)));
})();
// WET-SUBJECT-END
