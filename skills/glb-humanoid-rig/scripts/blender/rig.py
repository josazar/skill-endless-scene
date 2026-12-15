# Headless: humanoid rig + weights on a prepped mesh. [KNEE_BAND=0.04] blender -b -P rig.py -- prep.blend joints.json outdir
# Two armatures with the same heads: WRig (anatomical tails, for heat weights) and Rig (export: every bone +Z, roll 0,
# identity rest in glTF). Mixamo bone names. Weights: voxel proxy + heat weights, transferred, then part rules:
# head and helmet rigid on Head (the hood stays on the torso), gloves rigid on Hand, shoes on Foot / ToeBase, no limb
# weight across the midline, no arm weight on the torso, smoothing inside parts only, 4 influences, nearest-bone fill.
import bpy, sys, os, json, math, bmesh
import numpy as np
from mathutils import Vector, Matrix
argv = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=argv[0]); out = argv[2]
J = {k: tuple(v) for k, v in json.load(open(argv[1]))['joints'].items()}
J['Root'] = (0.0, J['Hips'][1], 0.0)
sh = bpy.data.objects['Body']; me = sh.data; N = len(me.vertices)
co = np.empty(N * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); X, Y, Z = co.T
B = [('Root', 'Root', None, 'Hips'), ('Hips', 'Hips', 'Root', 'Spine'), ('Spine', 'Spine', 'Hips', 'Spine1'),
     ('Spine1', 'Spine1', 'Spine', 'Spine2'), ('Spine2', 'Spine2', 'Spine1', 'Neck'), ('Neck', 'Neck', 'Spine2', 'Head'),
     ('Head', 'Head', 'Neck', 'HeadTop')]
for s in ('Left', 'Right'):
    B += [(s + 'Shoulder', s + 'Shoulder', 'Spine2', s + 'Arm'), (s + 'Arm', s + 'Arm', s + 'Shoulder', s + 'ForeArm'),
          (s + 'ForeArm', s + 'ForeArm', s + 'Arm', s + 'Hand'), (s + 'Hand', s + 'Hand', s + 'ForeArm', s + 'HandEnd'),
          (s + 'UpLeg', s + 'UpLeg', 'Hips', s + 'Leg'), (s + 'Leg', s + 'Leg', s + 'UpLeg', s + 'Foot'),
          (s + 'Foot', s + 'Foot', s + 'Leg', s + 'ToeBase'), (s + 'ToeBase', s + 'ToeBase', s + 'Foot', s + 'ToeEnd')]
def build(name, export):
    arm = bpy.data.armatures.new(name); ob = bpy.data.objects.new(name, arm); bpy.context.scene.collection.objects.link(ob)
    for o in bpy.context.selected_objects: o.select_set(False)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); eb = {}
    for n, h, p, t in B:
        b = arm.edit_bones.new(n); hv = Vector(J[h]); tv = Vector(J[t]); b.head = hv
        b.tail = hv + Vector((0, 0, max((tv - hv).length, 0.03))) if export else tv
        b.roll = 0; b.use_deform = n != 'Root'; eb[n] = b
    for n, h, p, t in B:
        if p: eb[n].parent = eb[p]; eb[n].use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT'); return ob
wrig = build('WRig', False); rig = build('Rig', True)
def make_proxy(voxel):
    old = bpy.data.objects.get('Px')
    if old: bpy.data.objects.remove(old, do_unlink=True)
    px = sh.copy(); px.data = sh.data.copy(); px.name = 'Px'; bpy.context.scene.collection.objects.link(px)
    px.vertex_groups.clear()
    for o in bpy.context.selected_objects: o.select_set(False)
    bpy.context.view_layer.objects.active = px; px.select_set(True)
    m = px.modifiers.new('R', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; bpy.ops.object.modifier_apply(modifier='R')
    pb = bmesh.new(); pb.from_mesh(px.data); pb.verts.ensure_lookup_table(); seen = set(); parts = []
    for v in pb.verts:
        if v.index in seen: continue
        st = [v]; seen.add(v.index); ids = []
        while st:
            a = st.pop(); ids.append(a)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b.index not in seen: seen.add(b.index); st.append(b)
        parts.append(ids)
    parts.sort(key=len, reverse=True)
    bmesh.ops.delete(pb, geom=[v for ids in parts[1:] for v in ids], context='VERTS'); pb.to_mesh(px.data); pb.free()
    for o in bpy.context.selected_objects: o.select_set(False)
    px.select_set(True); wrig.select_set(True); bpy.context.view_layer.objects.active = wrig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO'); return px
def frac(px):
    w = np.zeros(len(px.data.vertices))
    for v in px.data.vertices:
        for g in v.groups: w[v.index] += g.weight
    return float((w > 1e-3).mean())
tries = {}
for vs in (0.012, 0.013, 0.011, 0.015, 0.018):
    px = make_proxy(vs); f = frac(px); tries[vs] = (round(f, 4), len(px.data.vertices))
    if f > 0.98: break
sh.vertex_groups.clear()
for g in px.vertex_groups: sh.vertex_groups.new(name=g.name)
for o in bpy.context.selected_objects: o.select_set(False)
bpy.context.view_layer.objects.active = sh; sh.select_set(True)
dt = sh.modifiers.new('T', 'DATA_TRANSFER'); dt.object = px; dt.use_vert_data = True; dt.data_types_verts = {'VGROUP_WEIGHTS'}
dt.vert_mapping = 'POLYINTERP_NEAREST'; dt.layers_vgroup_select_src = 'ALL'; dt.layers_vgroup_select_dst = 'NAME'
bpy.ops.object.modifier_apply(modifier='T'); bpy.data.objects.remove(px, do_unlink=True)
names = [g.name for g in sh.vertex_groups]; idx = {n: i for i, n in enumerate(names)}
W = np.zeros((N, len(names)))
for v in me.vertices:
    for g in v.groups: W[v.index, g.group] = g.weight
rep = {'proxy_tries': {str(k): v for k, v in tries.items()}, 'unweighted_after_transfer': int((W.sum(1) < 1e-6).sum())}
c = lambda n: idx[n]
def move(mask, src, dst):
    for s_ in src:
        take = W[:, c(s_)] * mask; W[:, c(s_)] -= take; W[:, c(dst)] += take
# 1. no limb weight across the midline
for s, sg in (('Left', 1), ('Right', -1)):
    other = X * sg < -0.01
    for part, dst in (('Shoulder', 'Spine2'), ('Arm', 'Spine2'), ('ForeArm', 'Spine2'), ('Hand', 'Spine2'), ('UpLeg', 'Hips'), ('Leg', 'Hips'), ('Foot', 'Hips'), ('ToeBase', 'Hips')):
        move(other, [s + part], dst)
# 2. torso keeps no arm weight (under the armpit, inside the shoulder line)
for s, sg in (('Left', 1), ('Right', -1)):
    torso = (X * sg < J[s + 'Arm'][0] * sg - 0.035) & (Z < J[s + 'Arm'][2] - 0.04)
    move(torso, [s + 'Arm', s + 'ForeArm', s + 'Hand'], 'Spine2')
rigid = np.zeros(N, bool)
# 3. head + helmet + hair rigid (the hood behind the neck stays on Spine2 / Neck)
hd = J['Head']; head = (Z > hd[2] - 0.035) & ~((Y > hd[1] + 0.085) & (Z < hd[2] + 0.06)) & (np.abs(X) < 0.17)
W[head] = 0; W[head, c('Head')] = 1; rigid |= head
# 3b. head falloff: Head weight fades out over FALL metres around the rigid head (throat, collar, hood edge), so a head
# turn spreads over the neck instead of shearing the seam between the rigid head and the torso's heat weights
from mathutils.kdtree import KDTree
FALL = float(os.environ.get('HEAD_FALL', 0.07)); kd = KDTree(int(head.sum()))
for i, k in enumerate(np.nonzero(head)[0]): kd.insert((X[k], Y[k], Z[k]), i)
kd.balance(); near = np.nonzero(~head & (Z > hd[2] - 0.035 - FALL - 0.01))[0]
d = np.array([kd.find((X[k], Y[k], Z[k]))[2] for k in near]); a_ = np.clip(1 - d / max(FALL, 1e-6), 0, 1) if FALL > 0 else np.zeros(len(near)); a_ = a_ * a_ * (3 - 2 * a_)
m = a_ > 0; near, a_ = near[m], a_[m]
W[near] *= (1 - a_)[:, None]; W[near, c('Head')] += a_; rigid[near] = True
print('head falloff verts', int(len(near)))
# 4. gloves rigid on Hand: past the wrist along the forearm axis
for s in ('Left', 'Right'):
    w = np.array(J[s + 'Hand']); e = np.array(J[s + 'ForeArm']); d = (w - e) / np.linalg.norm(w - e)
    t = (co - w) @ d; rad = np.linalg.norm((co - w) - t[:, None] * d, axis=1)
    hand = (t > -0.01) & (rad < 0.12); W[hand] = 0; W[hand, c(s + 'Hand')] = 1; rigid |= hand
# 5. shoes: Foot / ToeBase only, split at the ball
for s, sg in (('Left', 1), ('Right', -1)):
    shoe = (Z < J[s + 'Foot'][2] + 0.015) & (X * sg > 0)
    yb = J[s + 'ToeBase'][1]; tt = np.clip((Y - (yb - 0.02)) / 0.04, 0, 1)   # 0 in front of the ball -> toe
    W[shoe] = 0; W[shoe, c(s + 'Foot')] = tt[shoe]; W[shoe, c(s + 'ToeBase')] = 1 - tt[shoe]; rigid |= shoe
# smoothing on the mesh graph, rigid parts kept
E = np.array([e.vertices[:] for e in me.edges])
for _ in range(4):
    acc = np.zeros_like(W); deg = np.zeros(N)
    np.add.at(acc, E[:, 0], W[E[:, 1]]); np.add.at(acc, E[:, 1], W[E[:, 0]]); np.add.at(deg, E[:, 0], 1); np.add.at(deg, E[:, 1], 1)
    avg = acc / np.maximum(deg, 1)[:, None]
    W = np.where(rigid[:, None] | (deg[:, None] == 0), W, 0.5 * W + 0.5 * avg)
# 6. knee band (KNEE_BAND=half width, m; 0 = off): heat weights spread the thigh / shin split over ~10 cm, so the fold
# reads soft and high. Within 15 cm of the knee, the split is set by the signed distance to the plane through the knee
# normal to the mean leg axis: all shin below -KB, all thigh above +KB, a smoothstep between; other bones untouched.
KB = float(os.environ.get('KNEE_BAND', 0))
for s in (('Left', 'Right') if KB > 0 else ()):
    k = np.array(J[s + 'Leg']); hp = np.array(J[s + 'UpLeg']); an = np.array(J[s + 'Foot'])
    a1 = (hp - k) / np.linalg.norm(hp - k); a2 = (k - an) / np.linalg.norm(k - an); nrm = (a1 + a2) / np.linalg.norm(a1 + a2)
    sg = 1 if s == 'Left' else -1; up, lg = c(s + 'UpLeg'), c(s + 'Leg'); pair = W[:, up] + W[:, lg]
    sel = (X * sg > 0) & ~rigid & (pair > 0.5) & (np.abs(Z - k[2]) < 0.15)
    sd = (co[sel] - k) @ nrm; t = np.clip((sd + KB) / (2 * KB), 0, 1); t = t * t * (3 - 2 * t)
    W[sel, up] = pair[sel] * t; W[sel, lg] = pair[sel] * (1 - t)
    rep.setdefault('knee_band', {})[s] = int(sel.sum())
if 'Root' in idx: W[:, c('Root')] = 0
zero = W.sum(1) < 1e-6
if zero.any():
    from mathutils.kdtree import KDTree
    nz = np.nonzero(~zero)[0]; kd = KDTree(len(nz))
    for i in nz: kd.insert(co[i], int(i))
    kd.balance()
    for i in np.nonzero(zero)[0]: W[i] = W[kd.find(co[i])[1]]
rep['filled'] = int(zero.sum())
order = np.argsort(-W, 1); keep = np.zeros_like(W, bool); np.put_along_axis(keep, order[:, :4], True, 1)
W = np.where(keep, W, 0); W[W < 0.01] = 0; W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
for gi, g in enumerate(sh.vertex_groups):
    g.remove(list(range(N)))
    for i in np.nonzero(W[:, gi])[0]: g.add([int(i)], float(W[i, gi]), 'REPLACE')
for m in list(sh.modifiers): sh.modifiers.remove(m)
am = sh.modifiers.new('Armature', 'ARMATURE'); am.object = rig; sh.parent = rig
wrig.hide_set(True); wrig.hide_render = True
rep['per_bone'] = {n: int((W[:, i] > 0.05).sum()) for i, n in enumerate(names)}
G = lambda p: [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]   # Blender -> glTF (x left, y up, z front)
json.dump({'joints': {n: G(v) for n, v in J.items()}, 'bones': [{'name': n, 'head': h, 'parent': p} for n, h, p, t in B]}, open(os.path.join(out, 'rig.json'), 'w'), indent=0)
json.dump(rep, open(os.path.join(out, 'weights_report.json'), 'w'), indent=0)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, 'rig.blend'))
print('RIG', json.dumps({k: rep[k] for k in ('proxy_tries', 'unweighted_after_transfer', 'filled')}))
