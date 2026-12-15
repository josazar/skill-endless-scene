# Headless: darken the texture where the shoes meet the ground (a contact darkening baked into the colour), by the rest
# pose height of each texel, then save the blend for export.py. Shoes of generated characters come out evenly lit down
# to the sole, so a planted foot reads as floating, most of all on a prop the scene's shadows do not reach.
# blender -b -P sole_bake.py -- rig.blend out.blend [H1_M] [K_MIN] [PREVIEW_PREFIX]
#   H1_M    height (m) above the lowest vertex where the darkening ends (default 0.05)
#   K_MIN   colour factor at the very bottom (default 0.45: about a third of the light, the colour kept)
#   PREVIEW_PREFIX  writes <prefix>_before.png and <prefix>_after.png: the shoes, flat textured, low three-quarter view
# Every triangle with a vertex under H1 is rasterised in UV space with its interpolated height; the factor is a
# smoothstep from K_MIN at the ground to 1 at H1; 3 px of bleed past the islands so filtering and mip levels do not
# pull the old light rim back in. In the rest pose only the shoes are that low; a long coat or a hand that reaches the
# ground would be darkened too: check the preview.
import bpy, sys, math, numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
src, out = a[0], a[1]; H1 = float(a[2]) if len(a) > 2 else 0.05; KMIN = float(a[3]) if len(a) > 3 else 0.45
prev = a[4] if len(a) > 4 else None
bpy.ops.wm.open_mainfile(filepath=src)
sh = bpy.data.objects.get('Body') or max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
me = sh.data; mw = sh.matrix_world
V = np.array([tuple(mw @ v.co) for v in me.vertices]); z0 = V[:, 2].min(); low = V[V[:, 2] - z0 < H1]
nodes = [n for m in me.materials if m and m.node_tree for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image]
if not nodes: sys.exit('sole_bake: no image texture on ' + sh.name)
img = nodes[0].image; W, H = img.size; P = np.array(img.pixels[:], dtype=np.float32).reshape(H, W, 4)

def preview(path):
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; s = sc.display.shading; s.light = 'FLAT'; s.color_type = 'TEXTURE'
    sc.render.resolution_x, sc.render.resolution_y = 900, 500; sc.render.filepath = path
    cam = sc.camera
    if not cam or cam.name != 'SolePreview':
        cam = bpy.data.objects.new('SolePreview', bpy.data.cameras.new('SolePreview')); sc.collection.objects.link(cam); sc.camera = cam
    c = (low.min(0) + low.max(0)) / 2; span = float(np.ptp(low[:, :2], axis=0).max()) + 0.1
    d = 1.6 * span; cam.location = (c[0] + 0.6 * d, c[1] - 0.8 * d, 0.25 * d); cam.data.lens = 50
    v = np.array(c) + [0, 0, 0.04] - np.array(cam.location); cam.rotation_euler = (math.atan2(math.hypot(v[0], v[1]), -v[2]), 0, math.atan2(v[1], v[0]) - math.pi / 2)
    bpy.ops.render.render(write_still=True)

if prev: preview(prev + '_before.png')
uvl = me.uv_layers.active.data; me.calc_loop_triangles()
K = np.ones((H, W), np.float32); cov = np.zeros((H, W), bool); ntri = 0
for t in me.loop_triangles:
    h = V[list(t.vertices), 2] - z0
    if h.min() > H1: continue
    uv = np.array([uvl[l].uv[:] for l in t.loops]) * [W, H]
    (ax, ay), (bx, by), (cx, cy) = uv; d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if abs(d) < 1e-9: continue
    x0, y0 = np.floor(uv.min(0)).astype(int) - 1; x1, y1 = np.ceil(uv.max(0)).astype(int) + 1
    xs, ys = np.meshgrid(np.arange(max(x0, 0), min(x1, W)), np.arange(max(y0, 0), min(y1, H)))
    px, py = xs + 0.5, ys + 0.5
    l0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d; l1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d; l2 = 1 - l0 - l1
    m = (l0 >= -0.02) & (l1 >= -0.02) & (l2 >= -0.02)
    if not m.any(): continue
    ntri += 1
    s = np.clip((l0 * h[0] + l1 * h[1] + l2 * h[2]) / H1, 0, 1); k = KMIN + (1 - KMIN) * s * s * (3 - 2 * s)
    yy, xx = ys[m], xs[m]; K[yy, xx] = np.minimum(K[yy, xx], k[m]); cov[yy, xx] = True
for _ in range(3):
    Kp = np.pad(K, 1, constant_values=1)
    K = np.where(cov, K, np.minimum(K, np.min([Kp[1 + dy:H + 1 + dy, 1 + dx:W + 1 + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1)], 0)))
P[..., :3] *= K[..., None]
img.pixels[:] = P.ravel(); img.update(); img.pack()
print('SOLE %s: %d triangles under %.3f m, %.2f %% of the %dx%d texture darkened, factor %.2f at the ground'
      % (sh.name, ntri, H1, 100 * (K < 0.999).mean(), W, H, K.min()))
if prev: preview(prev + '_after.png')
bpy.ops.wm.save_as_mainfile(filepath=out)
