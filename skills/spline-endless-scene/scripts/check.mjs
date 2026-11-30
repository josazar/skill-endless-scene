// Offline check of the whole skill: structure, links, autonomy, then each sub-skill's own check.
// usage: node scripts/check.mjs            (from the skill folder or anywhere)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const fail = msg => failures.push(msg);

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const p = path.join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const files = walk(root);
const rel = p => path.relative(root, p);

// 1. The entry point: portable frontmatter (name + description only), short body.
const skill = readFileSync(path.join(root, 'SKILL.md'), 'utf8');
const front = skill.match(/^---\n([\s\S]*?)\n---\n/);
if (!front) fail('SKILL.md: no frontmatter');
else {
  const keys = front[1].split('\n').map(l => l.split(':')[0]);
  if (keys.join() !== 'name,description') fail('SKILL.md: frontmatter must hold name and description only');
  if (!front[1].includes('name: ' + path.basename(root))) fail('SKILL.md: name must equal the folder name');
}
if (skill.split('\n').length > 120) fail('SKILL.md: over 120 lines');

// 2. One SKILL.md only: a nested one would be registered as a separate skill by some agents.
for (const f of files) if (path.basename(f) === 'SKILL.md' && path.dirname(f) !== root) fail(rel(f) + ': nested SKILL.md');

// 3. Every sub-skill in the routing table exists, and every sub-skill folder is routed.
const routed = [...skill.matchAll(/\(subskills\/([a-z-]+)\/SUBSKILL\.md\)/g)].map(m => m[1]);
const present = readdirSync(path.join(root, 'subskills')).filter(n => statSync(path.join(root, 'subskills', n)).isDirectory());
for (const n of present) {
  if (!existsSync(path.join(root, 'subskills', n, 'SUBSKILL.md'))) fail('subskills/' + n + ': no SUBSKILL.md');
  if (!routed.includes(n)) fail('subskills/' + n + ': not in the routing table of SKILL.md');
}
for (const n of routed) if (!present.includes(n)) fail('SKILL.md routes to a missing sub-skill: ' + n);

// 4. Relative links in markdown resolve inside the skill folder.
for (const f of files.filter(f => f.endsWith('.md'))) {
  for (const [, target] of readFileSync(f, 'utf8').matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
    if (/^[a-z]+:/i.test(target)) continue;
    const abs = path.resolve(path.dirname(f), target);
    if (!abs.startsWith(root)) fail(rel(f) + ': link leaves the skill folder: ' + target);
    else if (!existsSync(abs)) fail(rel(f) + ': broken link: ' + target);
  }
}

// 5. Autonomy: no machine paths, people, private repos or tickets in shipped text.
// Built from fragments so this file does not match its own patterns.
const banned = new RegExp(['/Us' + 'ers/', 'jos' + 'azar', 'git' + 'hub\\.com', 'spline' + 'tool', 'useful-' + 'skills',
  'CO' + 'M-[0-9]', '\\bd' + 'og\\b'].join('|'), 'i');
for (const f of files.filter(f => /\.(md|js|mjs|json|html)$/.test(f))) {
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    if (banned.test(line)) fail(rel(f) + ':' + (i + 1) + ': not autonomous: ' + line.trim().slice(0, 80));
  });
}

// 6. Each sub-skill's own offline check.
const subChecks = { road: ['scripts/check.mjs', 'road.json'] };
for (const [name, args] of Object.entries(subChecks)) {
  const dir = path.join(root, 'subskills', name);
  try { execFileSync(process.execPath, args, { cwd: dir, stdio: 'pipe' }); }
  catch (e) { fail('subskills/' + name + ': own check failed\n' + String(e.stdout || '') + String(e.stderr || '')); }
}

// 7. Drafts are allowed while building, but listed; --final refuses them.
const drafts = present.filter(n => /\*\*Status\*\*: draft/.test(readFileSync(path.join(root, 'subskills', n, 'SUBSKILL.md'), 'utf8')));
if (process.argv.includes('--final') && drafts.length) fail('draft sub-skills left: ' + drafts.join(', '));

if (failures.length) { console.error(failures.map(f => 'FAIL ' + f).join('\n')); process.exit(1); }
console.log('ok: ' + present.length + ' sub-skills (' + (drafts.length ? 'drafts: ' + drafts.join(', ') : 'no drafts') + ')');
