#!/usr/bin/env python3
"""Check clip rig pose semantics + Action API (run in Blender)."""
import bpy
import sys
import os

argv = sys.argv[sys.argv.index('--') + 1:]
WORK = argv[0]


def imp(rel):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(WORK, rel), automatic_bone_orientation=False)
    return next(o for o in bpy.data.objects if o.type == 'ARMATURE')


def pos(arm, names, tag):
    out = []
    for nm in names:
        pb = arm.pose.bones.get(nm)
        if pb is None:
            continue
        w = arm.matrix_world @ pb.matrix
        out.append('%s(%.2f,%.2f,%.2f)' % (nm.replace('Bip01 ', ''), *w.translation))
    print(tag, ' '.join(out))


print('Action API:', [a for a in dir(bpy.types.Action) if 'fcurve' in a.lower() or 'slot' in a.lower()])
names = ['Bip01 Pelvis', 'Bip01 L Thigh', 'Bip01 L Calf', 'Bip01 L Foot', 'Bip01 L Hand', 'Bip01 Head']

a = imp('Assets/Avatars/Adults/Male_Adult_01/Export/Male_Adult_01.fbx')
pos(a, names, 'AVATAR(f1)')

c = imp('Assets/Animations/all_animations_max_motextr_static/m_sit_chair_idle_neutral_01.max.fbx')
fr = c.animation_data.action.frame_range
for f in [1, 30, 120, 542, int(fr[1])]:
    bpy.context.scene.frame_set(f)
    bpy.context.view_layer.update()
    pos(c, names, 'CLIP(f%d)' % f)

# try the transfer on the avatar for frame 542
bpy.context.scene.frame_set(542)
bpy.context.view_layer.update()
for pbA in a.pose.bones:
    pbC = c.pose.bones.get(pbA.name)
    if pbC is None:
        continue
    bl = pbA.bone
    rest_local = bl.matrix_local if bl.parent is None else bl.parent.matrix_local.inverted() @ bl.matrix_local
    parC = pbC.parent
    clip_local = pbC.matrix if parC is None else parC.matrix.inverted() @ pbC.matrix
    q = (rest_local.to_quaternion().inverted() @ clip_local.to_quaternion())
    pbA.rotation_mode = 'QUATERNION'
    pbA.rotation_quaternion = q
bpy.context.view_layer.update()
pos(a, names, 'XFER(f542)')
