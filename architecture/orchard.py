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
        lean=(.14+.37*form)*t
        return Vector((.11*sin(8*t)+lean,.16*sin(6*t)-.22*form*t,t*9.1))
    # Flared roots, a slight lean and a narrower leader above the first fork.
    radii=[.34,.208,.168,.127,.086,.051,.018]
    for i in range(6):
        wood.branch(spine(i/6),spine((i+1)/6),radii[i],radii[i+1],8)
    for i in range(19):
        t=i/19
        a=2.4*i+rand.uniform(-.27,.27)
        root=spine(.245+.627*t)
        # One tree has a high central leader, the other a spreading crown.
        radius=(2.61+form*.9)*sqrt(1-t)*rand.uniform(.73,1.15)
        radius*=1+.14*cos(3*a+.4*form)
        tip=direction(a)*radius+Z*(4.67+4.66*t+rand.uniform(-.51,.51))
        tip+=direction(.12)*(.54*form*t)
        elbow=root.lerp(tip,.53)+direction(a+1.54)*.23-Z*.26
        wood.branch(root,elbow,.119*(1-.48*t),.065)
        wood.branch(elbow,tip,.065,.012)
        for j in range(4):
            # Four permanently oriented, folded boughs per branch, with
            # separate tips catching the light as the camera moves around.
            b=a+(j-1.5)*1.42+rand.uniform(-.29,.29)
            start=elbow.lerp(tip,[.4,.88,1.,.22][j])
            length=rand.uniform(1.64,2.27)*(1-.175*t)
            rise=[.15,.48,.77,1][j]+.28*t-.17*form+.15*sin(4*a+j)
            axis=(direction(b)*[1,.82,.73,.38][j]+Z*rise).normalized()*length
            cross=direction(b+pi*.5)*((.60+.085*cos(3*b))*length)
            arch=axis.normalized().cross(cross)*.34
            v=start-axis*.23
            # Sample the crown silhouette instead of cutting a rectangle
            # through its centre. Alternate the sprig grain on each fork.
            u=.535+.027*cos(a+b)
            du=.249 if (i+j)%2 else -.249
            k=canopy.add(v-cross*.82,u-du,.69)
            canopy.add(v+cross*.82,u+du,.69)
            canopy.add(v+axis*1.14+cross,u+du,.245)
            canopy.add(v+axis*1.14-cross,u-du,.245)
            canopy.add(v+axis*.56+arch,u,.485)
            for m in range(4):
                canopy.faces.append((k+m,k+(m+1)%4,k+4))
    wood.emit('timber'+str(form))
    canopy.emit('crown'+str(form))
bpy.ops.export_scene.gltf(filepath=str(Path.cwd()/'assets'/'orchard.glb'),export_format='GLB',
    export_materials='NONE',export_yup=True,export_texcoords=True)
