# Offline gate for a rig run, no Blender needed. python3 check.py ik_bench.json [bench.json] [rig_report.json]
# Fails (exit 1) on: a pose stretching edges past the limits, a planted foot out of reach, unweighted or filled
# vertices, a GLB rest rotation that is not identity (pass the export's printed GLB JSON as a file to check it too).
import json, sys
LIM = {'stretch_max': 9.0, 'stretch_p999': 2.5, 'foot_err_cm': 1.0}
bad = []
for path in sys.argv[1:]:
    d = json.load(open(path))
    if 'non_identity_rest' in d:
        if d['non_identity_rest']: bad.append(f"{path}: non-identity rest {d['non_identity_rest']}")
        continue
    if 'unweighted_after_transfer' in d:
        if d['unweighted_after_transfer'] or d.get('filled', 0) > 0.002 * max(1, sum(d.get('per_bone', {}).values())):
            bad.append(f"{path}: unweighted {d['unweighted_after_transfer']}, filled {d.get('filled')}")
        continue
    for name, r in d.items():
        for k in ('stretch_max', 'stretch_p999'):
            if r.get(k, 0) > LIM[k]: bad.append(f"{name}: {k} {r[k]} > {LIM[k]} (worst bones {r.get('worst_bones', r.get('worst', '?'))})")
        for side, e in (r.get('foot_err_cm') or {}).items():
            if e > LIM['foot_err_cm']: bad.append(f"{name}: {side} foot {e} cm out of reach (lower or move the hips)")
print('\n'.join(['FAIL ' + b for b in bad]) or f'ok ({len(sys.argv) - 1} files)')
sys.exit(1 if bad else 0)
