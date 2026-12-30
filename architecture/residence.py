"""ClickHouse, metres. Web (x, height, depth) maps to Blender (x, -depth, height)."""
import bpy, bmesh, json, math, sys
from pathlib import Path
from math import pi, sin, cos
from mathutils import Vector
BASE=Path(__file__).resolve().parents[1]
ASSETS=BASE/'assets'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.render.engine='CYCLES'
scene.cycles.samples=48
scene.cycles.use_denoising=True
scene.cycles.max_bounces=7
scene.cycles.diffuse_bounces=4
scene.render.resolution_x=1600
scene.render.resolution_y=1000
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
bpy.context.preferences.filepaths.save_version=0

def collection(name):
    c=bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c

shell=collection('01 | Appartement type')
facade=collection('02 | Façade et garde-corps')
base=collection('03 | Socle, hall et toiture')
mats={}
for key,rgb,rough,metal in [
 ('Chalk',(.83,.76,.65),.8,0),('Limestone',(.74,.63,.48),.54,0),
 ('Vein',(.87,.82,.77),.23,0),('Travertine',(.77,.69,.56),.33,0),
 ('Parquet',(.45,.23,.105),.43,0),('Oak',(.25,.125,.06),.48,0),
 ('Graphite',(.026,.021,.017),.32,.58),('Bronze',(.74,.438,.17),.27,.78),
 ('Reveal',(.074,.05,.034),.66,0),('Silk',(.94,.86,.72),.34,0),
 ('Ribbon',(1,.72,.39),.42,0),('Glazing',(.51,.71,.78),.07,0)]:
    m=bpy.data.materials.new(key)
    m.diffuse_color=(*rgb,1)
    m.metallic=metal
    m.roughness=rough
    mats[key]=m

# Each piece has a separate local origin so its dimensions can be edited.
# Project finish UVs in metres, independent of the lightmap.
target=shell
colliders=[]
def part(label,finish,x,y,z,w,h,d,r=0,collision=False):
    bm=bmesh.new()
    bmesh.ops.create_cube(bm,size=1)
    bmesh.ops.scale(bm,vec=(w,d,h),verts=list(bm.verts))
    if r:
        bmesh.ops.bevel(bm,geom=list(bm.edges),offset=min(r,.45*min(w,h,d)),
                        segments=2 if r>.006 else 1,affect='EDGES',profile=.5)
    bm.normal_update()
    layer=bm.loops.layers.uv.new('Finish')
    for f in bm.faces:
        axis=max(range(3),key=lambda k:abs(f.normal[k]))
        for loop in f.loops:
            a,b,c=loop.vert.co
            u,v=((b-z,c+y),(a+x,c+y),(a+x,b-z))[axis]
            if finish=='Parquet':
                u,v=(u*.38+z*1.7,v*.72+x*.27)
            elif finish=='Oak':
                u,v=v*.37,u*.56
            elif finish=='Vein':
                u,v=u*.32,v*.32
            else:
                u,v=u*.41,v*.41
            loop[layer].uv=(u,v)
    mesh=bpy.data.meshes.new(label)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mats[finish])
    obj=bpy.data.objects.new(label,mesh)
    target.objects.link(obj)
    obj.location=(x,-z,y)
    if collision: colliders.append([x,z,w,d])
    return obj

def wall(name,m,x,z,w,d):
    part(name,m,x,1.5,z,w,3,d,.004,True)
    for sign in (-1,1):
        horizontal=w>d
        sx=x if horizontal else x+sign*(w/2+.009)
        sz=z+sign*(d/2+.009) if horizontal else z
        for finish,h,y in [('Oak',.086,.057),('Bronze',.004,.102)]:
            part('Plinthe '+name,finish,sx,y,sz,w if horizontal else .018,h,.018 if horizontal else d,.0015)

# Floor build-up. Large slabs in the living spaces, staggered timber in both suites.
part('Chape','Reveal',0,-.026,0,14.8,.065,10)
def paving(x0,x1,z0,z1,n,m,material):
    w,d=(x1-x0)/n,(z1-z0)/m
    for i in range(n):
        for j in range(m):
            part('Dalle '+material,material,x0+(i+.5)*w,.0098,z0+(j+.5)*d,w-.003,.006,d-.003,.001)
paving(-7.4,7.4,-.27,5,10,4,'Vein')
paving(-1.94,2,-5,-.27,4,5,'Travertine')
for x0,x1 in [(-7.4,-1.94),(2,7.4)]:
    for row in range(20):
        x=x0-(row%3)*.69
        while x<x1:
            a,b=max(x,x0),min(x+2.07,x1)
            if b-a>.004:
                part('Lame de parquet','Parquet',(a+b)/2,.0098,-5+(row+.5)*.2365,b-a-.0018,.006,.235,.0007)
            x+=2.07

for x in [-7.41,7.41]: wall('Pignon','Limestone',x,0,.16,10)
for x in [-1.93,2]: wall('Cloison','Oak',x,-2.66,.16,4.75)
for l,r in [(-7.4,-6.55),(-5.05,-.75),(.75,2.5),(4,7.4)]:
    wall('Distribution','Oak' if l==-5.05 else 'Limestone',(l+r)/2,-.27,r-l,.18)
for x in [-5.8,0,3.25]:
    part('Linteau','Chalk',x,2.775,-.27,1.5,.45,.18)
    part('Seuil','Bronze',x,.015,-.27,1.42,.005,.058,.002)
    for side in [-1,1]:
        part('Huisserie','Oak',x+.72*side,1.27,-.27,.073,2.54,.242,.006)
        for face in [-1,1]:
            part('Chambranle','Oak',x+side*.757,1.29,-.27+.127*face,.095,2.58,.032,.005)
            part('Filet vertical','Bronze',x+side*.731,1.27,-.27+.145*face,.007,2.54,.005,.001)
        part('Traverse','Oak',x,2.565,-.27+.127*side,1.61,.068,.032,.005)
        part('Filet horizontal','Bronze',x,2.538,-.27+.145*side,1.47,.007,.005,.001)
    part('Sous-face','Oak',x,2.515,-.27,1.5,.046,.24,.005)

for x,w in [(-6.8,1.2),(6.7,1.4)]: wall('Retour terrasse','Oak',x,5,w,.13)
for x,w in [(-6.52,1.77),(-2.24,.61),(-1.58,.65),(1.73,.94),(2.5,.6),(6.65,1.5)]:
    wall('Trumeau','Travertine',x,-5,w,.16)
for x,w in [(-4.09,3.1),(0,2.52),(4.35,3.1)]:
    for i in [-1,0,1]:
        part('Montant','Graphite',x+i*w/2,1.48,-5,.044,2.96,.086,.004)
        part('Parclose','Bronze',x+i*w/2,1.48,-4.954,.011,2.96,.009,.002)
    for y in [.05,2.92]:
        part('Dormant','Graphite',x,y,-5,w,.08,.124,.003)
    part('Appui','Vein',x,.055,-4.913,w,.074,.104,.004)
for x in [-6.4,1.52,6.22]: part('Montant terrasse','Graphite',x,1.5,5,.09,3,.18,.004,True)
for x in [-6.86,6.86,-5.78,.93]:
    w=.86 if abs(x)>6 else 1.16
    colliders.append([x,5,w,.025])
    for sign in [-1,1]: part('Baie','Graphite',x+sign*w/2,1.38,5,.064,2.75,.087,.003)
for i in range(3): part('Rail','Graphite',0,.023,4.93+.072*i,14.8,.018,.024,.003)
part('Linteau terrasse','Graphite',0,2.8,5,14.8,.15,.22,.004)
part('Corniche terrasse','Oak',0,2.85,5.43,14.8,.15,.75,.008)
part('Ruban terrasse','Ribbon',0,2.768,5.7,14.7,.01,.026)
part('Seuil terrasse','Bronze',0,.016,5,14.8,.012,.14)
part('Plafond','Chalk',0,2.99,0,15,.04,10)
part('Plafond terrasse','Oak',0,2.96,6.25,15,.065,2.5)
for j in range(8): part('Joint terrasse','Graphite',0,2.92,5.05+j*.33,15,.015,.015)

for room,x,z,w,d in [('Séjour',-2.94,2.35,7.9,4.5),('Cuisine',4.54,2.35,5,4.5),
                     ('Suite',-4.65,-2.6,4.9,4),('Bain',0,-2.6,3.4,4),('Chambre',4.7,-2.6,4.85,4)]:
    part('Faux plafond '+room,'Chalk',x,2.958,z,w,.057,d,.007)
    for sign in [-1,1]:
        for m,h,y,off,t in [('Ribbon',.018,2.946,.027,.046),('Chalk',.09,2.923,.105,.105),('Bronze',.005,2.877,.071,.009)]:
            part('Gorge '+room,m,x,y,z+sign*(d/2+off),w+.12,h,t,.002)
            part('Gorge '+room,m,x+sign*(w/2+off),y,z,t,h,d+.12,.002)

def export(group,name):
    if '--exterior-only' in sys.argv and name=='architecture': return
    if 'assemble' in sys.argv or ('--facade-only' in sys.argv and name!='facade'): return
    bpy.ops.object.select_all(action='DESELECT')
    for o in group.objects: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(ASSETS/(name+'.glb')),export_format='GLB',use_selection=True,export_yup=True)
export(shell,'architecture')
if not any(a in sys.argv for a in ('assemble','--facade-only','--exterior-only')): (BASE/'architecture'/'colliders.json').write_text(json.dumps(colliders,indent=1)+'\n')

target=facade
for sign in (-1,1):
    for i in range(14):
        x=sign*(7.82+.16*sin(i*.38))
        part('Brise soleil','Oak',x,1.49,sign*(2.08+i*.182),.31,2.98,.057,.007).rotation_euler.z=.28
        part('Liseré','Bronze',x+sign*.15,1.49,sign*(2.08+i*.182)-sign*.042,.021,2.98,.035,.004)
    # The screen is held off the window wall by two continuous bronze rails.
    for h in (.115,2.856):
        part('Ancrage de claustra','Bronze',sign*7.765,h,sign*3.26,.21,.064,2.68,.004)
    # Recessed spandrels, reveal and glazing beads on either face.
    part('Bandeau en retrait','Oak',0,2.874,sign*5.115,15.08,.213,.119,.009)
    part('Parclose haute','Bronze',0,2.768,sign*5.169,15.09,.024,.064,.004)
    part('Profil de seuil','Bronze',0,.044,sign*5.149,15.11,.061,.054,.003)
    for z in [-4.7,4.7]:
        part('Pilier','Silk',sign*7.65,1.5,z,.36,3,.36,.042)
        part('Joint pilier','Bronze',sign*7.835,1.5,z,.014,3,.04,.003)
        # Slender corner returns catch raking sun at grazing angles.
        for side in (-1,1):
            part('Retour rainuré','Oak',sign*7.821,1.5,z+side*.111,.051,2.97,.072,.006)
    for j in range(-4,5):
        part('Sabot','Bronze',1.92*j,.094,sign*7.32,.085,.166,.09,.006)
    part('Lisse','Bronze',0,1.126,sign*7.32,15.5,.012,.061,.004)
    part('Lisse latérale','Bronze',sign*9.56,1.126,0,.063,.012,10.8,.003)
    for j in range(-3,4):
        part('Sabot latéral','Bronze',sign*9.56,.094,1.8*j,.09,.166,.085)
    # Return the shoe around the curved glass with tangent sections.
    for side in (-1,1):
        for j in range(12):
            a=(j+.5)*pi/24
            x,z=sign*(7.65+1.9*cos(a)),side*(5.4+1.9*sin(a))
            shoe=part('Rail cintré','Bronze',x,.046,z,.078,.084,.252)
            shoe.rotation_euler.z=-sign*side*a
        for j in (1,2):
            a=j*pi/6
            x,z=sign*(7.65+1.9*cos(a)),side*(5.4+1.9*sin(a))
            post=part('Pince courbe','Bronze',x,.56,z,.045,1.082,.032)
            post.rotation_euler.z=-sign*side*a
    # Set the light trim *below* the timber ceiling (bottom at 2.9275 m).
    for j in range(-3,4):
        x=j*2.44
        part('Cadre encastré','Bronze',x,2.919,sign*6.12,.191,.026,.191,.004)
        part('Réflecteur','Oak',x,2.904,sign*6.12,.15,.008,.15)

    # Fluted stone bookends wrap the west lift bank, outside its doors.
    # The bank is centred at (-10.05, 2.55), rotated 90 degrees in the tour.
    z=2.55+sign*3.532
    part('Chaînage ouest','Silk',-12.765,1.67,z,.53,3.16,.47,.024)
    part('Tableau ouest','Silk',-12.07,1.67,z+sign*.137,.88,3.16,.198,.012)
    # Horizontal beds and alternating returns on the two limestone piers.
    for j in range(1,5):
        h=.09+.632*j
        part('Lit de pierre','Bronze',-13.033,h,z,.012,.012,.474)
        part('Lit de pierre','Bronze',-12.325,h,z+sign*.24,1.393,.012,.012)
    for j in range(4):
        part('Cannelure','Bronze',-12.393+j*.203,1.67,z+sign*.246,.032,3.149,.036)
    for j in (-1,1):
        part('Filet de rive','Bronze',-13.032,1.67,z+j*.135,.027,3.155,.033)
    for h in (.107,3.235):
        part('Joint creux','Bronze',-12.353,h,z,.962,.033,.486)
# Reinforce the centre of the west screen with three deep, splayed fins.
for j in (-1,0,1):
    fin=part('Aile ouest','Oak',-12.966,1.67,2.55+j*.44,.40,3.16,.12,.005)
    fin.rotation_euler.z=j*.19
    part('Nez de lame','Bronze',-13.161,1.67,2.55+j*.477,.029,3.16,.094)
export(facade,'facade')

target=base

def pier(x,z,width,depth,low,h,blocks):
    part('Âme du pilier','Reveal',x,low+h*.5,z,width-.045,h,depth-.045)
    course=h/blocks
    for j in range(blocks):
        part('Pierre de taille','Limestone',x,low+course*(j+.5),z,
             width+.009*cos(3*j+x),course-.012,depth,.005)
    part('Couvertine','Silk',x,low+h+.041,z,width+.084,.082,depth+.084,.006)

for sign in (-1,1):
    # Freestanding lanterns flanking the open drive, outside the footpath.
    for x,h in [(sign*5.22,1.96),(sign*12.08,1.61)]:
        pier(x,30.14,.74,.7,.69,h,6)
        y=.69+h+.082
        part('Socle de lanterne','Graphite',x,y+.038,30.14,.376,.076,.376,.006)
        part('Diffuseur','Ribbon',x,y+.268,30.14,.164,.394,.164,.005)
        for a in (-1,1):
            for b in (-1,1):
                part('Lanterne','Graphite',x+a*.133,y+.279,30.14+b*.133,.029,.434,.029)
        part('Chapeau','Graphite',x,y+.515,30.14,.346,.044,.346,.005)
    for i in range(39):
        part('Clôture à claire-voie','Graphite',sign*(5.68+.156*i),1.504,30.14,.068,1.452,.14)
    for y in (.812,2.18):
        part('Traverse','Graphite',sign*8.65,y,30.161,6.17,.061,.176)
    # The existing beams carry a recessed warm metal reveal. Columns
    # surround the lobby corners without narrowing the sliding doors.
    for side in (-1,1):
        pier(sign*11.09,side*8,.806,.786,.767,2.974,8)
        part('Applique','Graphite',sign*11.09,2.46,side*8.411,.16,.48,.074,.006)
        part('Verre dépoli','Ribbon',sign*11.09,2.46,side*8.455,.097,.392,.027)
    part('Bandeau de cour','Bronze',0,3.851,sign*10.89,21.58,.069,.053)
    part('Bandeau de cour','Bronze',sign*13.386,3.851,0,.052,.069,16.42)

for i in range(-6,7):
    part('Portique','Graphite',i*1.85,2.36,8,.34,3.4,.46,.036)
    for j in [-1,1]:
        part('Habillage','Bronze',i*1.85+j*.114,2.36,8.232,.027,3.38,.024,.006)
    part('Lumière','Ribbon',i*1.85,2.36,8.24,.045,3.4,.03,.004)
for sign in [-1,1]:
    for i in range(-4,5):
        part('Colonnade','Graphite',sign*10.5,2.36,i*1.9,.42,3.4,.33,.034)
        part('Éclairage','Ribbon',sign*10.725,2.36,i*1.9,.045,3.4,.07,.004)
roof=15*3.35+1.5
for i in range(24):
    part('Attique','Bronze',i*.45-5.2,roof+.61,4.53,.115,1.19,.15,.009)
for sign in [-1,1]:
    for i in range(-9,10):
        part('Claire voie','Oak',sign*6.09,roof+.61,i*.45,.29,1.2,.072,.006)
export(base,'portico')

if 'assemble' in sys.argv:
    exec((BASE/'architecture'/'assemble.py').read_text(encoding='utf-8-sig'))
