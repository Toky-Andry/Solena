"""A cut tulip arrangement in metres, centred on the mouth of the vase."""
from math import sin, cos, pi, sqrt
from pathlib import Path
from random import Random
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
rng = Random(750)
up = Vector((0, 0, 1))
points, shades, faces = [], [], []


def radial(a):
    return Vector((cos(a), sin(a), 0))


def patch(m, n, sample):
    for j in range(n+1):
        for i in range(m+1):
            p, c = sample(i/m, j/n)
            k = len(points)
            points.append(p)
            shades.append((*c, 1))
            if i and j:
                faces.append((k-m-2, k-m-1, k, k-1))


def bloom(theta, radius, height, base, rim):
    # A curved, tapering stem, ending in a tilted cup.
    direction = radial(theta)
    side = radial(theta+pi/2)
    arch = rng.uniform(-.028, .028)

    def axis(t):
        return (up*(height*t-.019) + direction*(radius*(.15+.85*t**1.36))
                + side*(arch*sin(t*pi)))

    def stem(u, t):
        return axis(t)+radial(2*pi*u)*(.0048-.0014*t), Vector((.11,.205,.048))*(.35+.65*t)

    patch(6, 7, stem)
    for j in range(2):
        outward = radial(theta+(-.87 if j else .61))
        cross = up.cross(outward)
        length = rng.uniform(.126, .24)
        opening = rng.uniform(.095, .16)
        root = axis(.12+.14*j)

        def leaf(u, t):
            s = 2*u-1
            w = .024*sin(pi*(.02+.975*t))**.66
            ridge = w*(.31*abs(s)+.33*sin(t*5)*s)
            p = (root+outward*(opening*t**1.6+ridge)+cross*(s*w)
                 + up*(length*(t+.24*sin(t*pi))-.055*t**3))
            return p, Vector((.065,.162,.068))*(.47+.78*t+.42*(s==0)+.17*abs(s))

        patch(4, 10, leaf)

    center = axis(1)
    upright = (up + direction*(radius*3.65) - side*(arch*6)).normalized()
    forward = side.cross(upright)
    scale = rng.uniform(.82, 1.15)
    phase = rng.random()*pi
    # Three overlapping outer tepals, three shorter ones and a pistil.
    for j in range(6):
        angle = phase + j*pi/3
        spread = rng.uniform(.9, 1.14)*(.79 if j%2 else 1.)
        length = scale*rng.uniform(.068, .081)*(.92 if j%2 else 1.)
        flare = rng.uniform(.001, .011)

        def petal(u, t):
            s = 2*u-1
            a = angle+s*(1.17-.47*t**4)+.08*t
            r = (.004+.032*sqrt(max(0, sin(t*2.52)))+flare*t**4)*scale*spread
            r += .0013*sin(u*13+angle)*t
            h = length*t*(1-.23*s*s*t+.031*sin(15*u+angle)*t*t)
            p = center + upright*h + (forward*cos(a)+side*sin(a))*r
            c = base.lerp(rim, t**1.8)*((.38+.65*t)*(1-.16*s*s)+.055*cos(18*u))
            return p, c

        patch(7, 7, petal)

    def pistil(u, t):
        a = u*2*pi
        r = .002+.006*sin(t*pi)
        return center+upright*(t*.049)+(forward*cos(a)+side*sin(a))*r, Vector((.24,.10,.016))

    patch(6, 4, pistil)


palette = [
    ((.72,.084,.036), (1,.48,.29)),
    ((.86,.46,.18), (1,.96,.8)),
    ((.67,.16,.065), (1,.76,.56)),
    ((.85,.52,.26), (1,.94,.81))
]
for i in range(9):
    colors = palette[i%4]
    bloom(i*2.4, .054+.124*sqrt(i/8), rng.uniform(.255,.335)-.013*i,
          Vector(colors[0]), Vector(colors[1]))

mesh = bpy.data.meshes.new('Tulips')
mesh.from_pydata(points, [], faces)
for poly in mesh.polygons:
    poly.use_smooth = True
color = mesh.color_attributes.new(name='Petal', type='BYTE_COLOR', domain='POINT')
for v, shade in zip(color.data, shades):
    v.color = shade
obj = bpy.data.objects.new('Tulips', mesh)
bpy.context.scene.collection.objects.link(obj)
bpy.ops.export_scene.gltf(filepath=str(Path.cwd()/'assets'/'tulips.glb'), export_format='GLB',
                          export_vertex_color='ACTIVE', export_materials='NONE', export_yup=True)
