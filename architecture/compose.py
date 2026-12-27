"""Match the web lightmap scale, keeping accent lights and live sun separate."""
import sys
sys.path.insert(0,'.tools/bake')
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, distance_transform_edt
root=Path('.tools')
base=np.load(root/'illumination.npy')
cycles=np.load(root/'cycles.npy')
used=base.max(axis=2)>0
# The probe light includes the cove strips and small lamps. Cycles adds
# the large area sources. Fill missing backfaces before filtering in UV space.
radiance=np.where(cycles.max(axis=2,keepdims=True)>0,cycles,.27*base)
contact=np.load(root/'contact.npy')
light=.45*base+.81*np.minimum(radiance,1.65*base)
light*=np.maximum(.38,1.-1.03*contact[:,:,None])
nearest=distance_transform_edt(~used,return_distances=False,return_indices=True)
light=gaussian_filter(light[tuple(nearest)],(1.11,1.11,0))
(np.clip(light/4,0,1)**(1/2.2)*255).astype('uint8').tofile(root/'illumination.rgb')
