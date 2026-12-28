"""Create a simplified bounce enclosure around the exported plan furniture."""
import bpy, json
from pathlib import Path

def setup(scene, floor):
    walls=json.loads(Path(__file__).with_name('colliders.json').read_text())
    low=floor if floor%2==0 else floor-1
    stair=-3.4 if low==10 else -2.43
    bottom=35-(floor-low)*3.35
    def solid(x,z,y,w,d,h):
        obj=bpy.data.objects.new('Envelope',cube)
        obj.location=(x,-z,y)
        obj.scale=(w,d,h)
        scene.collection.objects.link(obj)
    def lamp(x,z,y,width,depth,power):
        source=bpy.data.lights.new('Plan','AREA')
        source.energy=power
        source.color=(1,.69,.43)
        source.shape='RECTANGLE'
        source.size=width
        source.size_y=depth
        obj=bpy.data.objects.new('Plan',source)
        obj.location=(x,-z,y)
        scene.collection.objects.link(obj)
    plaster=bpy.data.materials.new('Enclosure')
    plaster.diffuse_color=(.56,.48,.39,1)
    # Linked blocks avoid rebuilding the large scene after each wall.
    cube=bpy.data.meshes.new('Block')
    cube.from_pydata([(x,y,z) for z in (-.5,.5) for x,y in
                      [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]],[],
                     [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    cube.materials.append(plaster)
    for obj in scene.objects:
        if obj.type=='LIGHT' and obj.location.x>2:
            obj.hide_render=True
    for i in range(1 if low==14 else 2):
        base=bottom+3.35*i
        for x,z,w,d in walls:
            if d<.05 or (low==14 and x==5.7): continue
            solid(x,z,base+1.49,w,d,2.98)
        lamp(4.55,2.42,base+2.42,1.72,1.18,108 if not i else 84)
        if low==14:
            lamp(4.96,-2.88,base+2.06,1.46,1.46,115)
            lamp(6.9,-2.77,base+1.45,.18,3.3,21)
        else:
            lamp(4.9,-.92 if low==10 else -4.18,base+2.65,2,.35,44)
            lamp(6.89,stair,base+2.69,.5,1.27,28)
    solid(0,0,bottom-.1,15,11,.2)
    solid(0,0,bottom+3.08+(0 if low==14 else 3.35),15,11,.2)
    if low!=14:
        # Slab around the opening, in the same coordinates as the clipping planes.
        for a,b,c,d in [(-7.5,3.23,-5,5),(6.27,7.5,-5,5),
                        (3.23,6.27,-5,stair-.709),(3.23,6.27,stair+.709,5)]:
            solid((a+b)/2,(c+d)/2,bottom+3.16,b-a,d-c,.38)
        lamp(4.75,stair,bottom+5.97,2.92,.55,95)
        for i in range(0,17,3):
            lamp(3.22+i*3.04/17,stair,bottom+(i+1)*3.35/17-.036,.04,1.14,.8)
