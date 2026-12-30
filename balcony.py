"""Build the ClickHouse balcony section and upholstered seating with Blender in background mode."""
from pathlib import Path
from math import pi, cos, sin
import bpy, sys

bpy.ops.wm.read_factory_settings(use_empty=True)
out = Path(__file__).parent / 'assets'
materials = {}
for name, color in [('Porcelain', (.98, .94, .87)), ('Bronze', (.34, .19, .085)),
                    ('Cove', (1., .68, .28)), ('Soffit', (.66, .51, .38))]:
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*color, 1.)
    materials[name] = material

# Offset, elevation and finish of each section of the rolled edge.
profile = [
    (-.09, 0, 'Porcelain'), (.16, 0, 'Porcelain'),
    # Radius on the nosing, recessed bronze flashing and a second
    # shadow break under the stone, ahead of the concealed LED channel.
    (.213, -.009, 'Porcelain'), (.24, -.031, 'Porcelain'),
    (.25, -.063, 'Porcelain'), (.25, -.156, 'Porcelain'),
    (.242, -.166, 'Bronze'), (.224, -.166, 'Bronze'),
    (.224, -.192, 'Bronze'), (.242, -.192, 'Porcelain'),
    (.248, -.199, 'Porcelain'), (.242, -.234, 'Porcelain'),
    (.215, -.266, 'Porcelain'), (.155, -.276, 'Bronze'),
    (.127, -.276, 'Bronze'), (.127, -.289, 'Bronze'),
    (.037, -.289, 'Bronze'), (.025, -.305, 'Cove'),
    (.025, -.333, 'Bronze'), (.057, -.348, 'Soffit'),
    (.035, -.365, 'Soffit'), (-.09, -.365, 'Soffit')
]
vertices = []
faces = []
finishes = []
for offset, height, finish in profile:
    ring = []
    for i, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)]):
        for j in range(17):
            a = (i + j / 16) * pi / 2
            ring.append((sx*7.65 + (2.14+offset)*cos(a),
                         sy*5.4 + (2.14+offset)*sin(a), height))
    if vertices:
        start = len(vertices)
        for i in range(len(ring)):
            k = (i+1) % len(ring)
            faces.append((start-len(ring)+i, start+i, start+k, start-len(ring)+k))
            finishes.append(previous)
    previous = finish
    vertices.extend(ring)

faces.append(tuple(range(len(ring))))
faces.append(tuple(reversed(range(len(vertices)-len(ring), len(vertices)))))
finishes.extend(['Porcelain', 'Soffit'])
mesh = bpy.data.meshes.new('Balcony')
mesh.from_pydata(vertices, [], faces)
for material in materials.values():
    mesh.materials.append(material)
for face, name in zip(mesh.polygons, finishes):
    face.material_index = mesh.materials.find(name)
    face.use_smooth = name == 'Porcelain' and len(face.vertices) == 4
mesh.update()
obj = bpy.data.objects.new('ClickHouse Balcony', mesh)
bpy.context.collection.objects.link(obj)
bpy.ops.export_scene.gltf(filepath=str(out/'balcony.glb'), export_format='GLB')


if '--balcony-only' in sys.argv:
    sys.exit(0)

# Sewn, gently compressed upholstery. Each panel gets a distinct UV island
# inside its own mesh, suitable for the lightmap bake used by the apartment.
bpy.ops.wm.read_factory_settings(use_empty=True)
def signed_power(value, power):
    return (1 if value >= 0 else -1) * abs(value) ** power

def pillow(name, center, size, exponent, lean=0):
    verts, faces, uv = [], [], []
    slices, rows = 48, 32
    for row in range(rows+1):
        v = row/rows
        phi = (v-.5)*pi
        for column in range(slices+1):
            u = column/slices
            theta = u*2*pi
            a = signed_power(cos(theta)*cos(phi),exponent)
            b = signed_power(sin(theta)*cos(phi),exponent)
            c = signed_power(sin(phi),exponent)
            seam = .006 if row == rows//2 else 0
            x = a*(size[0]/2+seam)
            y = b*(size[1]/2+seam)
            dent = .015*(1-a*a)*(1-b*b)
            wrinkle = .005*sin(22*b+6*a)*abs(a)**8
            z = c*(size[2]/2-dent+wrinkle)
            verts.append((center[0]+x*cos(lean)-z*sin(lean),center[1]+y,center[2]+z*cos(lean)+x*sin(lean)))
            uv.append((u,v))
            if row and column:
                i=len(verts)-1
                faces.append((i-slices-2,i-slices-1,i,i-1))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    coords=mesh.uv_layers.new()
    for loop in mesh.loops:
        coords.data[loop.index].uv=uv[loop.vertex_index]
    for face in mesh.polygons:
        face.use_smooth=True
    mesh.update()
    bpy.context.collection.objects.link(bpy.data.objects.new(name,mesh))

for i in range(3):
    y=(i-1)*.91
    pillow('Seat'+str(i),(.06,y,.357),(.996,.906,.31),.31)
    pillow('Back'+str(i),(-.231,y,.754),(.325,.906,.612),.38,.18)
for side in [-1,1]:
    pillow('Arm'+str(side),(0,side*1.46,.451),(1.13,.233,.689),.29)
bpy.ops.export_scene.gltf(filepath=str(out/'upholstery.glb'),export_format='GLB')
