import bpy, sys, json
argv = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=argv[0])
r = []
for o in bpy.context.scene.objects:
    d = {'name': o.name, 'type': o.type, 'parent': o.parent.name if o.parent else None, 'loc': list(o.location), 'rot': list(o.rotation_euler), 'scale': list(o.scale)}
    if o.type == 'MESH':
        me = o.data; import mathutils
        ws = [o.matrix_world @ v.co for v in me.vertices]
        d.update(verts=len(me.vertices), faces=len(me.polygons), uv=[u.name for u in me.uv_layers],
                 bbox=[[round(min(p[k] for p in ws), 3) for k in range(3)], [round(max(p[k] for p in ws), 3) for k in range(3)]],
                 mats=[m.name for m in me.materials])
    r.append(d)
imgs = [(i.name, list(i.size)) for i in bpy.data.images]
print('INSPECT', json.dumps({'objects': r, 'images': imgs}))
