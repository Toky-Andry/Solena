"""Second stage of residence.py, building the editable Cycles scene."""
def load_glb(path,group):
    bpy.ops.object.select_all(action='DESELECT')
    existing=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    for obj in set(bpy.data.objects)-existing:
        for c in list(obj.users_collection): c.objects.unlink(obj)
        group.objects.link(obj)

def texture(m,name,socket,raw=False):
    tree=m.node_tree
    tex=tree.nodes.new('ShaderNodeTexImage')
    tex.image=bpy.data.images.load(str(ASSETS/(name+'.webp')),check_existing=True)
    if raw: tex.image.colorspace_settings.name='Non-Color'
    tex.extension='MIRROR'
    tex.location=(-720,120 if not raw else -270)
    tree.links.new(tex.outputs[0],socket)

for name,m in mats.items():
    m.use_nodes=True
    tree=m.node_tree
    shader=tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=m.diffuse_color
    shader.inputs['Metallic'].default_value=m.metallic
    shader.inputs['Roughness'].default_value=m.roughness
    if name=='Glazing':
        shader.inputs['Transmission Weight'].default_value=1
        shader.inputs['IOR'].default_value=1.48
        shader.inputs['Base Color'].default_value=(.97,.99,1,1)
    elif name=='Ribbon':
        shader.inputs['Emission Color'].default_value=(1,.61,.29,1)
        shader.inputs['Emission Strength'].default_value=4
    elif name in ['Vein','Travertine','Oak','Parquet','Limestone']:
        tex={'Vein':'calacatta','Travertine':'onyx','Oak':'wood','Parquet':'elm','Limestone':'stone'}[name]
        texture(m,tex,shader.inputs['Base Color'])
        if name=='Vein':
            n=tree.nodes.new('ShaderNodeNormalMap')
            n.location=(-370,-270)
            n.inputs['Strength'].default_value=.28
            texture(m,'calacattanormal',n.inputs['Color'],True)
            tree.links.new(n.outputs[0],shader.inputs['Normal'])
            texture(m,'calacattarough',shader.inputs['Roughness'],True)
        else:
            b=tree.nodes.new('ShaderNodeBump')
            b.location=(-340,-250)
            b.inputs['Strength'].default_value=.21
            b.inputs['Distance'].default_value=.003
            tree.links.new(next(n for n in tree.nodes if n.type=='TEX_IMAGE').outputs[0],b.inputs['Height'])
            tree.links.new(b.outputs[0],shader.inputs['Normal'])

landscape=collection('08 | Jardins et bassins')
load_glb(BASE/'.tools'/'gardens.glb',landscape)
target=base
part('Terrain','Limestone',0,.36,0,68,.78,48,.29)
part('Dalle du hall','Vein',0,.78,0,26,.06,21,.022)
part('Auvent','Silk',0,4.03,0,27,.44,22,.17)
part('Acrotère','Silk',0,roof-.37,0,20,.47,15.6,.18)
part('Local technique','Graphite',0,roof,0,12,1.25,9,.07)
part('Couronnement','Silk',0,roof+1.25,0,14,.22,10,.08)
for s in [-1,1]:
    part('Verrière hall','Glazing',0,2.36,s*7.1,19,3.3,.016)
    part('Verrière hall','Glazing',s*9.46,2.36,0,.016,3.3,14.22)
    for i in range(-5,6):
        part('Montant hall','Graphite',i*1.89,2.36,s*7.1,.07,3.3,.12)

target=facade
for s in [-1,1]:
    part('Garde-corps','Glazing',0,.55,s*7.32,15.5,1.08,.017)
    part('Garde-corps','Glazing',s*9.56,.55,0,.017,1.08,10.8)
    for j in range(-4,5): part('Potelet','Graphite',j*1.92,.55,s*7.32,.028,1.1,.036)
    for j in range(-3,4): part('Potelet','Graphite',s*9.56,.55,j*1.8,.036,1.1,.028)
    for t in [-1,1]:
        for j in range(12):
            a=(j+.5)*pi/24
            for name,m,y,h,d in [('Verre arrondi','Glazing',.55,1.08,.017),('Main courante','Bronze',1.112,.038,.047)]:
                o=part(name,m,s*(7.65+1.91*cos(a)),y,t*(5.4+1.91*sin(a)),d,h,.252)
                o.rotation_euler.z=-s*t*a

target=shell
part('Dalle structurelle','Chalk',0,-.186,0,19.42,.35,10.84)
part('Terrasse','Parquet',0,-.167,6.24,15.44,.35,2.48)
part('Balcon nord','Limestone',0,-.17,-6.24,15.44,.34,2.48)
for x,w in [(-4.09,3.1),(0,2.52),(4.35,3.1)]:
    part('Double vitrage','Glazing',x,1.48,-5,w,2.87,.012)
for x,w in [(-5.78,1.16),(.93,1.16),(3.85,4.63)]:
    part('Double vitrage','Glazing',x,1.38,5,w,2.71,.012)
for s in [-1,1]:
    for i in [0,1]:
        x=-2.425+s*(3.49+i*.064)
        z=5.035+i*.055
        part('Coulissant','Glazing',x,1.378,z,1.3875,2.704,.012)
        for k in [-1,1]: part('Profil coulissant','Graphite',x+k*.69375,1.378,z,.033,2.731,.048)

furniture=collection('04 | Mobilier et décoration')
load_glb(BASE/'.tools'/'furniture.glb',furniture)
slabs=collection('05 | Balcon courbe')
load_glb(ASSETS/'balcony.glb',slabs)
# Link the type floor rather than duplicating hundreds of unique meshes.
levels=collection('06 | Niveaux liés')
for c in [shell,facade,slabs,furniture]: scene.collection.children.unlink(c)
for n in range(1,15):
    for c in [shell,facade,slabs,furniture]:
        inst=bpy.data.objects.new('Étage %02d • '%n+c.name,None)
        levels.objects.link(inst)
        inst.instance_type='COLLECTION'
        inst.instance_collection=c
        inst.location.z=1.5+3.35*n
        if c==slabs:
            wave=.5+.5*cos(.91*n)
            inst.scale=(1+.044*wave,1+.065*wave,1)
            inst.location.x=.36*sin(n*.91)
        inst.empty_display_size=.14
        if c==furniture and n!=10: inst.hide_viewport=True

lighting=collection('07 | Lumières et caméras')
def place(name,data,p,look):
    obj=bpy.data.objects.new(name,data)
    lighting.objects.link(obj)
    obj.location=p
    obj.rotation_euler=(Vector(look)-Vector(p)).to_track_quat('-Z','Y').to_euler()
    return obj
world=scene.world=bpy.data.worlds.new('Ciel marin')
world.use_nodes=True
bg=world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.69,.81,1,1)
bg.inputs[1].default_value=.57
sun=bpy.data.lights.new('Soleil','SUN')
sun.energy=3.2
sun.angle=.034
sun.color=(1,.78,.56)
place('Soleil',sun,(10,-20,7),(0,0,0))
for i,(x,z,h,power,radius) in enumerate([(-2.9,2.4,2.24,95,1.65),(4.27,2.51,2.05,83,1.36),
   (0,-2.7,2.75,74,1.42),(-4.65,-2.6,2.72,83,1.8),(4.65,-2.6,2.72,83,1.8),
   (-6.61,-4.23,1.05,8,.29),(-6.61,-1.09,1.05,8,.29),(6.61,-4.23,1.05,8,.29),(6.61,-1.09,1.05,8,.29)]):
    area=bpy.data.lights.new('Source %02d'%i,'AREA')
    area.energy=power
    area.color=(1,.68,.43)
    area.shape='DISK'
    area.size=radius
    place(area.name,area,(x,-z,h+35),(x,-z,35))
for name,p,look,lens in [('Extérieur',(-47,-94,38),(0,0,23),31),
    ('Terrasse',(-4.27,-6.97,36.49),(-2.4,-2.4,36.16),20),
    ('Suite',(-3.25,1.45,36.49),(-6.4,2.66,36.2),19),
    ('Cuisine',(1.52,-4.27,36.49),(5.1,-2.18,36.25),20),
    ('Salle de bain',(0,1.24,36.49),(0,4,36),17),
    ('Salon',(-2.98,-4.59,36.49),(-2.86,-.4,36.08),18)]:
    cam=bpy.data.cameras.new(name)
    cam.lens=lens
    scene.camera=place(name,cam,p,look)
# A separate scene exposes the linked type floor for direct mesh editing.
scene.name='Résidence'
studio=bpy.data.scenes.new('Étage type • édition')
for c in [shell,facade,slabs,furniture]: studio.collection.children.link(c)
studio.world=world
studio.unit_settings.system='METRIC'
# Surrounding waterfront, visible through the rear windows.
water=bpy.data.materials.new('Marina')
water.use_nodes=True
mats['Marina']=water
bs=water.node_tree.nodes.get('Principled BSDF')
bs.inputs['Base Color'].default_value=(.008,.135,.172,1)
bs.inputs['Roughness'].default_value=.24
noise=water.node_tree.nodes.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value=620
waves=water.node_tree.nodes.new('ShaderNodeBump')
waves.inputs['Strength'].default_value=.3
waves.inputs['Distance'].default_value=.075
water.node_tree.links.new(noise.outputs[0],waves.inputs['Height'])
water.node_tree.links.new(waves.outputs[0],bs.inputs['Normal'])
# Use the same cylindrical mapping at the waterline as the distant sky.
verts,faces,st=[],[],[]
for i in range(161):
    a=-pi+i*pi/80
    for j in range(26):
        radius=1+223*j/25
        verts.append((radius*sin(a),radius*cos(a),0))
        st.append((a/1.7+.2,.02+.305*radius/224))
        k=len(verts)-1
        if i and j: faces.append((k-27,k-1,k,k-26))
mesh=bpy.data.meshes.new('Eau')
mesh.from_pydata(verts,[],faces)
uv=mesh.uv_layers.new()
for loop in mesh.loops: uv.data[loop.index].uv=st[loop.vertex_index]
mesh.materials.append(water)
landscape.objects.link(bpy.data.objects.new('Marina',mesh))
texture(water,'marina',bs.inputs['Emission Color'])
bs.inputs['Emission Strength'].default_value=.66
bs.inputs['Base Color'].default_value=(.004,.031,.042,1)
bs.inputs['Specular IOR Level'].default_value=.11
noise.inputs['Scale'].default_value=970
waves.inputs['Strength'].default_value=.6
# Curved background skydome with the same horizontal projection as the viewer.
sky=bpy.data.materials.new('Horizon')
sky.use_nodes=True
nodes=sky.node_tree.nodes
emit=nodes.new('ShaderNodeEmission')
texture(sky,'marina',emit.inputs[0])
sky.node_tree.links.new(emit.outputs[0],nodes.get('Material Output').inputs[0])
verts=[]
faces=[]
for i in range(161):
    a=-pi+i*pi/80
    for h in [-125,265]:
        verts.append((224*sin(a),224*cos(a),h+35))
    if i: faces.append((2*i-2,2*i-1,2*i+1,2*i))
mesh=bpy.data.meshes.new('Horizon')
mesh.from_pydata(verts,[],faces)
uv=mesh.uv_layers.new()
for loop in mesh.loops:
    k=loop.vertex_index
    uv.data[loop.index].uv=((-pi+(k//2)*pi/80)/1.7+.2,.5+(265 if k%2 else -125)*1.12/224)
mesh.materials.append(sky)
horizon=bpy.data.objects.new('Horizon',mesh)
base.objects.link(horizon)
horizon.visible_shadow=horizon.visible_diffuse=False
horizon.display_type='WIRE'
for image in bpy.data.images:
    if image.source=='FILE' and not image.packed_file:
        image.pack()
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.shading.color_type='MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(BASE/'architecture'/'Solena.blend'),compress=True)
