"""Bake sky occlusion for the garden in metres, with no direct light.
Run with Blender -b architecture/ClickHouse.blend -P architecture/groundshade.py.
The original .blend is never saved by this script.
"""
import bpy
import sys
from mathutils import Vector
from pathlib import Path

s=bpy.data.scenes['Résidence']
assert s==bpy.context.scene
s.render.engine='CYCLES'
s.cycles.device='CPU'
s.cycles.samples=24
s.cycles.use_adaptive_sampling=False
s.cycles.use_denoising=False
s.cycles.max_bounces=0
prefs=bpy.context.preferences.addons['cycles'].preferences
try:
    prefs.compute_device_type='OPTIX'
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use=device.type=='OPTIX'
    if '--cpu' not in sys.argv and any(d.use for d in prefs.devices):
        s.cycles.device='GPU'
except TypeError:
    pass

# Keep the plants, their instances, pergolas and stonework. Omit the turf
# itself, the web's contact decals, the skyline and off-site woodland.
for collection in s.collection.children:
    collection.hide_render=not collection.name.startswith(('03 |','08 |'))
casters=0
for obj in s.objects:
    if obj.type=='LIGHT':
        obj.hide_render=True
    if obj.type!='MESH':
        continue
    bbox=[obj.matrix_world @ Vector(v) for v in obj.bound_box]
    # Cycles AO treats cutout polygons as solid. Exclude distant crown
    # cards and the mown tufts so their rectangular edges never imprint.
    if ((obj.parent and obj.parent.name.startswith(('Bermuda','crown'))) or
        max(p.z for p in bbox)<.84 or min(p.z for p in bbox)>10 or
        any(min(sign*p[i] for p in bbox)>40 for i in (0,1) for sign in (-1,1))):
        obj.hide_render=True
    else:
        obj.visible_camera=False
        casters+=1

# The plane is just above both the path and the lawn. The WebGL material
# looks up the baked value using (world.x, -world.z) / 72 + 0.5.
bpy.ops.mesh.primitive_plane_add(size=74,location=(0,0,.81))
receiver=bpy.context.object
mat=bpy.data.materials.new('Visibilité du ciel')
mat.use_nodes=True
tree=mat.node_tree
ao=tree.nodes.new('ShaderNodeAmbientOcclusion')
# Broad canopy shade and a short falloff at the roots. Combine offline
# so the tour still needs just one lookup, independent of the hour.
ao.inputs['Distance'].default_value=9.8
ao.samples=16
contact=tree.nodes.new('ShaderNodeAmbientOcclusion')
contact.inputs['Distance'].default_value=1.15
contact.samples=8
blend=tree.nodes.new('ShaderNodeMixRGB')
blend.blend_type='MULTIPLY'
blend.inputs[0].default_value=.56
tree.links.new(ao.outputs['AO'],blend.inputs[1])
tree.links.new(contact.outputs['AO'],blend.inputs[2])
emit=tree.nodes.new('ShaderNodeEmission')
tree.links.new(blend.outputs[0],emit.inputs[0])
tree.links.new(emit.outputs[0],tree.nodes['Material Output'].inputs[0])
receiver.data.materials.append(mat)
bpy.ops.object.camera_add(location=(0,0,70),rotation=(0,0,0))
s.camera=bpy.context.object
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=72
s.render.resolution_x=s.render.resolution_y=2048
s.render.resolution_percentage=100
s.render.use_compositing=False
s.render.use_sequencer=False
s.view_settings.view_transform='Raw'
s.view_settings.look='None'
s.view_settings.exposure=0
s.view_settings.gamma=1
s.render.image_settings.file_format='WEBP'
s.render.image_settings.color_mode='RGB'
s.render.image_settings.quality=88
s.render.filepath=str(Path.cwd()/'assets'/'groundshade.webp')
print('Garden AO',casters,s.cycles.device,flush=True)
bpy.ops.render.render(write_still=True)
