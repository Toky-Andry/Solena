"""An olive tree and a patch of mown grass. Metres, local Z up.
The repeated leafy shoots share a single mesh in the GLB and WebGL.
"""
import bpy
from random import Random
from math import sin,cos,pi,tau
from mathutils import Vector
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
rng=Random(1027)
Z=Vector((0,0,1))
def radial(a):
    return Vector((cos(a),sin(a),0))

class Mesh:
    def __init__(self):
        self.verts,self.polys,self.uv,self.colors=[],[],[],[]
    def vertex(self,p,uv,color):
        self.verts.append(p)
        self.uv.append(uv)
        self.colors.extend((*color,1))
        return len(self.verts)-1
    def emit(self,name):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts,[],self.polys)
        layer=mesh.uv_layers.new()
        for loop in mesh.loops:
            layer.data[loop.index].uv=self.uv[loop.vertex_index]
        attr=mesh.color_attributes.new(name="Tint",type='FLOAT_COLOR',domain='POINT')
        attr.data.foreach_set("color",self.colors)
        mesh.color_attributes.active_color=attr
        for p in mesh.polygons:
            p.use_smooth=True
        return mesh
    def limb(self,points,radii,segments):
        # The grain follows the centreline. Depressions in old bark stay
        # dark even on the side lit by the sun.
        length=0
        across=(points[-1]-points[0]).normalized().cross(Vector((1,0,0))).normalized()
        for j,(p,r) in enumerate(zip(points,radii)):
            direction=(points[min(j+1,len(points)-1)]-points[max(0,j-1)]).normalized()
            side=direction.cross(across).normalized()
            across=side.cross(direction).normalized()
            if j:
                length+=(p-points[j-1]).length
            for m in range(segments+1):
                u=m/segments
                a=u*tau
                ridge=sin(a*5+.38*j)+.66*cos(a*7-.42*j)
                v=p+(across*cos(a)+side*sin(a))*r*(1+.115*ridge)
                l=(.75+.16*ridge)*(.65+.35*min(1,p.z/.8))
                k=self.vertex(v,(u*max(.3,radii[0]*4.5),length*.7),(l*1.07,l,l*.86))
                if m and j:
                    b=k-segments-1
                    self.polys.append((b-1,b,k,k-1))
    def leaf(self,root,axis,side,color,fold):
        mid=root+axis*.47
        n=self.vertex(root,(.5,0),color*.54)
        self.vertex(mid+side,(1,.47),color*.87)
        self.vertex(mid+fold,(.5,.47),color*1.07)
        self.vertex(mid-side,(0,.47),color*.92)
        self.vertex(root+axis,(.5,1),color*1.18)
        self.polys.extend([(n,n+2,n+1),(n,n+3,n+2),(n+2,n+4,n+1),(n+3,n+4,n+2)])

def place(mesh,name):
    o=bpy.data.objects.new(name,mesh)
    bpy.context.scene.collection.objects.link(o)
    return o

# Curved pairs of lanceolate leaves, mounted on four young branches.
shoot=Mesh()
for j in range(7):
    a=j*2.4
    v=radial(a)
    tip=v*rng.uniform(.16,.46)+Z*rng.uniform(.31,.69)
    # Midrib runs through every pair of leaves, including the outer shoots.
    for step in range(4):
        f=step/3
        mid=tip*f+v*(.062*sin(.28*(f-.11)/.072))
        if step==0:
            mid=Vector((0,0,0))
        w=radial(a+pi/2)*(.006-.003*f)
        n=shoot.vertex(mid-w,(0,f),(.106,.083,.052))
        shoot.vertex(mid+w,(1,f),(.126,.102,.071))
        if step:
            shoot.polys.append((n-2,n-1,n+1,n))
    for k in range(12):
        root=tip*(.11+.072*k)+v*(.062*sin(.28*k))
        for side in (-1,1):
            b=a+side*(1.36+.59*sin(3.77*k))+rng.uniform(-.26,.26)
            length=rng.uniform(.097,.167)
            axis=(radial(b)+Z*rng.uniform(-.52,.86))*length
            blade=radial(b+pi/2)*(.146*length)+Z*rng.uniform(-.012,.012)
            age=rng.random()
            hue=Vector((.10+.13*age,.172+.121*age,.054+.079*age))
            shoot.leaf(root,axis,blade,hue*(.53+.052*k),Z*.009)
sprig=shoot.emit("Rameau d'olivier")

wood=Mesh()
centre=Vector((.14,.12,1.43))
wood.limb([Vector((0,0,-.16)),Vector((-.08,.04,.34)),Vector((.04,0,.87)),centre],
          [.46,.312,.261,.269],22)
for j in range(9):
    v=radial(j*2.4)
    wood.limb([Vector((-.07,.04,.38)),v*.41+Z*.11,v*.81-Z*.04],[.17,.11,.016],7)
for i in range(8):
    a=i*2.4
    v=radial(a)
    turn=radial(a+pi/2)
    bend=centre+v*rng.uniform(.32,.7)+turn*.21+Z*rng.uniform(.38,.98)
    end=centre+v*rng.uniform(.84,1.45)+Z*(1.53+.97*sin(a*2.36))
    wood.limb([centre-Z*.22,bend,end],[.185,.118,.066],10)
    for j in range(6):
        b=a+(j-2.5)*.37
        start=bend.lerp(end,.16*j)
        fork=start+radial(b)*rng.uniform(.39,.86)+Z*rng.uniform(.1,.69)
        tip=fork+radial(b+.36*sin(j))*rng.uniform(.33,.76)+Z*rng.uniform(.21,.81)
        wood.limb([start,fork,tip],[.072,.042,.018],6)
        for k in range(5):
            c=b+k*2.4
            p=fork.lerp(tip,.32+.16*k)+radial(c)*rng.uniform(.16,.47)+Z*rng.uniform(.02,.38)
            wood.limb([fork.lerp(tip,.42),p],[.024,.005],4)
            obj=place(sprig,'Olea')
            obj.location=p
            obj.rotation_euler=(rng.uniform(-.44,.46),rng.uniform(.12,1.38),c)
            obj.scale*=rng.uniform(.76,1.29)
place(wood.emit('Olivier'),'Tronc')

# Sparse curved grass tips blend with the continuous PBR base lawn.
turf=Mesh()
for i in range(86):
    root=Vector((rng.random()-.5,rng.random()-.5,-.002))
    a=rng.uniform(-.68,.68)
    w=radial(a+pi/2)*rng.uniform(.0035,.009)
    h=rng.uniform(.019,.063)
    tone=Vector((.125,.219,.046))*rng.uniform(.65,1.22)
    n=turf.vertex(root-w,(0,0),tone*.42)
    turf.vertex(root+w,(1,0),tone*.53)
    turf.vertex(root+radial(a)*h*.54+Z*h,(.5,1),tone*1.36)
    turf.polys.append((n,n+1,n+2))
place(turf.emit('Gazon'),'Gazon')
bpy.ops.export_scene.gltf(filepath=str(Path.cwd()/'assets'/'olea.glb'),
    export_format='GLB',export_materials='NONE',export_vertex_color='ACTIVE',
    export_yup=True,export_texcoords=True)
