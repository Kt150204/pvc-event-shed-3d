"""
Builds the editable Blender file model/pvc-event-shed.blend from the exported GLBs and checks them.
  - The full venue with seating Layout A (public/models/pvc-event-shed.glb)
  - Layout B's seating (public/models/pvc-event-shed-layoutB.glb) in a separate, hidden collection
    "Seating Layout B": switch the two seating collections to change layouts.
Checks (written to verification/blender_check.json): structure 80 x 160 ft, stage 40 ft, chair count per
layout (one welded seat island per chair), chair-free walkway, no NaN vertices.

Usage (from the project folder):
  "C:/Program Files/Blender Foundation/Blender 5.1/blender.exe" -b --factory-startup --python scripts/glb-to-blend.py
"""
import bpy, json, math, os
from mathutils import Vector

root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
glb_a = os.path.join(root, 'public', 'models', 'pvc-event-shed.glb')
glb_b = os.path.join(root, 'public', 'models', 'pvc-event-shed-layoutB.glb')
out_blend = os.path.join(root, 'model', 'pvc-event-shed.blend')
out_report = os.path.join(root, 'verification', 'blender_check.json')
layout = json.load(open(os.path.join(root, 'verification', 'capacity.json')))['layouts']
FT = 0.3048

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'IMPERIAL'
scene.unit_settings.length_unit = 'FEET'


def import_into(path, name):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    col = bpy.data.collections.new(name)
    scene.collection.children.link(col)
    for o in new:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        col.objects.link(o)
    return col, new


def bbox(objs):
    mn = Vector((1e9, 1e9, 1e9)); mx = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            mn = Vector(min(mn[i], w[i]) for i in range(3)); mx = Vector(max(mx[i], w[i]) for i in range(3))
    return mn, mx


def islands(obj):
    """Connected vertex islands of a mesh (one per welded chair seat)."""
    me = obj.data
    parent = list(range(len(me.vertices)))
    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]; a = parent[a]
        return a
    for e in me.edges:
        a, b = find(e.vertices[0]), find(e.vertices[1])
        if a != b: parent[a] = b
    return len({find(i) for i in range(len(me.vertices))})


def min_abs_x(objs):
    m = 1e9
    for o in objs:
        mw = o.matrix_world
        for v in o.data.vertices:
            m = min(m, abs((mw @ v.co).x))
    return m


# ---- Layout A: the full venue ----
col_a, objs_a = import_into(glb_a, 'PVC Event Shed (Layout A)')
bpy.context.view_layer.update()
meshes = [o for o in objs_a if o.type == 'MESH']
report = {'objects': len(meshes), 'materials': len(bpy.data.materials)}
tris = 0; nan = 0
for o in meshes:
    me = o.data
    me.calc_loop_triangles()
    tris += len(me.loop_triangles)
    if any(math.isnan(c) or math.isinf(c) for v in me.vertices for c in v.co):
        nan += 1
report['triangles'] = tris
report['objects_with_nan'] = nan
by = lambda prefix, objs: [o for o in objs if o.type == 'MESH' and o.name.startswith(prefix)]
# glTF is Y-up; Blender imports it Z-up (x, -z, y). Footprint = X x Y in Blender.
mn, mx = bbox(by('structure', objs_a))
report['structure_ft'] = {'width_x': round((mx.x - mn.x) / FT, 2), 'length_y': round((mx.y - mn.y) / FT, 2), 'height_z': round((mx.z - mn.z) / FT, 2)}
mn, mx = bbox(by('main-stage-stageCarpet', objs_a) + by('main-stage-velvet', objs_a))
report['stage_ft'] = {'width_x': round((mx.x - mn.x) / FT, 3), 'centre_x': round((mx.x + mn.x) / 2 / FT, 3)}
report['screens'] = sorted({o.name.split('-')[0] for o in objs_a if o.type == 'MESH' and o.name.split('-')[0] in ('ledLeft', 'ledRight', 'delayLeft', 'delayRight')})


def seating_check(objs, lid):
    seats = by('event-seating-chairSeat', objs)
    allchairs = by('event-seating', objs)
    n = sum(islands(o) for o in seats)
    walk = 2 * min_abs_x(allchairs) / FT
    return {'chairs_counted': n, 'chairs_expected': layout[lid]['count'], 'match': n == layout[lid]['count'], 'walkway_clear_ft': round(walk, 3), 'walkway_ok': walk >= 10 - 1e-3}


report['layout_A'] = seating_check(objs_a, 'A')

# ---- Layout B: only its seating, in a hidden collection ----
col_b, objs_b = import_into(glb_b, 'Seating Layout B')
bpy.context.view_layer.update()
report['layout_B'] = seating_check(objs_b, 'B')
mn, mx = bbox(by('structure', objs_b))
report['layout_B']['structure_ft'] = {'width_x': round((mx.x - mn.x) / FT, 2), 'length_y': round((mx.y - mn.y) / FT, 2)}
keep = set(by('event-seating', objs_b))
# keep the seating meshes (and their parents, so the transforms stay valid); remove the rest of the duplicate venue
needed = set()
for o in keep:
    p = o
    while p:
        needed.add(p); p = p.parent
for o in objs_b:
    if o not in needed:
        bpy.data.objects.remove(o, do_unlink=True)
# Layout A seating in its own collection too, so the two can be swapped
col_sa = bpy.data.collections.new('Seating Layout A')
col_a.children.link(col_sa)
for o in by('event-seating', objs_a):
    for c in list(o.users_collection):
        c.objects.unlink(o)
    col_sa.objects.link(o)
lc = bpy.context.view_layer.layer_collection.children[col_b.name]
lc.exclude = False
lc.hide_viewport = True
col_b.hide_render = True

report['ok'] = (report['objects_with_nan'] == 0 and abs(report['structure_ft']['width_x'] - 80) < 0.05 and abs(report['structure_ft']['length_y'] - 160) < 0.05
                and abs(report['stage_ft']['width_x'] - 40) < 0.01 and report['layout_A']['match'] and report['layout_B']['match']
                and report['layout_A']['walkway_ok'] and report['layout_B']['walkway_ok'] and len(report['screens']) == 4)
os.makedirs(os.path.dirname(out_blend), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=out_blend, compress=True)
report['saved'] = out_blend
with open(out_report, 'w') as f:
    json.dump(report, f, indent=2)
print('BLENDER_CHECK', json.dumps(report))
