#!/usr/bin/env node
// Builds the HTML-content document (the wet road, the rain, optionally a simple subject) and the run_code setup recipe.
//   node make_document.mjs <config.json> <out-dir>
// config.json: { "core": {...}, "road": {...}, "rain": {...} | false, "subject": {...} | false } - overrides of the
// defaults written in blocks/*.js (unknown keys fail at load with a banner, and in check.mjs before you send).
// Writes <out-dir>/wet-road.html (send with set_html_content once; later changes as minimal edit_html_content edits)
// and <out-dir>/setup.dsl.js (one run_code call: background, Play camera, sun shadows off).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [cfgPath, outDir] = process.argv.slice(2);
if (!cfgPath || !outDir) { console.error('usage: node make_document.mjs <config.json> <out-dir>'); process.exit(2); }
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
for (const k of Object.keys(cfg)) if (!['core', 'road', 'rain', 'subject', '$comment'].includes(k)) { console.error('unknown top-level key ' + k); process.exit(1); }
const block = (n) => fs.readFileSync(path.join(here, 'blocks', n + '.js'), 'utf8');
const config = { core: cfg.core || {}, road: cfg.road || {}, rain: cfg.rain === false ? { on: false } : (cfg.rain || {}), subject: cfg.subject === false ? { on: false } : (cfg.subject || {}) };
const parts = [
  '// WET-CONFIG-BEGIN: the overrides of this scene (the defaults and their meaning are in each block below)',
  'const WET_CONFIG = ' + JSON.stringify(config, null, 1).replace(/\n\s*/g, ' ') + ';',
  '// WET-CONFIG-END',
  block('core'),
  cfg.subject === false ? '' : block('subject'),
  block('road'),
  cfg.rain === false ? '' : block('rain'),
].filter(Boolean);
const script = parts.join('\n');
try { new Function(script); } catch (e) { console.error('the generated script does not parse: ' + e.message); process.exit(1); }   // parse only, nothing runs
const html = '<!doctype html>\n<html>\n<head>\n<meta charset="utf-8">\n</head>\n<body>\n<script>\n' + script + '\n</script>\n</body>\n</html>\n';
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'wet-road.html'), html);

// The setup recipe. The background is the fog colour as the road shows it (linear x fogGain, encoded): a first guess
// that Play must confirm (measure the far road against the background on the first capture).
const lin = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
const sky = Object.assign({ fog: '#639489', fogGain: 1.35 }, (cfg.road && cfg.road.sky) || {});
const enc = (v) => Math.round(255 * Math.pow(Math.min(1, v), 1 / 2.2)).toString(16).padStart(2, '0');
const bg = '#' + lin(sky.fog).map((v) => enc(v * sky.fogGain)).join('');
const core = Object.assign({ fov: 63, names: { camera: 'Rain Camera' } }, cfg.core || {});
const camName = (core.names && core.names.camera) || 'Rain Camera', near = (cfg.road && cfg.road.camera && cfg.road.camera.near) || 1;
const setup = `// One run_code call, once per file (a second run adds a second camera).
background('${bg}');
fog('none');
const cam = add('PerspectiveCamera');
rename('${camName}');
camera({ fov: ${core.fov}, near: ${near}, far: 100000 }, cam);
setPlayCamera(cam);
playControls('none');
select(o => o.isLight);
updateLight({ shadows: false });
`;
fs.writeFileSync(path.join(outDir, 'setup.dsl.js'), setup);
console.log('wrote ' + path.join(outDir, 'wet-road.html') + ' (' + html.length + ' chars, blocks: core' + (cfg.subject === false ? '' : ', subject') + ', road' + (cfg.rain === false ? '' : ', rain') + ') and setup.dsl.js (background ' + bg + ')');
