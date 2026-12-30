import bpy,math,random,sys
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
s.cycles.samples=16
if '--gpu' in sys.argv:
    prefs=bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type='OPTIX'
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use=device.type=='OPTIX'
    if any(device.use for device in prefs.devices):
        s.cycles.device='GPU'
s.view_settings.exposure=1.18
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
# A single modelled silver fir branch. The close-up orthographic render
# textures the folded boughs in orchard.glb. Copies of the same mesh cast
# real shadows on one another in the distant stands.
rng=random.Random(962)
verts,faces,indices=[],[],[]
def spray(a,b,width,shade):
    n=len(verts)
    mid=a.lerp(b,.44)
    v=Vector((a.y-b.y,b.x-a.x,0)).normalized()*width
    verts.extend([a,mid+v,mid+Vector((0,0,width*.58)),mid-v,b])
    faces.extend([(n,n+3,n+2),(n,n+2,n+1),(n+3,n+4,n+2),(n+2,n+4,n+1)])
    indices.extend([shade]*4)

spray(Vector((0,0,0)),Vector((0,.96,0)),.012,0)
for side in [-1,1]:
    for j in range(14):
        y=.038+j*.063+rng.uniform(-.019,.019)
        length=(1-y)**.61*rng.uniform(.32,.45)
        a=Vector((0,y,0))
        b=a+Vector((side*length,length*rng.uniform(.42,.82),rng.uniform(-.09,.12)))
        spray(a,b,.014,1)
        for i in range(11):
            p=a.lerp(b,i/11)
            dx=(1-y)**.42*rng.uniform(.041,.102)
            q=p+Vector((side*dx,dx*(.94+(-1)**i*.91),rng.uniform(-.034,.064)))
            spray(p,q,dx*.32,1+rng.randrange(3))
            for m in range(5):
                v=p.lerp(q,m/5)
                spray(v,v+Vector((side*.028,(-1)**m*.026,.017)),.006,2+(m+i)%2)
branch=bpy.data.meshes.new('Rameau')
branch.from_pydata(verts,[],faces)
for name,color in [('Bark',(.074,.044,.023)),('Shade',(.017,.045,.028)),
                   ('Needles',(.037,.105,.055)),('Buds',(.101,.184,.067))]:
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=(*color,1)
    mat.roughness=.64
    branch.materials.append(mat)
branch.polygons.foreach_set('material_index',indices)
def render(name,scale,origin,aim):
    cam.data.ortho_scale=scale
    cam.location=origin
    cam.rotation_euler=(aim-origin).to_track_quat('-Z','Y').to_euler()
    s.render.filepath=str(root/'assets'/(name+'.webp'))
    bpy.ops.render.render(write_still=True)

t.hide_render=True
close=bpy.data.objects.new('Rameau',branch)
s.collection.objects.link(close)
s.render.resolution_x=s.render.resolution_y=512
cam.location=(0,.5,4)
cam.rotation_euler=(0,0,0)
cam.data.ortho_scale=1.02
s.render.filepath=str(root/'assets'/'needles.webp')
bpy.ops.render.render(write_still=True)
close.hide_render=True
s.render.resolution_x=s.render.resolution_y=1024
h=t.dimensions.z
# Build one linked crown. The lower whorls extend past the trunk, the upper
# ones turn upwards. Irregular gaps let light through at the crown edge.
fir=bpy.data.collections.new('Sapin')
bpy.ops.mesh.primitive_cone_add(vertices=9,radius1=.018*h,radius2=.002*h,depth=h,location=(0,0,h*.5))
trunk=bpy.context.object
trunk.data.materials.append(branch.materials[0])
for c in list(trunk.users_collection):
    c.objects.unlink(trunk)
fir.objects.link(trunk)
for i in range(115):
    f=i/115
    a=i*2.4+rng.uniform(-.24,.24)
    length=(.236*(1-f)**.73+.023)*rng.uniform(.74,1.07)*h
    obj=bpy.data.objects.new('Verticille',branch)
    fir.objects.link(obj)
    obj.location=(0,0,h*(.136+.86*f))
    obj.scale=(length*1.26,length,length)
    obj.rotation_euler=(rng.uniform(-.34,.16)+.87*f**4,rng.uniform(-.3,.3),a)

# Three irregular stands with different age profiles. Keep each group's
# projected bounds inside the square to avoid clipping the outermost tips.
for k,(name,pitch) in enumerate([('grove',.24),('woodland',.48),('taiga',.25)]):
    rng=random.Random(521+k)
    group=bpy.data.collections.new(name)
    s.collection.children.link(group)
    for i in range([10,12,13][k]):
        a=i*2.4+rng.uniform(-.21,.21)
        r=.78*math.sqrt(i/13)
        pine=(i in ([2,6],[1,4,7,8,10],range(12))[k])
        if pine:
            sapling=bpy.data.objects.new('Sapin',None)
            sapling.instance_type='COLLECTION'
            sapling.instance_collection=fir
        else:
            sapling=t.copy()
            sapling.hide_render=False
        group.objects.link(sapling)
        sapling.location=Vector((r*math.cos(a),r*math.sin(a),0))*h
        sapling.rotation_euler.z+=a
        sapling.scale*=rng.uniform(.57,1.03)*(1-.27*r)
        sapling.scale.z*=rng.uniform(.83,1.16)*(1.22 if pine else 1)
    aim=Vector((0,0,h*.53))
    render(name,h*2.58,aim+Vector((0,-math.cos(pitch),math.sin(pitch)))*h*6,aim)
    group.hide_render=True
