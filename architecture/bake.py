import sys, json
sys.path.insert(0,'.tools/bake')
import numpy as np
from scipy.ndimage import gaussian_filter,distance_transform_edt
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh

size=2048
geometry=np.fromfile('.tools/geometry.bin',dtype=np.float32).reshape(-1,3,8)
scene=EmbreeScene()
mesh=TriangleMesh(scene,geometry[:,:,:3].copy())
uv=geometry[:,:,6:]*size
surface=np.zeros((size,size,6),np.float32)
def raster(start,stop):
    triangles=uv[start:stop]
    lo=triangles.min(1).astype(int)
    widths,heights=(np.ceil(triangles.max(1)).astype(int)-lo).T
    counts=widths*heights
    if counts.sum()>250000 and stop-start>1:
        middle=(start+stop)//2
        raster(start,middle)
        raster(middle,stop)
        return
    ids=np.repeat(np.arange(len(lo)),counts)
    index=np.arange(len(ids))-np.repeat(np.cumsum(counts)-counts,counts)
    x=lo[ids,0]+index%widths[ids]
    y=lo[ids,1]+index//widths[ids]
    a,b,c=triangles.transpose(1,0,2)
    dx,dy=(b-a).T
    ex,ey=(c-a).T
    det=dx*ey-ex*dy
    d=det[ids]
    rx=x+.5-a[ids,0]
    ry=y+.5-a[ids,1]
    u=(rx*ey[ids]-ry*ex[ids])/d
    v=(ry*dx[ids]-rx*dy[ids])/d
    ok=(u>=-.0001)&(v>=-.0001)&(u+v<=1.0001)
    p=geometry[start+ids[ok],:,:6]
    surface[y[ok],x[ok]]=p[:,0]+(p[:,1]-p[:,0])*u[ok,None]+(p[:,2]-p[:,0])*v[ok,None]

np.seterr(divide='ignore',invalid='ignore')
raster(0,len(uv))
used=np.linalg.norm(surface[:,:,3:],axis=2)>.1
print(used.sum(),'samples',flush=True)
def unit(v):
    return v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),1e-6)
def dot(a,b):
    return np.einsum('ij,ij->i',a,b)
def rays(p,d):
    return scene.run(np.ascontiguousarray(p,np.float32),np.ascontiguousarray(d,np.float32),output=1)['tfar']

def light(block):
    n=unit(block[:,3:])
    p=block[:,:3]+n*.004
    sky=np.zeros(len(p),np.float32)
    ambient=sky.copy()
    contact=sky.copy()
    count=40
    for i in range(count):
        y=(i+.5)*2/count-1
        radius=np.sqrt(1-y*y)
        d=unit(n+np.array([radius*np.cos(i*2.4),y,radius*np.sin(i*2.4)],np.float32))
        dist=rays(p,d)
        sky+=(dist>18)
        contact+=np.exp(-dist*5.5)
        ambient+=1-np.exp(-dist*2)
    sky/=count
    ambient/=count
    rgb=(.048+.26*ambient[:,None]**1.65)*[1,.84,.71]+sky[:,None]*[1.64,2.04,2.65]
    # Warm bounce from the terrace and a softer sky through the rear windows.
    # Trace a cone rather than adding another hard sun over the live shadows.
    for side, tint in [(1,[1.21,.82,.44]),(-1,[.56,.74,1.03])]:
        direct=np.zeros(len(p),np.float32)
        for i in range(10):
            theta=i*2.4
            radius=.27*np.sqrt((i+.5)/10)
            v=np.array([.38+np.cos(theta)*radius,.31+np.sin(theta)*radius,side],np.float32)
            d=np.broadcast_to(v/np.linalg.norm(v),p.shape)
            direct+=np.maximum(dot(n,d),0)*(rays(p,d)>16)
        rgb+=direct[:,None]*tint/10
    def bulb(pos,energy,reach,color=[1,.61,.30],soft=.32,down=False):
        delta=np.array(pos,np.float32)-p
        distance=dot(delta,delta)
        mask=(distance<reach*reach)&(dot(n,delta)>0)
        vec=delta[mask]
        r=np.sqrt(distance[mask])
        d=unit(vec)
        value=np.maximum(dot(d,n[mask]),0)*energy/(r*r+soft)
        value*=np.maximum(1-(r/reach)**2,0)**2
        if down: value*=np.maximum(d[:,1],0)**3
        value*=np.where(rays(p[mask],d)<r-.1,.15,1.)
        rgb[mask]+=value[:,None]*color
    for x,z in [(-2.95,2.18),(4.7,2.45),(0,-2.7),(-4.55,-2.6),(4.65,-2.7)]:
        bulb((x,2.12,z),1.89,5.6,[1,.77,.56],1.1)
    for side in [-1,1]:
        for z in [-4.23,-1.09]:
            bulb((6.61*side,1.09,z),.62,2.3,soft=.16)
        for z in [-1.1,-2.6,-4.1]:
            bulb((side*1.46,2.68,z),.31,2.1)
        for z in [-3.89,-1.42]:
            bulb((side*6.87,1.86,z),.17,1.5)
    for z in [1.6,2.51,3.4]:
        bulb((4.27,2.04,z),.78,2.6,down=True)
        bulb((6.49,1.72,z),.34,1.3)
    for x in [-4.41,-3.7,-3,-2.3,-1.55]:
        bulb((x,.29,.24),.16,.88,soft=.07)
        bulb((x,2.71,.22),.32,2.1)
    for x in [-6.9,-5.4,-3.7,-2.3,-.77,1.7,3.5,5.5]:
        bulb((x,2.68,.19),.35,2)
    for z in [1.15,3.6]:
        bulb((-7.04,2.56,z),.64,2.9)
    for z in [-1.51,-2.66]:
        bulb((-1.48,1.83,z),.43,2)
        bulb((-1.29,.19,z),.14,1.1,soft=.08)
    bulb((-6.11,1.46,1.08),.85,2.7)
    return rgb,contact/count
points=surface[used]
result=np.zeros((size,size,3),np.float32)
values=[]
for i in range(0,len(points),120000):
    print(i,flush=True)
    values.append(light(points[i:i+120000]))
lighting,contact=zip(*values)
result[used]=np.concatenate(lighting)
mask=np.zeros((size,size),np.float32)
mask[used]=np.concatenate(contact)
np.save(".tools/contact.npy",mask)

nearest=distance_transform_edt(~used,return_distances=False,return_indices=True)
# Diffuse radiosity via cosine-weighted secondary rays. At each hit,
# interpolate lightmap coordinates using Embree barycentrics and tint
# incoming light by the measured mean albedo of the hit material.
materials=np.array(json.load(open('.tools/reflectance.json')),np.float32)
rho=np.repeat(materials[:,1:],materials[:,0].astype(int),axis=0)
assert len(rho)==len(geometry)
def gather(block,incident,count,phase):
    n=unit(block[:,3:])
    p=block[:,:3]+n*.003
    total=np.zeros_like(n)
    for i in range(count):
        y=(i+.5)*2/count-1
        r=np.sqrt(1-y*y)
        angle=2.39996*i+phase
        d=unit(n+np.array([r*np.cos(angle),y,r*np.sin(angle)],np.float32))
        hit=scene.run(np.ascontiguousarray(p),np.ascontiguousarray(d),output=1)
        mask=(hit['geomID']>=0)&(hit['tfar']<16)
        ids=hit['primID'][mask]
        abc=uv[ids]
        st=abc[:,0]+(abc[:,1]-abc[:,0])*hit['u'][mask,None]+(abc[:,2]-abc[:,0])*hit['v'][mask,None]
        x,y=np.clip(st.astype(int),0,size-1).T
        total[mask]+=incident[y,x]*rho[ids]
    return total/count
bounce=result.copy()
for count,phase in [(18,.22),(10,1.63)]:
    print('Diffuse pass',count,flush=True)
    incoming=gaussian_filter(bounce[tuple(nearest)],(1.,1.,0))
    bounce[used]=np.concatenate([gather(points[i:i+120000],incoming,count,phase) for i in range(0,len(points),120000)])
    result[used]+=bounce[used]*.72
np.save('.tools/illumination.npy',result)
result=result[tuple(nearest)]
result=gaussian_filter(result,(.84,.84,0))
(np.clip(result/4,0,1)**(1/2.2)*255).astype('uint8').tofile('.tools/illumination.rgb')
