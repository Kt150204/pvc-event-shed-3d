"""
Independent check of the exported model files (no browser, no Blender): reads the GLB binary
buffers and the USDZ geometry directly and confirms they carry the revised geometry.

  GLB  (A and B): structure 80 x 160 ft, stage 60 ft wide and centred, chair count (one welded
                  seat island per chair), chair-free 10 ft walkway, nothing physical in the walkway
  USDZ (A and B): chair count from the AR seat mesh, chair-free walkway

Writes verification/exports_check.json.  Usage:  python scripts/check-exports.py
"""
import json, os, re, struct, sys, zipfile
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
MODELS = os.path.join(ROOT, 'public', 'models')
CAP = json.load(open(os.path.join(ROOT, 'verification', 'capacity.json')))
FILES = {'A': 'pvc-event-shed', 'B': 'pvc-event-shed-layoutB'}
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def islands(n, tri):
    parent = np.arange(n)
    def find(a):
        r = a
        while parent[r] != r: r = parent[r]
        while parent[a] != r: parent[a], a = r, parent[a]
        return r
    for a, b, c in tri.reshape(-1, 3):
        ra, rb, rc = find(a), find(b), find(c)
        parent[rb] = ra; parent[find(rc)] = ra
    return len({find(i) for i in range(n)})


def trs(node):
    if 'matrix' in node: return np.array(node['matrix'], dtype=float).reshape(4, 4).T
    m = np.eye(4)
    if 'scale' in node: m = np.diag(list(node['scale']) + [1.0]) @ m
    if 'rotation' in node:
        x, y, z, w = node['rotation']
        r = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
        R = np.eye(4); R[:3, :3] = r; m = R @ m
    if 'translation' in node:
        T = np.eye(4); T[:3, 3] = node['translation']; m = T @ m
    return m


def read_glb(path):
    data = open(path, 'rb').read()
    _, _, total = struct.unpack_from('<III', data, 0)
    jlen, _ = struct.unpack_from('<II', data, 12)
    gltf = json.loads(data[20:20 + jlen])
    blen, _ = struct.unpack_from('<II', data, 20 + jlen)
    binc = data[28 + jlen:28 + jlen + blen]

    def acc(i):
        a = gltf['accessors'][i]; bv = gltf['bufferViews'][a['bufferView']]
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        arr = np.frombuffer(binc, dtype=CT[a['componentType']], count=a['count'] * NC[a['type']], offset=off)
        return arr.reshape(a['count'], NC[a['type']]) if NC[a['type']] > 1 else arr

    meshes = []  # (name, world positions in FEET, indices)
    def walk(ni, parent_m, scale_root):
        node = gltf['nodes'][ni]
        m = parent_m @ trs(node)
        if 'mesh' in node:
            for prim in gltf['meshes'][node['mesh']]['primitives']:
                p = acc(prim['attributes']['POSITION']).astype(float)
                w = (np.c_[p, np.ones(len(p))] @ m.T)[:, :3] / 0.3048  # metres → feet
                idx = acc(prim['indices']).astype(np.int64) if 'indices' in prim else np.arange(len(p))
                meshes.append((node.get('name', ''), w, idx))
        for c in node.get('children', []): walk(c, m, scale_root)
    for ni in gltf['scenes'][gltf.get('scene', 0)]['nodes']: walk(ni, np.eye(4), 1)
    return meshes


def check_glb(lid):
    path = os.path.join(MODELS, FILES[lid] + '.glb')
    meshes = read_glb(path)
    by = lambda pre: [m for m in meshes if m[0].startswith(pre)]
    st = np.vstack([m[1] for m in by('structure-')])
    stage = np.vstack([m[1] for m in by('main-stage-stageCarpet') + by('main-stage-velvet')])
    seats = by('event-seating-chairSeat')
    chairs = sum(islands(len(w), idx) for _, w, idx in seats)
    allchairs = np.vstack([m[1] for m in by('event-seating-')])
    walk_chairs = 2 * np.abs(allchairs[:, 0]).min()
    # anything physical in the walkway prism (the carpet is a floor finish)
    z0 = -80 + 4 + 24 + 4 * 1.1 + 0.1
    inside = {}
    for name, w, _ in meshes:
        if name.startswith('red-carpet'): continue
        k = ((np.abs(w[:, 0]) < 5 - 1e-3) & (w[:, 1] > 0.12) & (w[:, 1] < 7) & (w[:, 2] > z0) & (w[:, 2] < 80)).sum()
        if k: inside[name] = int(k)
    r = {
        'file': os.path.basename(path), 'size_mb': round(os.path.getsize(path) / 1e6, 1),
        'structure_ft': [round(np.ptp(st[:, 0]), 3), round(np.ptp(st[:, 2]), 3)],
        'stage_width_ft': round(np.ptp(stage[:, 0]), 3), 'stage_centre_x': round((stage[:, 0].max() + stage[:, 0].min()) / 2, 3),
        'chairs': chairs, 'chairs_expected': CAP['layouts'][lid]['count'],
        'walkway_chair_free_ft': round(walk_chairs, 3), 'walkway_intrusions': inside,
    }
    r['ok'] = (abs(r['structure_ft'][0] - 80) < 0.05 and abs(r['structure_ft'][1] - 160) < 0.05 and abs(r['stage_width_ft'] - 60) < 0.01
               and abs(r['stage_centre_x']) < 0.01 and chairs == r['chairs_expected'] and walk_chairs >= 10 - 1e-3 and not inside)
    return r


def check_usdz(lid):
    path = os.path.join(MODELS, FILES[lid] + '.usdz')
    z = zipfile.ZipFile(path)
    model = z.read('model.usda').decode()
    m = re.search(r'def Xform "eventseatingchairSeat"\s*\(\s*prepend references = @\./(geometries/[^@]+)@', model)
    geo = z.read(m.group(1)).decode()
    pts = np.array(re.findall(r'\(([-\d.e+]+), ([-\d.e+]+), ([-\d.e+]+)\)', re.search(r'point3f\[\] points = \[(.*?)\]', geo, re.S).group(1)), dtype=float)
    idx = np.array(re.search(r'int\[\] faceVertexIndices = \[(.*?)\]', geo, re.S).group(1).split(','), dtype=np.int64)
    chairs = islands(len(pts), idx)
    walk = 2 * np.abs(pts[:, 0]).min()  # seating group and mesh transforms are identity; units are feet under the 1:100 root
    r = {'file': os.path.basename(path), 'size_mb': round(os.path.getsize(path) / 1e6, 1), 'chairs': chairs, 'chairs_expected': CAP['layouts'][lid]['count'], 'walkway_chair_free_ft': round(walk, 3)}
    r['ok'] = bool(chairs == r['chairs_expected'] and walk >= 10 - 1e-3)
    return r


out = {}
for lid in FILES:
    out[f'glb_{lid}'] = check_glb(lid)
    out[f'usdz_{lid}'] = check_usdz(lid)
for v in out.values(): v['ok'] = bool(v['ok']); v.update({k: float(x) for k, x in v.items() if isinstance(x, np.floating)})
out['ok'] = all(v['ok'] for v in out.values() if isinstance(v, dict))
json.dump(out, open(os.path.join(ROOT, 'verification', 'exports_check.json'), 'w'), indent=2)
for k, v in out.items():
    if isinstance(v, dict): print(('PASS ' if v['ok'] else 'FAIL ') + k, {kk: vv for kk, vv in v.items() if kk != 'ok'})
print('ALL OK' if out['ok'] else 'FAILURES')
sys.exit(0 if out['ok'] else 1)
