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

def shader_builder(tree):
    def add(node,x,y):
        n=tree.nodes.new('ShaderNode'+node)
        n.location=(x,y)
        return n
    return add,tree.links.new

def canopy_finish(name,green,amber):
    # glTF imports each instanced species as children sharing one material.
    # Keep the original leaf cutout on the final shader, including the haze.
    tree=bpy.data.objects[name].children[0].active_material.node_tree
    add,connect=shader_builder(tree)
    bs=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
    tex=bs.inputs['Base Color'].links[0].from_socket
    alpha=bs.inputs['Alpha'].links[0].from_socket
    tree.links.remove(bs.inputs['Alpha'].links[0])
    bs.inputs['Alpha'].default_value=1
    bs.inputs['Specular IOR Level'].default_value=.16
    info=add('ObjectInfo',0,650)
    tint=add('MixRGB',220,650)
    tint.inputs[1].default_value=(*green,1)
    tint.inputs[2].default_value=(*amber,1)
    connect(info.outputs['Random'],tint.inputs[0])
    leaf=add('MixRGB',440,450)
    leaf.blend_type='MULTIPLY'
    leaf.inputs[0].default_value=1
    connect(tex,leaf.inputs[1])
    connect(tint.outputs[0],leaf.inputs[2])
    bs.location=(690,0)
    connect(leaf.outputs[0],bs.inputs['Base Color'])
    back=add('BsdfTranslucent',690,320)
    connect(leaf.outputs[0],back.inputs[0])
    scattering=add('MixShader',980,230)
    scattering.inputs[0].default_value=.27
    connect(bs.outputs[0],scattering.inputs[1])
    connect(back.outputs[0],scattering.inputs[2])
    mist=forest_air(tree,scattering.outputs[0])
    clear=add('BsdfTransparent',1220,360)
    mask=add('MixShader',1460,170)
    connect(alpha,mask.inputs[0])
    connect(clear.outputs[0],mask.inputs[1])
    connect(mist,mask.inputs[2])
    out=next(n for n in tree.nodes if n.type=='OUTPUT_MATERIAL')
    out.location=(1700,170)
    connect(mask.outputs[0],out.inputs[0])

def forest_air(tree,surface):
    # Match the web atmosphere without adding blue light to bounced rays.
    add,connect=shader_builder(tree)
    rays=add('LightPath',490,-720)
    depth=add('MapRange',760,-720)
    connect(rays.outputs['Ray Length'],depth.inputs[0])
    depth.inputs[1].default_value=54
    depth.inputs[2].default_value=260
    depth.inputs[4].default_value=.255
    depth.interpolation_type='SMOOTHSTEP'
    air=add('Math',995,-620)
    air.operation='MULTIPLY'
    connect(depth.outputs[0],air.inputs[0])
    connect(rays.outputs['Is Camera Ray'],air.inputs[1])
    sky=add('Emission',997,-280)
    sky.inputs[0].default_value=(.091,.126,.138,1)
    mist=add('MixShader',1220,90)
    connect(air.outputs[0],mist.inputs[0])
    connect(surface,mist.inputs[1])
    connect(sky.outputs[0],mist.inputs[2])
    return mist.outputs[0]

for bark in {bpy.data.objects['timber'+str(i)].children[0].active_material for i in range(4)}:
    tree=bark.node_tree
    output=next(n for n in tree.nodes if n.type=='OUTPUT_MATERIAL')
    output.location=(1480,90)
    tree.links.new(forest_air(tree,output.inputs[0].links[0].from_socket),output.inputs[0])

for i in range(3):
    canopy_finish('crown'+str(i),(.72,1.17,1.35),(1.52,1.32,.86))
canopy_finish('crown3',(.61,.87,.98),(1.10,1.14,.81))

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

# Support the linked stone returns with the same lift shaft as the tour.
part('Tour des ascenseurs','Travertine',-10.18,(roof+.39)*.5,2.55,5.06,roof+.39,7.09)
for i in range(-10,11):
    part('Claustra ouest','Oak',-12.79,roof*.5,2.55+i*.33,.14,roof-1.46,.064)
for s in (-1,1):
    for i in range(9):
        part('Lame de service','Oak',-10.97+i*.32,roof*.5,2.55+s*3.67,.086,roof-1.42,.21)
for n in range(1,16):
    part('Joint ouest','Bronze',-12.82,1.5+3.35*n,2.55,.22,.145,7.47)
part('Couvertine','Silk',-10.05,roof+.39,2.55,5.86,.27,7.58)

target=facade
for s in [-1,1]:
    for j in range(-3,4):
        part('Spot terrasse','Ribbon',j*2.44,2.898,s*6.12,.115,.011,.115)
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
# Decode the same six-stop log radiance as the WebGL panorama. The
# original alps.webp is already packed into the project, with no sun disc.
def daylight_radiance(tree,source):
    nodes=tree.nodes
    split=nodes.new('ShaderNodeSeparateXYZ')
    tree.links.new(source,split.inputs[0])
    out=nodes.new('ShaderNodeCombineXYZ')
    for channel in range(3):
        power=nodes.new('ShaderNodeMath')
        power.operation='POWER'
        power.inputs[0].default_value=64
        tree.links.new(split.outputs[channel],power.inputs[1])
        linear=nodes.new('ShaderNodeMath')
        linear.operation='MULTIPLY_ADD'
        linear.inputs[1].default_value=.079
        linear.inputs[2].default_value=-.079
        tree.links.new(power.outputs[0],linear.inputs[0])
        tree.links.new(linear.outputs[0],out.inputs[channel])
        power.location=(-470,-155*channel)
        linear.location=(-300,-155*channel)
    split.location=(-660,0)
    out.location=(-125,0)
    return out.outputs[0]

world=scene.world=bpy.data.worlds.new('Domaine des Collines | HDR')
world.use_nodes=True
bg=world.node_tree.nodes.get('Background')
environment=world.node_tree.nodes.new('ShaderNodeTexEnvironment')
environment.image=bpy.data.images.load(str(ASSETS/'alps.webp'),check_existing=True)
environment.image.colorspace_settings.name='Non-Color'
environment.texture_mapping.rotation[2]=.296*2*pi
environment.location=(-965,100)
world.node_tree.links.new(daylight_radiance(world.node_tree,environment.outputs[0]),bg.inputs[0])
bg.inputs[1].default_value=1.
world['panorama']='alps'
sun=bpy.data.lights.new('Soleil','SUN')
sun.energy=3.2
sun.angle=.034
sun.color=(1,.78,.56)
place('Soleil',sun,(-10.52,-8.04,14.98),(0,0,0))
for i,(x,z,h,power,radius) in enumerate([(-2.9,2.4,2.24,95,1.65),(4.27,2.51,2.05,83,1.36),
   (0,-2.7,2.75,74,1.42),(-4.65,-2.6,2.72,83,1.8),(4.65,-2.6,2.72,83,1.8),
   (-6.61,-4.23,1.05,8,.29),(-6.61,-1.09,1.05,8,.29),(6.61,-4.23,1.05,8,.29),(6.61,-1.09,1.05,8,.29)]):
    area=bpy.data.lights.new('Source %02d'%i,'AREA')
    area.energy=power
    area.color=(1,.68,.43)
    area.shape='DISK'
    area.size=radius
    place(area.name,area,(x,-z,h+35),(x,-z,35))
# Discreet courtyard lighting in the editable scene. Isolate it from the
# apartment bake, which only renders collection 07.
for sign in (-1,1):
    for x,h in [(5.22,3.0),(12.08,2.65)]:
        lamp=bpy.data.lights.new('Lanterne du parvis','POINT')
        lamp.energy=18
        lamp.color=(1,.59,.28)
        lamp.shadow_soft_size=.18
        obj=bpy.data.objects.new(lamp.name,lamp)
        base.objects.link(obj)
        obj.location=(sign*x,-30.14,h)
for name,p,look,lens in [('Extérieur',(-47,-94,38),(0,0,23),31),
    ('Parvis',(-10.02,-28.63,2.28),(-2.45,-22.08,3.07),20),
    ('Jardin haut',(-19,-40,8.4),(-1,-16,3.5),26),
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
# Rays can cross many overlapping leaf cutouts at the edge of the forest.
scene.cycles.transparent_max_bounces=96
# Curved background skydome with the same horizontal projection as the viewer.
sky=bpy.data.materials.new('Horizon')
sky.use_nodes=True
nodes=sky.node_tree.nodes
emit=nodes.new('ShaderNodeEmission')
texture(sky,'alps',emit.inputs[0],True)
image=next(node for node in nodes if node.type=='TEX_IMAGE')
image.extension='REPEAT'
image.location=(-965,100)
sky.node_tree.links.new(daylight_radiance(sky.node_tree,image.outputs[0]),emit.inputs[0])
from math import atan2,tanh
sky.node_tree.links.new(emit.outputs[0],nodes.get('Material Output').inputs[0])
verts=[]
faces=[]
for i in range(161):
    a=-pi+i*pi/80
    for j in range(41):
        h=(j-15)*15
        verts.append((330*sin(a),330*cos(a),h+35))
        k=len(verts)-1
        if i and j: faces.append((k-42,k-41,k,k-1))
mesh=bpy.data.meshes.new('Horizon')
mesh.from_pydata(verts,[],faces)
uv=mesh.uv_layers.new()
for loop in mesh.loops:
    k=loop.vertex_index
    elev=atan2(verts[k][2]-35,330)
    uv.data[loop.index].uv=(.954+(k//41)/160-.5,.56+.27*elev+.081*tanh(4.4*elev))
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
bpy.ops.wm.save_as_mainfile(filepath=str(BASE/'architecture'/'ClickHouse.blend'),compress=True)
