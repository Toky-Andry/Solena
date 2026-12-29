"""Two metre-scale, wind-ready mid-distance trees, built in Blender.
The UVs on the folded sprays select a leafy patch of the Cycles crown atlas.
Run from the project root with blender -b --python architecture/orchard.py.
"""
import bpy
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi,sqrt
from random import Random

bpy.ops.wm.read_factory_settings(use_empty=True)
Z=Vector((0,0,1))

class Mesh:
    def __init__(self):
        self.points=[]
        self.faces=[]
        self.coords=[]
    def add(self,p,u,v):
        self.points.append(p)
        self.coords.append((u,v))
        return len(self.points)-1
    def branch(self,a,b,r,s,n=4):
        direction=(b-a).normalized()
        front=direction.cross(Vector((1,0,0))).normalized()
        side=direction.cross(front)
        for i in range(n+1):
            angle=i*2*pi/n
            normal=front*cos(angle)+side*sin(angle)
            k=self.add(a+r*normal,i/n,a.z*.41)
            self.add(b+s*normal,i/n,b.z*.41)
            if i:
                self.faces.append((k-2,k,k+1,k-1))
    def emit(self,name):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.points,[],self.faces)
        uv=mesh.uv_layers.new()
        for loop in mesh.loops:
            uv.data[loop.index].uv=self.coords[loop.vertex_index]
        for p in mesh.polygons:
            p.use_smooth=True
        obj=bpy.data.objects.new(name,mesh)
        bpy.context.scene.collection.objects.link(obj)

def direction(a):
    return Vector((cos(a),sin(a),0))

for form in range(2):
    wood=Mesh()
    canopy=Mesh()
    rand=Random(327+form)
    def spine(t):
        return Vector((.095*sin(8*t)+form*t*.56,.14*sin(6*t),t*9.1))
    for i in range(6):
        wood.branch(spine(i/6),spine((i+1)/6),.245-.036*i,.209-.036*i,8)
    for i in range(19):
        t=i/19
        a=2.4*i+rand.uniform(-.27,.27)
        root=spine((2+int(t*4))/6)
        radius=(2.95+form*.6)*sqrt(1-t)*rand.uniform(.74,1.12)
        tip=direction(a)*radius+Z*(5.15+4.08*t+rand.uniform(-.38,.38))
        elbow=root.lerp(tip,.53)+direction(a+1.54)*.23-Z*.26
        wood.branch(root,elbow,.119*(1-.48*t),.065)
        wood.branch(elbow,tip,.065,.012)
        for j in range(4):
            # Four permanently oriented, folded boughs per branch, with
            # separate tips catching the light as the camera moves around.
            b=a+(j-1.5)*1.42+rand.uniform(-.29,.29)
            start=elbow.lerp(tip,[.4,.88,1.,.22][j])
            length=rand.uniform(1.43,2.01)*(1-.2*t)
            axis=(direction(b)*[1,.82,.73,.38][j]+Z*[.15,.48,.77,1][j]).normalized()*length
            cross=direction(b+pi*.5)*(.65*length)
            arch=axis.normalized().cross(cross)*.34
            v=start-axis*.23
            k=canopy.add(v-cross*.82,.33,.68)
            canopy.add(v+cross*.82,.71,.68)
            canopy.add(v+axis*1.14+cross,.71,.32)
            canopy.add(v+axis*1.14-cross,.33,.32)
            canopy.add(v+axis*.56+arch,.52,.5)
            for m in range(4):
                canopy.faces.append((k+m,k+(m+1)%4,k+4))
    wood.emit('timber'+str(form))
    canopy.emit('crown'+str(form))
bpy.ops.export_scene.gltf(filepath=str(Path.cwd()/'assets'/'orchard.glb'),export_format='GLB',
    export_materials='NONE',export_yup=True,export_texcoords=True)
