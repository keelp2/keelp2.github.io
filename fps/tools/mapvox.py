# Voxelise a map GLB into boxes per material class. Usage: blender -b --disable-autoexec -P fps/tools/mapvox.py -- in.glb out.json SCALE VOXEL
import bpy, sys, json, math, mathutils, re
from mathutils.bvhtree import BVHTree
argv = sys.argv[sys.argv.index('--')+1:]
src, out, S, V = argv[0], argv[1], float(argv[2]), float(argv[3])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
dg = bpy.context.evaluated_depsgraph_get()
def cls(o):
    n, m = o.name, (o.active_material.name if o.active_material else '')
    if n.startswith('Plane'): return None
    if re.match(r'(Box|BigBox|miniBox)', n): return 'P:crate'
    if n.startswith('Barrel'): return 'P:barrel'
    if n.split('_')[0] in ('Cube.006', 'Cube.035', 'Cube.007'): return 'P:car'
    if n.startswith('obj.') and len(o.data.vertices) >= 300: return 'P:pallet'
    if n.startswith('floors'): return 'outer'
    if n.startswith('room_0'): return 'bldg'
    if n.split('_')[0] in ('obj.048', 'obj.049'): return 'pillar'
    if m in ('material_6', 'material_9'): return 'orange'
    if m == 'stair': return 'stair'
    if m == 'material_8': return 'steel'
    if m == 'barier': return 'barrier'
    if m == 'material': return 'wood'
    return 'grey'
# three frame (x, y-up, z) = (bx, bz, -by) * S
def T(v): return (v.x * S, v.z * S, -v.y * S)
props, solids = [], []
for o in bpy.context.scene.objects:
    if o.type != 'MESH': continue
    c = cls(o)
    if c is None: continue
    me = o.evaluated_get(dg).to_mesh(); vs = [T(o.matrix_world @ v.co) for v in me.vertices]
    mn = [min(v[i] for v in vs) for i in range(3)]; mx = [max(v[i] for v in vs) for i in range(3)]
    if c.startswith('P:'):
        col = None
        m = o.active_material
        if m and m.use_nodes and m.node_tree.nodes.get('Principled BSDF'): col = list(m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value[:3])
        # yaw from the longest horizontal extent of the hull (PCA on xz)
        cx = sum(v[0] for v in vs) / len(vs); cz = sum(v[2] for v in vs) / len(vs)
        sxx = sum((v[0]-cx)**2 for v in vs); szz = sum((v[2]-cz)**2 for v in vs); sxz = sum((v[0]-cx)*(v[2]-cz) for v in vs)
        ang = 0.5 * math.atan2(2 * sxz, sxx - szz)
        props.append(dict(k=c[2:], n=o.name, mn=[round(x, 3) for x in mn], mx=[round(x, 3) for x in mx], col=col, yaw=round(ang, 3)))
        o.to_mesh_clear() if hasattr(o, 'to_mesh_clear') else None
        continue
    polys = [list(p.vertices) for p in me.polygons]
    bvh = BVHTree.FromPolygons([mathutils.Vector(v) for v in vs], polys)
    solids.append((c, mn, mx, bvh, o.name))
# voxel grid over everything solid
gmn = [min(s[1][i] for s in solids) for i in range(3)]; gmx = [max(s[2][i] for s in solids) for i in range(3)]
gmn[1] = 0.0
N = [int(math.ceil((gmx[i] - gmn[i]) / V)) for i in range(3)]
print('grid', N, gmn, gmx)
grid = {}
dirs = [mathutils.Vector(d) for d in ((0, 1, 0), (1, 0, 0), (0, 0, 1))]
for (c, mn, mx, bvh, name) in solids:
    i0 = [max(0, int((mn[i] - gmn[i]) / V)) for i in range(3)]; i1 = [min(N[i] - 1, int((mx[i] - gmn[i]) / V)) for i in range(3)]
    cnt = 0
    for ix in range(i0[0], i1[0] + 1):
        for iy in range(i0[1], i1[1] + 1):
            for iz in range(i0[2], i1[2] + 1):
                if (ix, iy, iz) in grid: continue
                p = mathutils.Vector((gmn[0] + (ix + 0.5) * V, gmn[1] + (iy + 0.5) * V, gmn[2] + (iz + 0.5) * V))
                hit = bvh.find_nearest(p, V * 0.5)
                solid = hit[0] is not None
                if not solid:
                    ins = 0
                    for d in dirs:
                        k, q = 0, p.copy()
                        while True:
                            h = bvh.ray_cast(q, d, 1e4)
                            if h[0] is None: break
                            k += 1; q = h[0] + d * 1e-4
                            if k > 50: break
                        ins += k & 1
                    solid = ins >= 2
                if solid: grid[(ix, iy, iz)] = c; cnt += 1
    print(name, c, cnt)
# greedy merge: x runs, then z, then y, same class
done = set(); boxes = []
keys = sorted(grid.keys(), key=lambda k: (k[1], k[2], k[0]))
for k in keys:
    if k in done: continue
    c = grid[k]; x0, y0, z0 = k
    x1 = x0
    while (x1 + 1, y0, z0) in grid and grid[(x1 + 1, y0, z0)] == c and (x1 + 1, y0, z0) not in done: x1 += 1
    z1 = z0
    def rowok(z, y):
        return all((x, y, z) in grid and grid[(x, y, z)] == c and (x, y, z) not in done for x in range(x0, x1 + 1))
    while rowok(z1 + 1, y0): z1 += 1
    y1 = y0
    while all(rowok(z, y1 + 1) for z in range(z0, z1 + 1)): y1 += 1
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            for z in range(z0, z1 + 1): done.add((x, y, z))
    boxes.append([round(gmn[0] + x0 * V, 3), round(gmn[1] + y0 * V, 3), round(gmn[2] + z0 * V, 3), round(gmn[0] + (x1 + 1) * V, 3), round(gmn[1] + (y1 + 1) * V, 3), round(gmn[2] + (z1 + 1) * V, 3), c])
print('voxels', len(grid), 'boxes', len(boxes), 'props', len(props))
json.dump(dict(boxes=boxes, props=props, S=S), open(out, 'w'))
