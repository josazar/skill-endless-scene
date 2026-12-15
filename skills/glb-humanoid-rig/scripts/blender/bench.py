# Headless pose bench: blender -b -P bench.py -- rig.blend poses.json outdir
# Each pose: {bone: [rx, ry, rz] degrees}, a rotation in the bone's rest frame (world-aligned: x = left, y = back,
# z = up; identity-rest rig). Writes per pose: the longest edge stretch (max and p99.9) with the bone that owns the worst
# vertex, the lowest point, and front + side renders (textured), then one sheet.
import bpy, sys, os, json, math
import numpy as np
from mathutils import Euler, Matrix
# An export bone points +Z with roll 0: its local axes in the world are X = x, Y = z, Z = -y. A rotation written in
# world axes is turned into the bone's frame by conjugation (else 'about y' twists the bone instead of swinging it).
MB = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))  # columns: bone X, Y, Z in world
argv = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=argv[0]); poses = json.load(open(argv[1])); out = argv[2]
rig = bpy.data.objects['Rig']; sh = bpy.data.objects['Body']; me = sh.data
N = len(me.vertices); E = np.array([e.vertices[:] for e in me.edges])
rest = np.empty(N * 3); me.vertices.foreach_get('co', rest); rest = rest.reshape(-1, 3)
L0 = np.linalg.norm(rest[E[:, 0]] - rest[E[:, 1]], axis=1)
names = [g.name for g in sh.vertex_groups]
Wm = np.zeros((N, len(names)))
for v in me.vertices:
    for g in v.groups: Wm[v.index, g.group] = g.weight
top = np.array(names)[Wm.argmax(1)]
sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'TEXTURE'
sc.render.resolution_x = 600; sc.render.resolution_y = 760
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.2
res = {}
for pname, pose in poses.items():
    for pb in rig.pose.bones: pb.rotation_mode = 'XYZ'; pb.rotation_euler = (0, 0, 0); pb.location = (0, 0, 0)
    for b, r in pose.items():
        if b == '_drop': continue
        Rw = Euler([math.radians(a) for a in r], 'XYZ').to_matrix(); rig.pose.bones[b].rotation_euler = (MB.transposed() @ Rw @ MB).to_euler('XYZ')
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get(); ev = sh.evaluated_get(dg); m2 = ev.to_mesh()
    P = np.empty(N * 3); m2.vertices.foreach_get('co', P); P = P.reshape(-1, 3); ev.to_mesh_clear()
    P = (np.array(sh.matrix_world)[:3, :3] @ P.T).T + np.array(sh.matrix_world)[:3, 3]
    L = np.linalg.norm(P[E[:, 0]] - P[E[:, 1]], axis=1); s = L / np.maximum(L0, 1e-6)
    s[L0 < 0.002] = 1
    w = int(np.argmax(s)); low = float(P[:, 2].min())
    rig.location = (0, 0, -low)
    if os.environ.get('HEAT'):   # colour each vertex by the worst stretch of its edges: white 1x, yellow 1.5x, red 2x+
        vs = np.ones(N); np.maximum.at(vs, E[:, 0], s); np.maximum.at(vs, E[:, 1], s)
        t = np.clip((vs - 1) / 1.0, 0, 1)
        col = np.stack([np.ones(N), 1 - np.clip(t * 2 - 1, 0, 1) * 1.0, 1 - np.clip(t * 2, 0, 1), np.ones(N)], 1)
        a = me.color_attributes.get('heat') or me.color_attributes.new('heat', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', col.ravel()); me.color_attributes.active_color = a
        sc.display.shading.color_type = 'VERTEX'   # put the lowest point on the ground for the picture
    res[pname] = {'stretch_max': round(float(s.max()), 2), 'stretch_p999': round(float(np.percentile(s, 99.9)), 2),
                  'worst_bones': list(dict.fromkeys(top[E[np.argsort(-s)[:10], 0]].tolist())), 'lowest': round(low, 3)}
    for vn, loc, rot in (('front', (0, -5, 1.0), (math.pi / 2, 0, 0)), ('side', (5, 0, 1.0), (math.pi / 2, 0, math.pi / 2))):
        cam.location = loc; cam.rotation_euler = rot
        sc.render.filepath = os.path.join(out, f'bench_{pname}_{vn}.png'); bpy.ops.render.render(write_still=True)
    rig.location = (0, 0, 0)
json.dump(res, open(os.path.join(out, 'bench.json'), 'w'), indent=1)
print('BENCH', json.dumps(res))
