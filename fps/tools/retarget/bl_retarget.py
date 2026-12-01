# Retarget the game's troop clips (Mixamo-named rig in models/troops/*.glb) onto another rigged character.
# usage: blender -b --disable-autoexec --factory-startup -P bl_retarget.py -- SRC_TROOP.glb TARGET.gltf OUT.glb [texsize]
# Pose transfer is rest-relative in world space, with each target bone first aligned to the source bone's rest direction,
# so A-pose vs T-pose and different bone frames don't matter. Target bones are renamed to plain Mixamo names.
import bpy, sys, re
from mathutils import Matrix, Quaternion, Vector
a = sys.argv[sys.argv.index('--') + 1:]; SRC, TGT, OUT = a[0], a[1], a[2]; TEX = int(a[3]) if len(a) > 3 else 1024
import json
MAP = json.loads(a[4]) if len(a) > 4 and a[4] else {}  # {'Bone.007': '+UpLeg' (side from position) | 'Hips'}
DEC = float(a[5]) if len(a) > 5 else 1.0
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def imp(p):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=p); return [o for o in bpy.data.objects if o not in before]

srcObjs = imp(SRC); A = next(o for o in srcObjs if o.type == 'ARMATURE')
srcActs = [act for act in bpy.data.actions]
def mh(objs):
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); zs = []
    for o in objs:
        if o.type != 'MESH': continue
        e = o.evaluated_get(dg); me = e.to_mesh(); zs += [(e.matrix_world @ v.co).z for v in me.vertices]; e.to_mesh_clear()
    return max(zs) - min(zs)
AH = mh(srcObjs); print('AH', AH)
for o in srcObjs:
    if o.type == 'MESH': bpy.data.objects.remove(o, do_unlink=True)
tgtObjs = imp(TGT); B = next(o for o in tgtObjs if o.type == 'ARMATURE')
for act in list(bpy.data.actions):
    if act not in srcActs: bpy.data.actions.remove(act)
if B.animation_data: B.animation_data.action = None
for t in list(B.animation_data.nla_tracks) if B.animation_data else []: B.animation_data.nla_tracks.remove(t)

BIP = {'Pelvis': 'Hips', 'Spine': 'Spine', 'Spine1': 'Spine1', 'Spine2': 'Spine2', 'Neck': 'Neck', 'Head': 'Head', 'HeadNub': 'HeadTop_End',
       'Clavicle': 'Shoulder', 'UpperArm': 'Arm', 'Forearm': 'ForeArm', 'Hand': 'Hand', 'Thigh': 'UpLeg', 'Calf': 'Leg', 'Foot': 'Foot', 'Toe0': 'ToeBase',
       'Finger0': 'HandThumb1', 'Finger01': 'HandThumb2', 'Finger02': 'HandThumb3', 'Finger1': 'HandIndex1', 'Finger11': 'HandIndex2', 'Finger12': 'HandIndex3',
       'Finger2': 'HandMiddle1', 'Finger21': 'HandMiddle2', 'Finger22': 'HandMiddle3', 'Finger3': 'HandRing1', 'Finger31': 'HandRing2', 'Finger32': 'HandRing3',
       'Finger4': 'HandPinky1', 'Finger41': 'HandPinky2', 'Finger42': 'HandPinky3'}
def clean(n):
    n = re.sub(r'_\d+$', '', n); n = re.sub(r'^mixamorig\d*:', '', n)
    m = re.match(r'^Bip01_([LR])_(.+)$', n)
    if m:
        k = BIP.get(m.group(2)); side = 'Left' if m.group(1) == 'L' else 'Right'
        if k: return side + k if not k.startswith('Hand') or True else k
    m = re.match(r'^Bip01_(.+)$', n)
    if m and m.group(1) in BIP: return BIP[m.group(1)]
    return n
lx = (A.matrix_world @ A.data.bones[[b.name for b in A.data.bones if clean(b.name) == 'LeftArm'][0]].head_local).x
for bn in list(B.data.bones):
    key = bn.name.split('_')[0]
    if key in MAP:
        v = MAP[key]
        if v.startswith('+'): x = (B.matrix_world @ bn.head_local).x; v = ('Left' if (x > 0) == (lx > 0) else 'Right') + v[1:]
        bn.name = v
for bn in B.data.bones:
    nn = clean(bn.name)
    if nn != bn.name and nn not in B.data.bones: bn.name = nn
srcNames = {clean(b.name): b.name for b in A.data.bones}
for b in A.data.bones: b.name = clean(b.name)
common = [b.name for b in B.data.bones if b.name in A.data.bones]
print('COMMON', len(common), common[:12])

for o in list(tgtObjs):
    if o.type == 'MESH' and not any(m.type == 'ARMATURE' for m in o.modifiers): print('DROP', o.name); bpy.data.objects.remove(o, do_unlink=True)
bpy.context.view_layer.update()
if DEC < 1:
    for o in bpy.data.objects:
        if o.type == 'MESH' and len(o.data.polygons) > 2000:
            m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = DEC; bpy.context.view_layer.objects.active = o
            bpy.ops.object.modifier_move_to_index(modifier='dec', index=0); bpy.ops.object.modifier_apply(modifier='dec')
WA, WB = A.matrix_world, B.matrix_world
def rot(m): return m.to_quaternion()
restA = {n: (WA @ A.data.bones[n].matrix_local) for n in common}
restB = {b.name: (WB @ b.matrix_local) for b in B.data.bones}
align = {}
for n in common:
    ba, bb = A.data.bones[n], B.data.bones[n]
    da = (WA.to_3x3() @ (ba.tail_local - ba.head_local)).normalized(); db = (WB.to_3x3() @ (bb.tail_local - bb.head_local)).normalized()
    align[n] = db.rotation_difference(da)
if 'Hips' in align and 'Head' in A.data.bones and 'Head' in B.data.bones:  # the root aligns by the whole body (hips->head), not its own bone, which on some rigs lies flat
    ua = ((WA @ A.data.bones['Head'].head_local) - (WA @ A.data.bones['Hips'].head_local)).normalized(); ub = ((WB @ B.data.bones['Head'].head_local) - (WB @ B.data.bones['Hips'].head_local)).normalized()
    q1 = ub.rotation_difference(ua)
    def side(arm, W):
        l, r = arm.data.bones.get('LeftUpLeg'), arm.data.bones.get('RightUpLeg'); return ((W @ l.head_local) - (W @ r.head_local)).normalized() if l and r else None
    sa, sb = side(A, WA), side(B, WB)
    if sa and sb:
        sb2 = q1 @ sb; sb2 -= ua * sb2.dot(ua); sa2 = sa - ua * sa.dot(ua)
        q2 = sb2.normalized().rotation_difference(sa2.normalized()) if sb2.length > 1e-6 and sa2.length > 1e-6 else Quaternion()
        align['Hips'] = q2 @ q1
    else: align['Hips'] = q1
hipsA, hipsB = A.data.bones.get('Hips'), B.data.bones.get('Hips')
def legLen(arm, W):
    L = 0
    for sd in ('Left', 'Right'):
        u, l, f = [arm.data.bones.get(sd + n) for n in ('UpLeg', 'Leg', 'Foot')]
        if u and l and f: L += ((W @ l.head_local) - (W @ u.head_local)).length + ((W @ f.head_local) - (W @ l.head_local)).length
    return L
LK = legLen(B, WB) / max(1e-9, legLen(A, WA)); print('LEGK', LK)
def pelv(arm, W):  # from the hip bone's head to the middle of the thighs, in world space at rest
    l, r, h = arm.data.bones.get('LeftUpLeg'), arm.data.bones.get('RightUpLeg'), arm.data.bones.get('Hips')
    return ((W @ l.head_local) + (W @ r.head_local)) / 2 - (W @ h.head_local) if l and r and h else Vector((0, 0, 0))
OFFA, OFFB = pelv(A, WA), pelv(B, WB); print('OFF', OFFA, OFFB)
order = [b for b in B.data.bones]  # bones list is parent-first
for pb in B.pose.bones: pb.rotation_mode = 'QUATERNION'
WBi = WB.inverted()
B.animation_data_create()
newActs = []
for act in srcActs:
    A.animation_data.action = act; f0, f1 = [int(round(x)) for x in act.frame_range]
    nb = bpy.data.actions.new(act.name); B.animation_data.action = nb; newActs.append(nb)
    for f in range(f0, f1 + 1):
        sc.frame_set(f)
        want = {}  # armature-space desired pose matrices of B
        for bb in order:
            n = bb.name; pb = B.pose.bones[n]
            if n in restA:
                Rw = rot(WA @ A.pose.bones[n].matrix) @ rot(restA[n]).inverted() @ align[n] @ rot(restB[n])
                Ra = rot(WBi) @ Rw
            else:
                Ra = None
            restL = bb.matrix_local
            if bb.parent:
                P = want[bb.parent.name]; base = P @ bb.parent.matrix_local.inverted() @ restL
            else:
                base = restL
            if Ra is None: want[n] = base; pb.rotation_quaternion = Quaternion(); continue
            basisR = base.to_quaternion().inverted() @ Ra
            pb.rotation_quaternion = basisR; pb.keyframe_insert('rotation_quaternion', frame=f)
            loc = Vector((0, 0, 0))
            if n == 'Hips':
                ha = WA @ A.pose.bones['Hips'].matrix.translation; Rd = rot(WA @ A.pose.bones['Hips'].matrix) @ rot(restA['Hips']).inverted()
                wantW = (ha + Rd @ OFFA) * LK - Rd @ (align['Hips'] @ OFFB)
                wantA = WBi @ wantW; loc = base.to_3x3().inverted() @ (wantA - base.translation)
                pb.location = loc; pb.keyframe_insert('location', frame=f)
            want[n] = base @ Matrix.LocRotScale(loc, basisR, None)
    tr = B.animation_data.nla_tracks.new(); tr.name = act.name; tr.strips.new(act.name, f0, nb); B.animation_data.action = None
    print('CLIP', act.name, f0, f1)
bpy.data.objects.remove(A, do_unlink=True)
for act in srcActs: bpy.data.actions.remove(act)
for i in bpy.data.images:
    if i.size[0] > TEX: i.scale(TEX, TEX)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='JPEG', export_yup=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_optimize_animation_size=True)
print('EXPORTED', OUT)
