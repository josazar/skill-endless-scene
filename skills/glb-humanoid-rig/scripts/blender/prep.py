# Headless: raw humanoid GLB -> welded, normals fixed, scaled to HEIGHT m, feet on z=0, centred, facing -y (Blender
# front view). Saves prep.blend, prep.json and 4 orthographic renders (front, right, back, left) with a 10 cm grid (thicker every 50 cm).
# blender -b -P prep.py -- in.glb outdir HEIGHT [TURN_DEG]
import bpy, sys, os, bmesh, json, math
from mathutils import Vector, Matrix
argv = sys.argv[sys.argv.index('--') + 1:]
src, out, HEIGHT = argv[0], argv[1], float(argv[2]); TURN = float(argv[3]) if len(argv) > 3 else 0.0
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]; ob.name = 'Body'
bpy.context.view_layer.objects.active = ob; ob.select_set(True); ob.parent = None
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
me = ob.data
if TURN: me.transform(Matrix.Rotation(math.radians(TURN), 4, 'Z'))
bm = bmesh.new(); bm.from_mesh(me)
v0 = len(bm.verts)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
before = [f.normal.copy() for f in bm.faces]
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
flipped = sum(1 for f, n in zip(bm.faces, before) if f.normal.dot(n) < 0)
bm.to_mesh(me); bm.free()
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
seen = set(); isl = []
for v in bm.verts:
    if v.index in seen: continue
    st = [v]; seen.add(v.index); n = 0
    while st:
        a = st.pop(); n += 1
        for e in a.link_edges:
            b = e.other_vert(a)
            if b.index not in seen: seen.add(b.index); st.append(b)
    isl.append(n)
bm.free(); isl.sort(reverse=True)
xs = [v.co.x for v in me.vertices]; ys = [v.co.y for v in me.vertices]; zs = [v.co.z for v in me.vertices]
sc = HEIGHT / (max(zs) - min(zs)); cx = (max(xs) + min(xs)) / 2; cy = (max(ys) + min(ys)) / 2; z0 = min(zs)
for v in me.vertices: v.co = Vector(((v.co.x - cx) * sc, (v.co.y - cy) * sc, (v.co.z - z0) * sc))
me.update()
V = [v.co for v in me.vertices]
info = {'verts_in': v0, 'verts': len(me.vertices), 'faces': len(me.polygons), 'flipped': flipped, 'islands': isl[:8], 'n_islands': len(isl), 'scale': sc,
        'bbox': [[round(min(p[k] for p in V), 3) for k in range(3)], [round(max(p[k] for p in V), 3) for k in range(3)]]}
# horizontal slices: width in x and depth in y every 5 cm (to read joints)
sl = {}
for k in range(int(HEIGHT / 0.05) + 1):
    h = k * 0.05; P = [p for p in V if abs(p.z - h) < 0.01]
    if P: sl[round(h, 2)] = [round(min(p.x for p in P), 3), round(max(p.x for p in P), 3), round(min(p.y for p in P), 3), round(max(p.y for p in P), 3), len(P)]
info['slices'] = sl
json.dump(info, open(os.path.join(out, 'prep.json'), 'w'), indent=0)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, 'prep.blend'))
# renders: emission of the base colour texture, ortho cameras, a 10 cm grid behind
sc_ = bpy.context.scene; sc_.render.engine = 'BLENDER_WORKBENCH'
sc_.display.shading.light = 'FLAT'; sc_.display.shading.color_type = 'TEXTURE'
sc_.render.resolution_x = 900; sc_.render.resolution_y = 1100; sc_.render.film_transparent = False
sc_.world = bpy.data.worlds.new('W') if not sc_.world else sc_.world
# grid as thin boxes
gm = bpy.data.materials.new('grid')
def line(p, d, L, name, thick):
    bpy.ops.mesh.primitive_cube_add(size=1, location=p); o = bpy.context.object; o.name = name
    o.scale = Vector(d) * L + Vector((thick, thick, thick)); return o
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); sc_.collection.objects.link(cam); sc_.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = HEIGHT * 1.25 * 1100 / 1100 * 1.0
H = HEIGHT
views = {'front': (Vector((0, -4, H / 2)), (math.pi / 2, 0, 0)), 'right': (Vector((4, 0, H / 2)), (math.pi / 2, 0, math.pi / 2)),
         'back': (Vector((0, 4, H / 2)), (math.pi / 2, 0, math.pi)), 'left': (Vector((-4, 0, H / 2)), (math.pi / 2, 0, -math.pi / 2))}
# grid planes: horizontal lines every 10 cm (thicker every 50), placed far behind per view by using a big backdrop per view
for name, (loc, rot) in views.items():
    cam.location = loc; cam.rotation_euler = rot
    d = (Vector((0, 0, H / 2)) - loc).normalized()
    grid = []
    for k in range(int(H * 1.3 / 0.1) + 1):
        z = k * 0.1 - 0.1
        o = line(Vector((0, 0, z)) + d * 1.5, (abs(d.y), abs(d.x), 0), 2.0, 'g', 0.002 if k % 5 else 0.005); grid.append(o)
    for k in range(-8, 9):
        off = k * 0.1; side = Vector((d.y, -d.x, 0)) * off
        o = line(Vector((0, 0, H / 2)) + side + d * 1.5, (0, 0, 1), H * 1.4, 'g', 0.002 if k % 5 else 0.005); grid.append(o)
    sc_.render.filepath = os.path.join(out, f'view_{name}.png'); bpy.ops.render.render(write_still=True)
    for o in grid: bpy.data.objects.remove(o, do_unlink=True)
print('PREP', json.dumps({k: info[k] for k in ('verts_in', 'verts', 'faces', 'flipped', 'n_islands', 'islands', 'scale', 'bbox')}))
