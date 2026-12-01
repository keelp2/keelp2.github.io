# Turn mapvox.py output into src/08c-salvage-data.js. Usage: python3 -I fps/tools/mapgen_salvage.py vox.json fps/src/08c-salvage-data.js
import json, sys, math
d = json.load(open(sys.argv[1]))
MATS = ['concrete', 'bldg', 'pillar', 'orange', 'steel', 'grey', 'wood', 'barrier', 'outer', 'stair']
r = lambda v: round(v, 2)
boxes = [[r(b[0]), r(b[1]), r(b[2]), r(b[3]), r(b[4]), r(b[5]), MATS.index(b[6])] for b in d['boxes']]
groups = {}
for p in d['props']:
    base = p['n'].rsplit('_', 1)[0]; g = groups.setdefault((p['k'], base), dict(k=p['k'], mn=p['mn'][:], mx=p['mx'][:], col=None, yaw=p['yaw']))
    for i in range(3): g['mn'][i] = min(g['mn'][i], p['mn'][i]); g['mx'][i] = max(g['mx'][i], p['mx'][i])
    if p['n'].endswith('_0') and p['col']: g['col'] = p['col']
hexc = lambda c: '0x%02x%02x%02x' % tuple(int(255 * (v ** (1 / 2.2))) for v in c) if c else '0x777777'
crates, drums, pallets, cars = [], [], [], []
for g in groups.values():
    mn, mx = g['mn'], g['mx']; aabb = [r(mn[0]), r(max(0, mn[1])), r(mn[2]), r(mx[0]), r(mx[1]), r(mx[2])]
    if g['k'] == 'crate': crates.append(aabb)
    elif g['k'] == 'pallet': pallets.append(aabb + [hexc(g['col'])])
    elif g['k'] == 'barrel': drums.append([r((mn[0] + mx[0]) / 2), r(max(0, mn[1])), r((mn[2] + mx[2]) / 2), hexc(g['col'])])
    elif g['k'] == 'car': cars.append([r((mn[0] + mx[0]) / 2), r((mn[2] + mx[2]) / 2), r(g['yaw']), hexc(g['col'])])
js = '/* SALVAGE YARD layout: converted (voxelised to boxes, props re-placed with our own) from "LOWPOLY | FPS | TDM | GAME | MAP" by Space_One (ResoForge), CC-BY 4.0,\n   https://sketchfab.com/3d-models/d41a19f699ea421a9aa32b407cb7537b - generated, do not edit by hand */\n'
J = lambda a: json.dumps(a, separators=(',', ':')).replace('"', '')
js += 'const SALVAGE = { mats: %s,\n  boxes: %s,\n  crates: %s,\n  pallets: %s,\n  drums: %s,\n  cars: %s };\n' % (json.dumps(MATS), J(boxes), J(crates), J(pallets), J(drums), J(cars))
open(sys.argv[2], 'w').write(js)
print(len(boxes), len(crates), len(pallets), len(drums), len(cars), len(js))
