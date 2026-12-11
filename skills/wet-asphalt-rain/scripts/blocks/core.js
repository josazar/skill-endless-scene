// WET-CORE-BEGIN: settings shared by every block, helpers, the loud banner. Units: metres; objects in scene units (x unit).
const wetLock = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) wetLock(o[k]); } return o; };
// a copy of `base` with the keys of `over` replaced (objects merge, arrays of objects merge by index, the rest replaces), frozen
function wetMerge(base, over) {
  if (over === undefined) return base;
  if (Array.isArray(base) && Array.isArray(over) && base.length && base.every((b) => b && typeof b === 'object' && !Array.isArray(b))) return over.map((o, i) => wetMerge(base[i] || base[base.length - 1], o));
  if (!over || typeof over !== 'object' || Array.isArray(over) || !base || typeof base !== 'object' || Array.isArray(base)) return over;
  const out = {}; for (const k of new Set([...Object.keys(base), ...Object.keys(over)])) out[k] = k in over ? wetMerge(base[k], over[k]) : base[k]; return out;
}
// keys in `over` that `base` does not have: a typo in the config must fail loudly, not be ignored
function wetUnknown(base, over, path, out) {
  out = out || [];
  if (!over || typeof over !== 'object' || Array.isArray(over) || !base || typeof base !== 'object' || Array.isArray(base)) return out;
  for (const k of Object.keys(over)) { if (!(k in base)) out.push((path ? path + '.' : '') + k); else wetUnknown(base[k], over[k], (path ? path + '.' : '') + k, out); }
  return out;
}
const WET_CORE_DEFAULTS = {
  unit: 100,                     // scene units per metre
  speed: 7,                      // m/s: how fast the road flows past (0 = a still road; the rain keeps falling); a subject's speed() wins
  period: 2890,                  // m: the travelled distance wraps here; every pattern along x repeats on it (checked at load)
  grade: 0,                      // deg: an endless descent (downhill toward +x); the ground frame stays flat, the mirrored sky and the rain lean
  fov: 63,                       // the Play camera's vertical fov (deg): used to keep streaks at least 1 px wide
  names: { camera: 'Rain Camera', subject: 'Subject' },
};
const WET_CORE = wetLock(wetMerge(WET_CORE_DEFAULTS, (typeof WET_CONFIG !== 'undefined' && WET_CONFIG.core) || {}));
function wetBanner(text) {
  let el = document.getElementById('wet-banner');
  if (!el) { el = document.createElement('div'); el.id = 'wet-banner'; document.body.appendChild(el); }
  el.style.cssText = 'position:fixed;left:12px;top:12px;max-width:70vw;padding:8px 12px;border-radius:6px;background:rgba(150,20,20,0.88);color:#fff;font:600 13px/1.4 system-ui,sans-serif;z-index:9999;white-space:pre-line';
  el.textContent = (el.textContent ? el.textContent + '\n' : '') + 'Wet road: ' + text; console.error('Wet road: ' + text); wetBeacon('error ' + text);
}
function wetBeacon(text) {}      // status lines (script start, materials ok, errors); a lab may point this at a local listener (TEMP)
{ const bad = wetUnknown(WET_CORE_DEFAULTS, (typeof WET_CONFIG !== 'undefined' && WET_CONFIG.core) || {}); if (bad.length) setTimeout(() => wetBanner('unknown core settings: ' + bad.join(', ')), 0); }
// WET-CORE-END
