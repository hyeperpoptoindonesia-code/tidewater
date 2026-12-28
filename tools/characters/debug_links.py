#!/usr/bin/env python3
"""Print where each texture node links after relink_textures (run in Blender).

  blender -b --python debug_links.py -- <workdir> <cat> <AvatarName>
"""
import bpy
import os
import sys

argv = sys.argv[sys.argv.index('--') + 1:]
WORK, CAT, AV = argv[:3]

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import convert_npcs as C  # noqa: E402

C.WORK = WORK
C.reset()
objs = C.import_fbx(C.fbx_path(f'Assets/Avatars/{CAT}/{AV}/Export/{AV}.fbx'))
arm = C.find_armature(objs)
C.delete_objects([o for o in objs if o is not arm and o.type != 'MESH'])
C.relink_textures(objs, C.fbx_path(f'Assets/Avatars/{CAT}/{AV}/Textures'))

for mat in bpy.data.materials:
    if not mat.node_tree:
        continue
    print('MAT', mat.name)
    for node in mat.node_tree.nodes:
        if node.type != 'TEX_IMAGE':
            continue
        for out in node.outputs:
            for link in out.links:
                print('   ', (node.image.name if node.image else 'noimg'), '->', link.to_node.type, link.to_socket.name)
        if not any(s.is_linked for s in node.outputs):
            print('   ', (node.image.name if node.image else 'noimg'), '-> UNLINKED')
