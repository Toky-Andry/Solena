import bpy,math,random
from mathutils import Vector
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
root=Path.cwd()
raw=root/'.tools/raw'
(raw/'treelocal.gltf').write_text((raw/'tree_small_02.gltf').read_text().replace('textures/',''))
bpy.ops.import_scene.gltf(filepath=str(raw/'treelocal.gltf'))
s=bpy.context.scene
t=bpy.context.selected_objects[0]
print('SIZE',t.dimensions[:],t.location[:],flush=True)
t.active_material_index=1
m=t.active_material
bs=m.node_tree.nodes.get('Principled BSDF')
for link in list(bs.inputs['Alpha'].links):m.node_tree.links.remove(link)
bs.inputs['Alpha'].default_value=1.
s.render.engine='CYCLES'
s.cycles.samples=8
s.view_settings.exposure=1.03
s.cycles.max_bounces=3
s.cycles.use_denoising=True
s.render.resolution_x=s.render.resolution_y=896
s.render.resolution_percentage=100
s.render.film_transparent=True
s.render.image_settings.file_format='WEBP'
s.render.image_settings.color_mode='RGBA'
s.render.image_settings.quality=93
s.world=bpy.data.worlds.new('Sky')
s.world.use_nodes=True
s.world.node_tree.nodes.get('Background').inputs[1].default_value=1.36
bpy.ops.object.light_add(type='SUN',location=(5,-5,8))
sun=bpy.context.object
sun.rotation_euler=Vector((-5,5,-8)).to_track_quat('-Z','Y').to_euler()
sun.data.energy=4
sun.data.angle=.26
sun.data.color=(1,.88,.7)
bpy.ops.object.camera_add()
cam=s.camera=bpy.context.object
cam.data.type='ORTHO'
# Two oblique, self-shadowed stands for the sloping woodland.
random.seed(51)
h=t.dimensions.z
cam.data.ortho_scale=h*2.65
for i in range(10):
    az=i*2.4
    r=h*(.39+.046*i)
    sapling=t.copy()
    s.collection.objects.link(sapling)
    sapling.location=Vector((r*math.cos(az),r*math.sin(az),0))
    sapling.rotation_euler.z+=az
    sapling.scale*=random.uniform(.58,1.12)
    sapling.scale.z*=random.uniform(.84,1.15)
for name,az,el in [('grove',.35,.38),('woodland',2.8,.74)]:
    aim=Vector((0,0,h*.51))
    cam.location=aim+Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el)))*h*6
    cam.rotation_euler=(aim-cam.location).to_track_quat('-Z','Y').to_euler()
    s.render.filepath=str(root/'assets'/(name+'.webp'))
    bpy.ops.render.render(write_still=True)
