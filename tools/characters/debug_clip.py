#!/usr/bin/env python3
"""Compare the avatar rig with an animation clip rig (run in Blender).

  blender -b --python debug_clip.py -- <workdir>
"""
import bpy
import sys
import os

argv = sys.argv[sys.argv.index('--') + 1:]
WORK = argv[0]


def imp(rel):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(WORK, rel), automatic_bone_orientation=False)
    return next(o for o in bpy.data.objects if o.type == 'ARMATURE')


def dump(tag, arm, frames):
    print('====', tag, 'bones', len(arm.data.bones), 'object', tuple(round(v, 3) for v in arm.scale), 'rot', tuple(round(v, 2) for v in arm.rotation_euler))
    names = [b.name for b in arm.data.bones]
    print('names:', ', '.join(names[:8]), '...')
    for nm in ['Bip01 Pelvis', 'Bip01 L Thigh', 'Bip01 L Calf', 'Bip01 L UpperArm', 'Bip01 L Forearm', 'Bip01 Head']:
        b = arm.data.bones.get(nm)
        if not b:
            print('  missing bone', nm)
            continue
        m = b.matrix_local
        print('  rest', nm, 'head', tuple(round(v, 1) for v in m.translation), 'x', tuple(round(v, 2) for v in m.col[0][:3]),
              'y', tuple(round(v, 2) for v in m.col[1][:3]), 'z', tuple(round(v, 2) for v in m.col[2][:3]))
    sc = bpy.context.scene
    for f in frames:
        sc.frame_set(f)
        bpy.context.view_layer.update()
        out = []
        for nm in ['Bip01 Pelvis', 'Bip01 Head', 'Bip01 L Hand', 'Bip01 L Foot', 'Bip01 R Foot']:
            pb = arm.pose.bones.get(nm)
            if pb is None:
                continue
            w = arm.matrix_world @ pb.matrix
            out.append('%s(%s)' % (nm.replace('Bip01 ', ''), ','.join('%.0f' % v for v in w.translation)))
        print('  frame', f, ' '.join(out))


a = imp('Assets/Avatars/Adults/Male_Adult_01/Export/Male_Adult_01.fbx')
print('avatar action:', a.animation_data.action.name if a.animation_data and a.animation_data.action else None)
dump('AVATAR', a, [1])

c = imp('Assets/Animations/all_animations_max_motextr_static/m_sit_chair_idle_neutral_01.max.fbx')
ad = c.animation_data
print('clip action:', ad.action.name if ad and ad.action else None, 'range', tuple(ad.action.frame_range) if ad and ad.action else None)
fps = bpy.context.scene.render.fps
print('scene fps', fps)
fr = ad.action.frame_range
dump('CLIP sit', c, [int(fr[0]), int(fr[0]) + 30, int(fr[0]) + 60, int(fr[0]) + 120, int((fr[0] + fr[1]) / 2)])
