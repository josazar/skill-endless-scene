# Headless IK pose bench (feet planted on a board or on the ground): blender -b -P ik_bench.py -- rig.blend poses.json outdir
# Env: DECK=0.2 (deck top, m), ONLY=a,b (poses to run), SAVE=name (also save that pose as outdir/pose_<name>.blend, for render.py).
# A board (deck along y, nose at -y, deck top at DECK) and per pose: the board's place (z, pitch about x, roll about
# y), the hips (position, rotation), the feet (on the deck in board coordinates, or on the ground in world
# coordinates, with a yaw), FK for spine / neck / arms in world-axis degrees in the parent's frame. Legs are solved by
# two-bone IK (knee towards the foot's forward direction). Reports stretch, foot error and the lowest point.
import bpy, sys, os, json, math
import numpy as np
from mathutils import Euler, Matrix, Vector
argv = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=argv[0]); poses = json.load(open(argv[1])); out = argv[2]
rig = bpy.data.objects['Rig']; sh = bpy.data.objects['Body']; me = sh.data
MB = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
REST = {b.name: b.head_local.copy() for b in rig.data.bones}
PAR = {b.name: (b.parent.name if b.parent else None) for b in rig.data.bones}
DECK = float(os.environ.get("DECK", 0.105))   # deck top above the ground (m): match the prop in the scene
# board stand-in (deck, kicks, trucks, wheels): only to see the feet on it; the real prop lives in the scene
def box(name, size, loc, mat):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.name = name; o.scale = size; o.data.materials.append(mat); return o
md = bpy.data.materials.new('deck'); md.diffuse_color = (0.15, 0.12, 0.1, 1)
mw = bpy.data.materials.new('wheel'); mw.diffuse_color = (1.0, 0.35, 0.05, 1)
board = bpy.data.objects.new('Board', None); bpy.context.scene.collection.objects.link(board)
parts = [box('deck', (0.21, 0.62, 0.014), (0, 0, DECK - 0.007), md), box('nose', (0.21, 0.12, 0.014), (0, -0.36, DECK + 0.02), md), box('tail', (0.21, 0.12, 0.014), (0, 0.36, DECK + 0.02), md)]
parts[1].rotation_euler = (math.radians(-18), 0, 0); parts[2].rotation_euler = (math.radians(18), 0, 0)
for yy in (-0.24, 0.24):
    for xx in (-0.08, 0.08):
        bpy.ops.mesh.primitive_cylinder_add(radius=0.028, depth=0.035, location=(xx, yy, 0.028), rotation=(0, math.pi / 2, 0)); w = bpy.context.object; w.data.materials.append(mw); parts.append(w)
    parts.append(box('truck', (0.17, 0.03, 0.04), (0, yy, 0.06), md))
for p in parts: p.parent = board
def Rw(e): return Euler([math.radians(a) for a in e], 'XYZ').to_matrix()
def solve(p):
    W = {}   # world rotation (3x3) per bone; identity rest, so world = product of locals
    bz, pitch, roll = p.get('board', [0, 0, 0]); bm = Matrix.Translation((0, 0, bz)) @ (Rw([pitch, roll, 0]).to_4x4())
    board.matrix_world = bm
    hp = Vector(p['hips']); W['Root'] = Matrix.Identity(3); W['Hips'] = Rw(p.get('hipsRot', [0, 0, 0]))
    fk = p.get('fk', {})
    order = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [s + b for s in ('Left', 'Right') for b in ('Shoulder', 'Arm', 'ForeArm', 'Hand')]
    for b in order: W[b] = W[PAR[b]] @ Rw(fk.get(b, [0, 0, 0]))
    # world head positions by FK from the hips
    pos = {'Hips': hp}
    for b in order: pos[b] = pos[PAR[b]] + W[PAR[b]] @ (REST[b] - REST[PAR[b]])
    ferr = {}
    for s in ('Left', 'Right'):
        f = p['feet'][s]; on = f.get('on', 'deck')
        if on == 'deck': a = bm @ Vector((f['x'], f['y'], DECK + (REST[s + 'Foot'].z)))
        else: a = Vector((f['x'], f['y'], f.get('z', 0) + REST[s + 'Foot'].z))
        yaw = Rw([0, 0, f.get('yaw', 0)]); fR = (bm.to_3x3() if on == 'deck' else Matrix.Identity(3)) @ yaw @ Rw([f.get('tilt', 0), 0, 0])
        hip = hp + W['Hips'] @ (REST[s + 'UpLeg'] - REST['Hips'])
        l1 = (REST[s + 'Leg'] - REST[s + 'UpLeg']).length; l2 = (REST[s + 'Foot'] - REST[s + 'Leg']).length
        d = a - hip; L = min(d.length, l1 + l2 - 1e-4); dn = d.normalized()
        pole = (fR @ Vector((0, -1, 0))); pole = (pole - dn * pole.dot(dn)).normalized()
        ca = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); sa = math.sqrt(max(0, 1 - ca * ca))
        knee = hip + dn * (l1 * ca) + pole * (l1 * sa); ank = hip + dn * L
        ferr[s] = round((ank - a).length * 100, 1)
        def aim(r0, p0, r1, p1):
            r0 = r0.normalized(); p0 = (p0 - r0 * p0.dot(r0)).normalized(); r1 = r1.normalized(); p1 = (p1 - r1 * p1.dot(r1)).normalized()
            A = Matrix((r0, p0, r0.cross(p0))).transposed(); B = Matrix((r1, p1, r1.cross(p1))).transposed(); return B @ A.transposed()
        fwd0 = Vector((0, -1, 0))
        W[s + 'UpLeg'] = aim(REST[s + 'Leg'] - REST[s + 'UpLeg'], fwd0, knee - hip, pole)
        W[s + 'Leg'] = aim(REST[s + 'Foot'] - REST[s + 'Leg'], fwd0, ank - knee, pole)
        W[s + 'Foot'] = fR; W[s + 'ToeBase'] = fR
    return W, hp, ferr
N = len(me.vertices); E = np.array([e.vertices[:] for e in me.edges])
rest = np.empty(N * 3); me.vertices.foreach_get('co', rest); rest = rest.reshape(-1, 3)
L0 = np.linalg.norm(rest[E[:, 0]] - rest[E[:, 1]], axis=1)
sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'TEXTURE'
sc.display.shading.show_shadows = False; sc.render.resolution_x = 560; sc.render.resolution_y = 700
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.2
bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, -0.001)); gmat = bpy.data.materials.new('g'); gmat.diffuse_color = (0.3, 0.32, 0.34, 1); bpy.context.object.data.materials.append(gmat)
res = {}; SPL = {}
def spl_euler(M):
    # Spline's Euler XYZ is R = Rx Ry Rz (degrees); Blender's 'XYZ' is the other order. M is the bone's local rotation
    # in the glTF frame (identity-rest bones), so these angles go straight to the bone's rotation in the scene.
    b = math.asin(max(-1, min(1, M[0][2]))); a = math.atan2(-M[1][2], M[2][2]); c = math.atan2(-M[0][1], M[0][0])
    R = Euler((a, 0, 0)).to_matrix() @ Euler((0, b, 0)).to_matrix() @ Euler((0, 0, c)).to_matrix()
    assert max(abs(R[i][j] - M[i][j]) for i in range(3) for j in range(3)) < 1e-5, 'Euler round trip'
    return [round(math.degrees(v), 3) for v in (a, b, c)]
ONLY = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None
for name, p in poses.items():
    if ONLY and name not in ONLY: continue
    W, hp, ferr = solve(p)
    for pb in rig.pose.bones: pb.rotation_mode = 'XYZ'; pb.location = (0, 0, 0); pb.rotation_euler = (0, 0, 0)
    for b, Rb in W.items():
        loc = (W[PAR[b]].transposed() @ Rb) if PAR[b] else Rb
        Mg = MB.transposed() @ loc @ MB; rig.pose.bones[b].rotation_euler = Mg.to_euler('XYZ')
        SPL.setdefault(name, {'bones': {}})['bones'][b] = spl_euler(Mg)
    # hips translation: pose location is in the bone's rest frame (bone axes): world delta -> bone frame
    dlt = hp - REST['Hips']; rig.pose.bones['Hips'].location = MB.transposed() @ dlt
    SPL[name]['hips_offset_m'] = [round(v, 4) for v in (dlt.x, dlt.z, -dlt.y)]   # glTF frame: x, z, -y
    bpy.context.view_layer.update()
    if os.environ.get('SAVE') == name: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, f'pose_{name}.blend'), copy=True)
    dg = bpy.context.evaluated_depsgraph_get(); ev = sh.evaluated_get(dg); m2 = ev.to_mesh()
    P = np.empty(N * 3); m2.vertices.foreach_get('co', P); P = P.reshape(-1, 3); ev.to_mesh_clear()
    Ls = np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1); s = Ls / np.maximum(L0, 1e-6); s[L0 < 0.002] = 1
    VG = [g.name for g in sh.vertex_groups]
    top = np.argsort(-s)[:60]; cnt = {}
    for e in top:
        for v in E[e]:
            gs = me.vertices[int(v)].groups
            if len(gs): g = max(gs, key=lambda g: g.weight); cnt[VG[g.group]] = cnt.get(VG[g.group], 0) + 1
    res[name] = {'worst_bones': sorted(cnt.items(), key=lambda kv: -kv[1])[:4], 'stretch_max': round(float(s.max()), 2), 'stretch_p999': round(float(np.percentile(s, 99.9)), 2), 'foot_err_cm': ferr, 'lowest': round(float(P[:, 2].min()), 3)}
    for vn, loc, rot in (('side', (5, 0, 0.95), (math.pi / 2, 0, math.pi / 2)), ('back', (0, 5, 0.95), (math.pi / 2, 0, math.pi)), ('tq', (3.6, 3.6, 1.6), (math.radians(70), 0, math.radians(135)))):
        cam.location = loc; cam.rotation_euler = rot
        if vn == 'tq': cam.rotation_euler = (Vector((0, 0, 0.75)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(out, f'ik_{name}_{vn}.png'); bpy.ops.render.render(write_still=True)
json.dump(res, open(os.path.join(out, 'ik_bench.json'), 'w'), indent=1)
json.dump(SPL, open(os.path.join(out, 'spline_poses.json'), 'w'), indent=0)
print('IKBENCH', json.dumps(res))
