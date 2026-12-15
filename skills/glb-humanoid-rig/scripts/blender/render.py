# Headless: a clean textured render of the rest pose for an image-to-video model. blender -b -P render.py -- rig.blend out.png VIEW
import bpy, sys, math
argv = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.open_mainfile(filepath=argv[0]); out = argv[1]; view = argv[2]
sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
sc.render.resolution_x = 1280; sc.render.resolution_y = 720
w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.57, 0.6, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN')); sc.collection.objects.link(sun); sun.data.energy = 3; sun.rotation_euler = (math.radians(50), 0, math.radians(-30))
bpy.ops.mesh.primitive_plane_add(size=30); fl = bpy.context.object; m = bpy.data.materials.new('floor'); m.diffuse_color = (0.5, 0.52, 0.55, 1); fl.data.materials.append(m)
if m.use_nodes: m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.45, 0.47, 0.5, 1)
for mt in bpy.data.materials:
    if mt.name in ('deck', 'wheel'):
        mt.use_nodes = True; mt.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = mt.diffuse_color
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 50
pos = {'side': ((5.2, 0, 0.95), (math.radians(90), 0, math.radians(90))), 'threequarter': ((3.4, -3.8, 1.1), (math.radians(87), 0, math.radians(42))),
       'front': ((0, -5.2, 0.95), (math.radians(90), 0, 0)), 'toeside': ((-4.9, -0.4, 0.9), None), 'toeside_tq': ((-3.6, -3.3, 1.0), None),
       'back': ((0, 6.6, 1.5), None)}[view]
cam.location = pos[0]
tgt = bpy.data.objects.new('T', None); sc.collection.objects.link(tgt); tgt.location = (0, 0, 0.88 if view.startswith('toeside') else 0.8 if view == 'back' else 0.9)
cn = cam.constraints.new('TRACK_TO'); cn.target = tgt; cn.track_axis = 'TRACK_NEGATIVE_Z'; cn.up_axis = 'UP_Y'
sc.render.filepath = out; bpy.ops.render.render(write_still=True); print('RENDER', out)
