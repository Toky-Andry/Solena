"""Build the media console, turned stoneware and clothbound albums in metres."""
import bpy
import bmesh
from math import cos, sin, pi, tau
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
out = Path(__file__).resolve().parents[1]/'assets'


class Finish:
    def __init__(self, name):
        self.name = name
        self.vertices, self.faces, self.colors, self.uv = [], [], [], []

    def add(self, xyz, uv, color):
        self.vertices.append(xyz)
        self.uv.append(uv)
        self.colors.append((*color, 1))
        return len(self.vertices)-1

    def block(self, x, h, z, w, height, depth, tint, radius=0, angle=0):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, verts=list(bm.verts), vec=(w,depth,height))
        if radius:
            bmesh.ops.bevel(bm,geom=list(bm.edges),offset=radius,segments=2,affect='EDGES')
        bm.normal_update()
        for f in bm.faces:
            face = []
            for v in f.verts:
                a,b,c = v.co
                xyz = (x+a*cos(angle)-b*sin(angle),-z+b*cos(angle)+a*sin(angle),h+c)
                u,vv = (a+x,b-z) if abs(f.normal.z)>.6 else (a+x,c+h)
                if self.name=='Tambour':
                    # Growth lines run vertically. Adjacent reeds use different cuts.
                    u,vv = (c+h)*.62, (a+x)*1.38+.5*sin(x*68)
                face.append(self.add(xyz,(u,vv),tint))
            self.faces.append(face)
        bm.free()

    def export(self, smooth=False):
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.vertices,[],self.faces)
        coords=mesh.uv_layers.new(name='Finish')
        for loop in mesh.loops:
            coords.data[loop.index].uv=self.uv[loop.vertex_index]
        colors=mesh.color_attributes.new(name='Glaze',type='BYTE_COLOR',domain='POINT')
        for v,tint in zip(colors.data,self.colors):
            v.color=tint
        for f in mesh.polygons:
            f.use_smooth=smooth
        mesh.update()
        obj=bpy.data.objects.new(self.name,mesh)
        bpy.context.collection.objects.link(obj)


walnut, brass = Finish('Tambour'), Finish('Handles')
for side in (-1,1):
    # Two reeded doors flank the pair of bookmatched inner doors.
    for i in range(28):
        x=-2.9+side*(.97+i*.034)
        grain=.74+.15*sin(x*29)
        walnut.block(x,.48,.323,.031,.211,.026,(grain,grain,grain),.006)
    walnut.block(-2.9+side*.48,.48,.321,.943,.211,.018,(.86,.77,.73),.004)
    for x in (-2.9+side*.072,-2.9+side*1.023):
        for y in (.432,.528):
            brass.block(x,y,.344,.014,.013,.033,(.67,.48,.23))
        brass.block(x,.48,.362,.016,.129,.015,(1,.73,.4),.004)
walnut.export()
brass.export()

# Radius and height of the foot, shoulder, rolled lip and return into the vessel.
profile=[(.067,.002),(.077,.004),(.078,.011),(.075,.015),(.082,.021),
         (.104,.047),(.121,.083),(.129,.123),(.131,.167),(.127,.203),
         (.116,.234),(.101,.259),(.083,.278),(.071,.294),(.068,.312),
         (.069,.331),(.072,.337),(.072,.342),(.069,.345),(.062,.345),
         (.06,.34),(.059,.314),(.057,.25),(.001,.235)]
for name,x,h,z,s,flutes,tint in [
        ('Clay',-2.66,.483,2.48,1,24,(.39,.174,.088)),
        ('Ink',-1.34,.624,.07,1.305,20,(.045,.055,.062)),
        ('Sand',-1.67,.624,.06,.729,12,(.89,.716,.485))]:
    pot=Finish(name)
    steps=flutes*5
    for j,(radius,y) in enumerate(profile):
        for i in range(steps+1):
            u=i/steps
            a=u*tau+pi
            flute=cos(a*flutes+.41*y)
            relief=max(0,sin((y-.019)*pi/.28)) if 5<=j<=13 else 0
            r=s*(radius+relief*(flute*.0028+.0013*sin(3*a+9*y)))
            shade=(.92+.08*flute*relief)*(.38 if j<3 else .12 if j>19 else 1.)
            c=(.82,.53,.24) if j in (17,18) else tint
            k=pot.add((x+r*cos(a),-z+r*sin(a),h+s*y),(u,y*2.8),[v*shade for v in c])
            if i and j:
                pot.faces.append((k-steps-2,k-steps-1,k,k-1))
    pot.export(True)

albums=Finish('Albums')
for w,d,h,thickness,angle,c in [
    (.405,.278,.513,.056,.26,(.031,.086,.079)),
    (.369,.268,.5595,.037,.12,(.31,.127,.044))]:
    def book(a,b,y,width,depth,height,color):
        x=-3.11+a*cos(angle)+b*sin(angle)
        z=2.22-a*sin(angle)+b*cos(angle)
        albums.block(x,h+y,z,width,height,depth,color,min(.0016,height*.35),angle)
    book(0,0,0,w-.013,d-.012,thickness-.007,(.57,.491,.378))
    for sign in (-1,1):
        book(0,0,sign*(thickness/2-.002),w,d,.004,c)
    book(-w/2+.003,0,0,.007,d,thickness,c)
    for b in (-.104,.104):
        book(0,b,thickness*.5,.30,.002,.001,(.93,.68,.31))
    for j in range(5):
        book(-.05,.009*j-.024,thickness*.5,.132-.007*j,.003,.001,(.9,.71,.4))
albums.export()
bpy.ops.export_scene.gltf(filepath=str(out/'joinery.glb'),export_format='GLB',
                          export_materials='NONE',export_vertex_color='ACTIVE',export_yup=True)
