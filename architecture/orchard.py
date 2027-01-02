"""Four metre-scale, wind-ready mid-distance trees, built in Blender.
The UVs on the folded sprays select a leafy patch of the Cycles crown atlas.
Run from the project root with blender -b --python architecture/orchard.py.
"""
import bpy
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi,sqrt,exp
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
        if name.startswith("crown"):
            # Estimate openness above each vertex from overlapping sprays.
            # Store once in COLOR_0 so the entire stand shares the same bake.
            shade=mesh.color_attributes.new(name="Sky",type="BYTE_COLOR",domain="POINT")
            centres=self.points[4::5]
            for k,p in enumerate(self.points):
                cover=0.
                for centre in centres:
                    d=centre-p
                    if d.z>0:
                        cover+=exp(-.78*(d.x*d.x+d.y*d.y)-.38*d.z)
                light=.53+.59*exp(-.34*cover)
                shade.data[k].color=(min(1.,light),)*3+(1.,)
        obj=bpy.data.objects.new(name,mesh)
        bpy.context.scene.collection.objects.link(obj)

def direction(a):
    return Vector((cos(a),sin(a),0))

# The fir's radial tiers use the same proportions as the distant Cycles
# stands. One raised centre per bough preserves the shared 5-vertex LOD.
def silver_fir():
    wood,canopy=Mesh(),Mesh()
    rng=Random(74)
    def leader(t):
        return Vector((.09*t*t,.061*sin(5*t),9.92*t))
    for j in range(6):
        wood.branch(leader(j/6),leader((j+1)/6),.218-.034*j,.184-.034*j,7)
    for i in range(100):
        t=i/100
        a=i*2.4+rng.uniform(-.23,.23)
        length=(2.47*(1-t)**.73+.24)*rng.uniform(.73,1.14)
        root=leader(.136+.862*t)
        slope=rng.uniform(-.29,.18)+.92*t**4
        axis=direction(a)*length*cos(slope)+Z*length*sin(slope)
        cross=direction(a+pi*.5)*(.64*length)
        roll=Z*rng.uniform(-.21,.21)*length
        wood.branch(root,root+.68*axis,.042-.028*t,.008,3)
        k=canopy.add(root-cross-roll,0,1)
        canopy.add(root+cross+roll,1,1)
        canopy.add(root+axis+cross+roll,1,0)
        canopy.add(root+axis-cross-roll,0,0)
        canopy.add(root+.5*axis+Z*(.13*length),.5,.5)
        for j in range(4):
            canopy.faces.append((k+j,k+(j+1)%4,k+4))
    wood.emit('timber3')
    canopy.emit('crown3')

silver_fir()
for form in range(3):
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
    branches=[19,22,23][form]
    for i in range(branches):
        t=i/branches
        a=2.4*i+rand.uniform(-.27,.27)
        root=spine(.245+.627*t)
        # One tree has a high central leader, the other a spreading crown.
        radius=[2.73,3.59,2.28][form]*sqrt(1-t)*rand.uniform(.73,1.15)
        if form==2:
            radius*=.76+.61*sin(t*pi)
        radius*=1+.14*cos(3*a+.4*form)
        tip=direction(a)*radius+Z*(4.67+4.66*t+rand.uniform(-.51,.51))
        tip+=direction(.12)*(.54*form*t)
        if form==2:
            tip.z+=.51*t-.58*(1-t)
        elbow=root.lerp(tip,.53)+direction(a+1.54)*.23-Z*.26
        wood.branch(root,elbow,.119*(1-.48*t),.065)
        wood.branch(elbow,tip,.065,.012)
        # A fork carries the lowermost lateral leaves instead of leaving
        # them suspended in space when seen from under the canopy.
        fork=elbow.lerp(tip,.42)+direction(a-1.94)*.93+Z*(.30+.44*t)
        wood.branch(elbow,fork,.041,.008,3)
        for j in range(4):
            # Four permanently oriented, folded boughs per branch, with
            # separate tips catching the light as the camera moves around.
            b=a+(j-1.5)*1.42+rand.uniform(-.29,.29)
            start=fork if j==0 else elbow.lerp(tip,[.4,.88,1.,.22][j])
            length=rand.uniform(1.64,2.27)*(1-.175*t)
            rise=[.15,.48,.77,1][j]+.28*t-.17*form+.15*sin(4*a+j)
            if form==2:
                length*=.79
                rise+=.48*t-.13
            axis=(direction(b)*[1,.82,.73,.38][j]+Z*rise).normalized()*length
            cross=direction(b+pi*.5)*((.60+.085*cos(3*b))*length)
            # Roll lateral branches and droop the tips of older low limbs.
            cross+=Z*(length*.23*sin(3*a+2.7*j))
            axis.z-=.33*(1-t)*(.6+.4*cos(5*b))
            arch=axis.normalized().cross(cross)*(.31+.14*sin(7*b))
            if j in (0,2):
                knee=start+axis*.33+arch*.58
                wood.branch(start,knee,.028,.016,3)
                wood.branch(knee,knee+axis*.29+cross*.28,.016,.005,3)
            v=start-axis*.23
            # Sample the crown silhouette instead of cutting a rectangle
            # through its centre. Alternate the sprig grain on each fork.
            u=.535+.027*cos(a+b)
            du=.249 if (i+j)%2 else -.249
            k=canopy.add(v-cross*.82,u-du,.81)
            canopy.add(v+cross*.82,u+du,.81)
            canopy.add(v+axis*1.14+cross,u+du,.23)
            canopy.add(v+axis*1.14-cross,u-du,.23)
            canopy.add(v+axis*.56+arch,u,.485)
            for m in range(4):
                canopy.faces.append((k+m,k+(m+1)%4,k+4))
    wood.emit('timber'+str(form))
    canopy.emit('crown'+str(form))
bpy.ops.export_scene.gltf(filepath=str(Path.cwd()/'assets'/'orchard.glb'),export_format='GLB',
    export_materials='NONE',export_yup=True,export_texcoords=True,export_vertex_color="ACTIVE",export_active_vertex_color_when_no_material=True)
