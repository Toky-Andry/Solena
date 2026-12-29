"""Bake six cabin irradiance charts, shared by both ClickHouse lifts."""
from pathlib import Path
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=32
scene.cycles.max_bounces=5
scene.cycles.diffuse_bounces=4
scene.cycles.use_adaptive_sampling=True
scene.render.bake.margin=6
scene.world=bpy.data.worlds.new('Shaft')
scene.world.color=(.004,.004,.003)
atlas=bpy.data.images.new('Lift',width=1152,height=768,float_buffer=True)
atlas.colorspace_settings.name='Linear Rec.709'
def material(name,color):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color,1)
    bs.inputs['Roughness'].default_value=.68
    target=m.node_tree.nodes.new('ShaderNodeTexImage')
    target.image=atlas
    m.node_tree.nodes.active=target
    return m

oak=material('Smoked oak',(.31,.16,.08))
brass=material('Brass',(.46,.32,.21))
stone=material('Travertine',(.62,.56,.47))
def xyz(p):
    x,y,z=p
    return Vector((x,-z,y))

vertices=[]
faces=[]
# The web viewer projects local positions on the same axes as the bake.
for i,(c,u,v) in enumerate([
    ((-1.07,1.27,-1.22),(0,0,1.2),(0,1.27,0)),
    ((1.07,1.27,-1.22),(0,0,1.2),(0,1.27,0)),
    ((0,1.27,-2.42),(1.07,0,0),(0,1.27,0)),
    ((0,1.27,-.02),(1.07,0,0),(0,1.27,0)),
    ((0,.0,-1.22),(1.07,0,0),(0,0,1.2)),
    ((0,2.54,-1.22),(1.07,0,0),(0,0,1.2))
]):
    face=[]
    for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]:
        face.append(len(vertices))
        vertices.append(xyz(c)+xyz(u)*a+xyz(v)*b)
    if xyz(u).cross(xyz(v)).dot(xyz((0,1.27,-1.22))-xyz(c))<0:
        face.reverse()
    faces.append(face)
mesh=bpy.data.meshes.new('Cabin')
mesh.from_pydata(vertices,[],faces)
cabin=bpy.data.objects.new('Cabin',mesh)
scene.collection.objects.link(cabin)
uv=mesh.uv_layers.new()
for m in [oak,brass,stone]:
    mesh.materials.append(m)
for i,face in enumerate(mesh.polygons):
    face.material_index=[0,0,0,1,2,2][i]
    for loop in face.loop_indices:
        k=mesh.loops[loop].vertex_index%4
        uv.data[loop].uv=((i%3+.02+.96*(k in (1,2)))/3,(i//3+.02+.96*(k>1))/2)

def box(p,size,m):
    bpy.ops.mesh.primitive_cube_add(size=1,location=xyz(p))
    block=bpy.context.object
    block.dimensions=tuple(abs(c) for c in xyz(size))
    block.data.materials.append(m)
def lamp(p,target,w,h,power,color):
    bpy.ops.object.light_add(type='AREA',location=xyz(p))
    light=bpy.context.object
    light.rotation_euler=(xyz(target)-xyz(p)).to_track_quat('-Z','Y').to_euler()
    light.data.shape='RECTANGLE'
    light.data.size=w
    light.data.size_y=h
    light.data.energy=power
    light.data.color=color
for s in [-1,1]:
    box((s*1.01,.92,-1.22),(.048,.05,2.25),brass)
    lamp((s*.92,2.47,-1.22),(s*1.06,1.58,-1.22),.045,2.23,17,(1,.74,.48))
    lamp((s*.88,1.48,-2.34),(s*1.06,1.44,-2.05),.047,1.97,6,(1,.62,.36))
    for z in [-.54,-1.89]:
        lamp((s*.61,2.48,z),(s*.7,.5,z),.1,.1,11,(1,.82,.64))
box((0,.94,-2.33),(2.01,.05,.048),brass)
lamp((0,2.49,-1.22),(0,0,-1.22),1.12,1.63,63,(1,.92,.81))
bpy.ops.object.select_all(action='DESELECT')
cabin.select_set(True)
bpy.context.view_layer.objects.active=cabin
bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'})
scene.view_settings.view_transform='Standard'
scene.view_settings.exposure=-2.7
scene.render.image_settings.file_format='WEBP'
scene.render.image_settings.quality=96
scene.render.image_settings.color_mode='RGB'
atlas.save_render(str(Path.cwd()/'assets'/'liftbounce.webp'),scene=scene)
