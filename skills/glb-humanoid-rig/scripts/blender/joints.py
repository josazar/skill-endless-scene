# Headless: estimate humanoid joints on a prepped A-pose mesh (Blender axes: x = character's left, -y = front, z up,
# metres) from dense surface samples, write joints.json and draw them on front and side renders (x-ray dots).
# blender -b -P joints.py -- prep.blend outdir [overrides.json]
import bpy, sys, os, json, math, bmesh
import numpy as np
from mathutils import Vector
argv = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=argv[0]); out = argv[1]
OV = json.load(open(argv[2])) if len(argv) > 2 else {}
ob = bpy.data.objects['Body']; me = ob.data
bm = bmesh.new(); bm.from_mesh(me); tris = bm.calc_loop_triangles()
T = np.array([[l.vert.co[:] for l in t] for t in tris]); bm.free()
A = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) / 2
rng = np.random.default_rng(1); n = 300000
k = rng.choice(len(T), n, p=A / A.sum()); r1 = np.sqrt(rng.random(n)); r2 = rng.random(n)
P = T[k, 0] * (1 - r1)[:, None] + T[k, 1] * (r1 * (1 - r2))[:, None] + T[k, 2] * (r1 * r2)[:, None]
X, Y, Z = P.T; H = Z.max()
J = {}
# crotch: lowest height above the shins where the centre line is filled
crotch = None
for h in np.arange(0.35, 1.1, 0.005):
    s = (np.abs(Z - h) < 0.004) & (np.abs(X) < 0.02) & (np.abs(Y) < 0.2)
    if s.sum() > 15: crotch = h; break
def cen(m): return P[m].mean(0) if m.sum() > 5 else None
def leg(sg, h): return cen((np.abs(Z - h) < 0.01) & (X * sg > 0.02) & (np.abs(X) < 0.3))
hipz = max(crotch + 0.06, 0.389 * H); anz = 0.085   # baggy trousers drop the crotch: the hip joint is never under 0.389 H
for s, sg in (('Left', 1), ('Right', -1)):
    c = leg(sg, crotch - 0.06); J[s + 'UpLeg'] = [c[0] * 0.765, c[1], hipz]   # a baggy leg's centre is wider than the joint
    a = leg(sg, 0.16); J[s + 'Foot'] = [a[0], a[1] + 0.01, anz]
    kz = anz + 0.5 * (hipz - anz); kc = leg(sg, kz); J[s + 'Leg'] = [kc[0], kc[1] - 0.01, kz]
    f = (Z < 0.06) & (X * sg > 0.02); toe = P[f][np.argmin(Y[f])]
    J[s + 'ToeEnd'] = [J[s + 'Foot'][0], float(toe[1]), 0.02]
    J[s + 'ToeBase'] = [J[s + 'Foot'][0], J[s + 'Foot'][1] + 0.68 * (toe[1] - J[s + 'Foot'][1]), 0.035]
# torso
def torso(h):
    m = (np.abs(Z - h) < 0.01) & (np.abs(X) < 0.12)
    return float(np.percentile(Y[m], 3)), float(np.percentile(Y[m], 97))
def spy(h, f=0.6):
    a, b = torso(h); return a + f * (b - a)
J['Hips'] = [0, spy(hipz), hipz]
neckz = 0.835 * H; headz = 0.885 * H
J['Head'] = [0, spy(headz, 0.5), headz]; J['HeadTop'] = [0, J['Head'][1], H]
J['Neck'] = [0, J['Head'][1] + 0.015, neckz]          # the hood behind the neck biases the torso depth: follow the head
for nme, f in (('Spine', 0.2), ('Spine1', 0.45), ('Spine2', 0.7)):
    z = hipz + f * (neckz - hipz); yy = spy(z, 0.55) * (1 - f) + J['Neck'][1] * f; J[nme] = [0, yy, z]
shz = 0.785 * H   # oversized jackets drop the shoulder seam: the joint sits under it, not at the slice's edge
for s, sg in (('Left', 1), ('Right', -1)):
    m = (np.abs(Z - shz) < 0.01) & (X * sg > 0)
    half = float(np.percentile(np.abs(X[m]), 97))
    J[s + 'Shoulder'] = [sg * 0.035, J['Neck'][1], shz + 0.02]
    J[s + 'Arm'] = [sg * 0.095 * H, J['Neck'][1], shz]
    half = 0.095 * H + 0.04
    am = (X * sg > half + 0.02) & (Z > 0.55) & (Z < shz)
    Q = P[am]; tip = Q[np.argmax(np.abs(Q[:, 0]) - 0.6 * Q[:, 2])]   # outermost-lowest: finger tips in A-pose
    sh = np.array(J[s + 'Arm']); d = tip - sh; L = np.linalg.norm(d); d /= L
    wr = tip - d * 0.105 * H; el = sh + 0.46 * (wr - sh)
    J[s + 'ForeArm'] = [float(v) for v in el]; J[s + 'Hand'] = [float(v) for v in wr]; J[s + 'HandEnd'] = [float(v) for v in tip]
for k_, v in OV.items(): J[k_] = v
J = {k_: [round(float(c), 4) for c in v] for k_, v in J.items()}
json.dump({'joints': J, 'crotch': round(float(crotch), 3), 'height': round(float(H), 3)}, open(os.path.join(out, 'joints.json'), 'w'), indent=0)
# markers: red spheres, x-ray via workbench xray
mat = bpy.data.materials.new('mk'); mat.diffuse_color = (1, 0, 0, 1)
for k_, v in J.items():
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.012, location=v, segments=8, ring_count=6); o = bpy.context.object; o.data.materials.append(mat); o.show_in_front = True
sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'FLAT'; sc.display.shading.color_type = 'MATERIAL'
sc.display.shading.show_xray = True; sc.display.shading.xray_alpha = 0.35
ob.data.materials.clear(); bm_ = bpy.data.materials.new('b'); bm_.diffuse_color = (0.75, 0.75, 0.8, 1); ob.data.materials.append(bm_)
sc.render.resolution_x = 900; sc.render.resolution_y = 1100
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = H * 1.15
for name, loc, rot in (('front', (0, -4, H / 2), (math.pi / 2, 0, 0)), ('side', (4, 0, H / 2), (math.pi / 2, 0, math.pi / 2))):
    cam.location = loc; cam.rotation_euler = rot
    sc.render.filepath = os.path.join(out, f'joints_{name}.png'); bpy.ops.render.render(write_still=True)
print('JOINTS', json.dumps({'crotch': round(float(crotch), 3), 'H': round(float(H), 3), 'n': len(J)}))
