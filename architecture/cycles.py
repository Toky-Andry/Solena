"""Bake view-independent Cycles light onto the exact triangles used by the browser.
Run after export.cjs using blender -b architecture/ClickHouse.blend --python architecture/cycles.py.
The source blend stays unmodified. Output is linear irradiance divided by pi.
"""
import bpy, sys, json, numpy as np
from pathlib import Path

root=Path(__file__).resolve().parents[1]/'.tools'
scene=bpy.context.scene
scene.render.engine='CYCLES'
night='--night' in sys.argv
accent='--accent' in sys.argv
contact='--contact' in sys.argv
daylight='--daylight' in sys.argv
if daylight and (contact or accent or night or '--floor' in sys.argv):
    raise ValueError('Bake the shared daylight pass separately')
if contact and (night or accent or '--floor' in sys.argv):
    raise ValueError('The contact pass uses the shared apartment geometry')
if accent and (night or '--floor' in sys.argv):
    raise ValueError('Bake the shared accent pass separately')
scene.cycles.samples=20 if night else 40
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
if scene.world and scene.world.get('panorama') and not (daylight or night or accent or contact):
    # Preserve the reference fill used to mix the original practical-light
    # atlas. Only the dedicated daylight bake should add the HDR sky.
    scene.world=bpy.data.worlds.new('Diffuse reference')
    scene.world.use_nodes=True
    fill=scene.world.node_tree.nodes.get('Background')
    fill.inputs[0].default_value=(.69,.81,1,1)
    fill.inputs[1].default_value=.57
if daylight:
    # Match the actual Alps Field sky seen through the windows. Remove
    # the solar disc as in sky.mjs, since the WebGL sun casts live shadows.
    from math import tau
    for light in scene.objects:
        if light.type=='LIGHT': light.hide_render=True
    scene.world=bpy.data.worlds.new('Domaine | lumière du ciel')
    scene.world.use_nodes=True
    tree=scene.world.node_tree
    env=tree.nodes.new('ShaderNodeTexEnvironment')
    hdr=bpy.data.images.load(str(root/'alps_field.hdr'))
    pixels=np.empty(hdr.size[0]*hdr.size[1]*4,dtype=np.float32)
    hdr.pixels.foreach_get(pixels)
    rgb=pixels.reshape(-1,4)[:,:3]
    rgb/=np.maximum(1.,rgb[:,0:1]*.5)
    hdr.pixels.foreach_set(pixels)
    hdr.update()
    del rgb,pixels
    env.image=hdr
    # Blender's lat-long origin is +X at U=.5. WebGL uses +Y at U=.954.
    env.texture_mapping.rotation[2]=.296*tau
    background=tree.nodes.get('Background')
    tree.links.new(env.outputs['Color'],background.inputs['Color'])
    background.inputs['Strength'].default_value=1.26
    # Broad emitters, facing inwards, approximate the sunlit paving
    # beyond the open terrace and the diffuse skylight at the rear bays.
    # No directional source is baked into the interior.
    from mathutils import Vector
    for label,x,z,h,w,d,power,tint,pitch in [
        ('Dalle au soleil',-2.6,5.94,.42,5.55,.73,375,(1,.86,.69),.53),
        ('Ciel du séjour',-2.55,5.26,1.94,5.52,1.55,345,(.73,.87,1.),-.19),
        ('Ciel de la cuisine',4.16,5.34,1.68,3.66,2.25,290,(.72,.86,1.),-.18),
        ('Suite ouest',-4.09,-5.23,1.66,2.85,2.54,147,(.69,.82,1.),-.16),
        ('Suite est',4.35,-5.23,1.66,2.85,2.54,150,(.69,.82,1.),-.16),
        ('Bain',0,-5.23,1.66,2.31,2.51,99,(.73,.85,1.),-.16)
    ]:
        data=bpy.data.lights.new(label,'AREA')
        data.energy=power
        data.color=tint
        data.shape='RECTANGLE'
        data.size=w
        data.size_y=d
        panel=bpy.data.objects.new(label,data)
        panel.location=(x,-z,35+h)
        panel.rotation_euler=Vector((0,1 if z>0 else -1,pitch)).to_track_quat('-Z','Y').to_euler()
        scene.collection.objects.link(panel)
    scene.cycles.samples=32
    scene.cycles.adaptive_min_samples=16
    scene.cycles.diffuse_bounces=5
    scene.cycles.sample_clamp_indirect=2.5
    if '--gpu' in sys.argv:
        prefs=bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type='OPTIX'
        prefs.refresh_devices()
        for device in prefs.devices:
            device.use=device.type=='OPTIX'
        if any(device.use for device in prefs.devices):
            scene.cycles.device='GPU'
if accent:
    # A separate additive layer lets the browser keep the original day and
    # night intensities. Local Y in Blender corresponds to negative web Z.
    from mathutils import Vector
    scene.world=bpy.data.worlds.new('Accent only')
    scene.world.color=(0,0,0)
    scene.cycles.samples=24
    scene.cycles.adaptive_min_samples=10
    scene.cycles.sample_clamp_indirect=3.0
    for light in scene.objects:
        if light.type=='LIGHT': light.hide_render=True
    def strip(name,x,z,h,width,length,watts,tint,axis):
        data=bpy.data.lights.new(name,'AREA')
        data.energy=watts
        data.color=tint
        data.shape='RECTANGLE'
        data.size=width
        data.size_y=length
        obj=bpy.data.objects.new(name,data)
        obj.location=(x,-z,35+h)
        obj.rotation_euler=Vector(axis).to_track_quat('-Z','Y').to_euler()
        scene.collection.objects.link(obj)
    honey=(1,.66,.35)
    cream=(1,.81,.61)
    strip('Salon indirect',-2.89,2.42,2.48,3.6,3.8,185,cream,(0,0,1))
    strip('Lavage du noyer',-2.92,.64,2.69,3.86,.17,54,honey,(0,1,-.94))
    strip('Baie',-2.63,4.65,2.57,4.9,.18,72,cream,(0,1,-1))
    strip('Bain',0,-2.71,2.58,2.96,2.92,116,cream,(0,0,1))
    strip('Miroir',-1.34,-2.12,2.36,1.98,.12,25,honey,(-1,0,-.9))
    for side in [-1,1]:
        strip('Suite',side*4.52,-2.65,2.57,3.7,3.13,103,cream,(0,0,1))
        # Diffuse spill on the headboard behind each pair of bedside lamps.
        for z in [-4.23,-1.09]:
            strip('Chevet',side*6.61,z,1.08,.27,.24,8,honey,(side,0,-.25))
    strip('Cuisine',4.28,2.29,2.52,3.2,3.55,94,cream,(0,0,1))
    for z in [1.61,2.51,3.41]:
        strip('Suspension îlot',4.27,z,1.84,.24,.24,9,cream,(0,0,-1))
    strip('Crédence',6.27,2.57,1.57,.09,2.86,21,honey,(.35,0,-1))
    # Warm grazing light at the threshold and a cooler fill from the balcony.
    strip('Entrée',-6.48,2.56,2.72,.31,1.16,24,cream,(.35,0,-1))
    strip('Rebond terrasse',-2.58,4.84,1.63,4.6,2.38,79,(.74,.87,1.),(0,1,-.22))
if night:
    # Cool skylight and soft pools from practicals, without a solar component.
    scene.world=bpy.data.worlds.new('Ciel nocturne')
    scene.world.use_nodes=True
    bg=scene.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value=(.14,.29,.64,1)
    bg.inputs['Strength'].default_value=.17
    for lamp in scene.objects:
        if lamp.type=='LIGHT' and lamp.data.type=='AREA':
            lamp.data.energy*=1.32
            lamp.data.color=(1,.65,.37) if lamp.data.size<1 else (1,.76,.54)
    for x,z,h,w,power in [(4.4,.22,2.68,3,38),(-5.95,2.6,2.84,1.3,32),
                          (0,.55,2.85,1,35),(-3,5.85,2.82,2,22),(4,5.85,2.82,2,22)]:
        source=bpy.data.lights.new('Nuit','AREA')
        source.energy=power
        source.color=(1,.59,.29)
        source.shape='RECTANGLE'
        source.size=w
        source.size_y=.19
        emitter=bpy.data.objects.new('Nuit',source)
        emitter.location=(x,-z,h+35)
        scene.collection.objects.link(emitter)
floor=sys.argv[sys.argv.index('--floor')+1] if '--floor' in sys.argv else ''
if floor:
    sys.dont_write_bytecode=True
    sys.path.insert(0,str(Path(__file__).parent))
    from planlights import setup
    setup(scene,int(floor))
    scene.cycles.samples=18
if contact:
    # One deterministic camera sample and 48 visibility rays per texel.
    scene.cycles.samples=1
    scene.cycles.use_adaptive_sampling=False
    scene.cycles.use_denoising=False
tri=np.fromfile(root/f'geometry{floor}.bin',dtype=np.float32).reshape(-1,8)
groups=np.array(json.loads((root/f'reflectance{floor}.json').read_text()),dtype=np.float32)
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
    if contact:
        ao=tree.nodes.new('ShaderNodeAmbientOcclusion')
        ao.inputs['Distance'].default_value=.31
        ao.samples=48
        diffuse=tree.nodes.new('ShaderNodeEmission')
        tree.links.new(ao.outputs['Color'],diffuse.inputs['Color'])
    else:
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
if contact:
    bpy.ops.object.bake(type='EMIT',margin=3,margin_type='EXTEND')
else:
    bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=3,margin_type='EXTEND')
pixels=np.empty(2048*2048*4,dtype=np.float32)
target.pixels.foreach_get(pixels)
rgb=pixels.reshape(2048,2048,4)[:,:,:3]
print('Cycles linear',np.percentile(rgb,[5,25,50,75,95,99]),flush=True)
output='accent.npy' if accent else (f'cycles{floor}-night.npy' if night else f'cycles{floor}.npy')
if daylight:
    np.save(root/'daylight.npy',rgb)
elif contact:
    np.save(root/'near-occlusion.npy',rgb[:,:,0])
else:
    np.save(root/output,rgb)
