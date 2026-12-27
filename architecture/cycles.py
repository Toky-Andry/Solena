"""Bake view-independent Cycles light onto the exact triangles used by the browser.
Run after export.cjs using blender -b architecture/Solena.blend --python architecture/cycles.py.
The source blend stays unmodified. Output is linear irradiance divided by pi.
"""
import bpy, json, numpy as np
from pathlib import Path

root=Path(__file__).resolve().parents[1]/'.tools'
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=40
scene.cycles.max_bounces=7
scene.cycles.diffuse_bounces=6
scene.cycles.use_denoising=False
scene.cycles.use_adaptive_sampling=True
scene.cycles.adaptive_threshold=.035
scene.cycles.adaptive_min_samples=10
# Use the lights and sky of the Blender file. Direct sunlight stays dynamic.
for c in scene.collection.children:
    c.hide_render=not c.name.startswith('07 |')
for obj in scene.objects:
    if obj.type=='LIGHT' and obj.data.type=='SUN': obj.hide_render=True
tri=np.fromfile(root/'geometry.bin',dtype=np.float32).reshape(-1,8)
groups=np.array(json.loads((root/'reflectance.json').read_text()),dtype=np.float32)
verts=tri[:,[0,2,1]].copy()
verts[:,1]*=-1
N=len(verts)
mesh=bpy.data.meshes.new('Web lightmap')
mesh.vertices.add(N)
mesh.vertices.foreach_set('co',verts.ravel())
mesh.loops.add(N)
mesh.loops.foreach_set('vertex_index',np.arange(N,dtype=np.int32))
mesh.polygons.add(N//3)
mesh.polygons.foreach_set('loop_start',np.arange(0,N,3,dtype=np.int32))
mesh.update()
uv=mesh.uv_layers.new(name='Lightmap')
uv.data.foreach_set('uv',tri[:,6:8].copy().ravel())
target=bpy.data.images.new('Irradiance',width=2048,height=2048,float_buffer=True,alpha=False)
target.colorspace_settings.name='Non-Color'
for i,(_,r,g,b) in enumerate(groups):
    material=bpy.data.materials.new('Diffuse %d'%i)
    material.use_nodes=True
    tree=material.node_tree
    diffuse=tree.nodes.new('ShaderNodeBsdfDiffuse')
    diffuse.inputs[0].default_value=(r,g,b,1)
    tree.links.new(diffuse.outputs[0],tree.nodes.get('Material Output').inputs[0])
    dest=tree.nodes.new('ShaderNodeTexImage')
    dest.image=target
    tree.nodes.active=dest
    mesh.materials.append(material)
mesh.polygons.foreach_set('material_index',np.repeat(np.arange(len(groups),dtype=np.int32),groups[:,0].astype(int)))
obj=bpy.data.objects.new('Web',mesh)
obj.location.z=35
scene.collection.objects.link(obj)
bpy.ops.object.select_all(action='DESELECT')
obj.select_set(True)
bpy.context.view_layer.objects.active=obj
scene.render.bake.use_clear=True
print('Baking',N//3,'faces',flush=True)
bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=3,margin_type='EXTEND')
pixels=np.empty(2048*2048*4,dtype=np.float32)
target.pixels.foreach_get(pixels)
rgb=pixels.reshape(2048,2048,4)[:,:,:3]
print('Cycles linear',np.percentile(rgb,[5,25,50,75,95,99]),flush=True)
np.save(root/'cycles.npy',rgb)
