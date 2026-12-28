"""Match the web lightmap scale, keeping accent lights and live sun separate."""
import sys
sys.path.insert(0,'.tools/bake')
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter, distance_transform_edt
root=Path('.tools')
base=np.load(root/'illumination.npy')
night='--night' in sys.argv
cycles=np.load(root/('cycles-night.npy' if night else 'cycles.npy'))
used=base.max(axis=2)>0
# The probe light includes the cove strips and small lamps. Cycles adds
# the large area sources. Fill missing backfaces before filtering in UV space.
radiance=np.where(cycles.max(axis=2,keepdims=True)>0,cycles,.27*base)
contact=np.load(root/'contact.npy')
light=.45*base+.81*np.minimum(radiance,1.65*base)
if night:
    # Reuse only the coverage mask and the geometric occlusion from Embree.
    # Compress bright pools and keep a low floor under occluded/back-facing texels.
    light=1.12*cycles/(1+.38*cycles)+np.array([.019,.016,.016],np.float32)
if '--accent' in sys.argv:
    accent=np.load(root/'accent.npy')
    if accent.shape!=light.shape or not np.isfinite(accent).all():
        raise ValueError('Invalid accent lightmap')
    # Preserve the hue of the bounce while rolling off near-emitter peaks.
    accent*=((.26 if night else .51)/(1+.64*accent.max(axis=2,keepdims=True)))
    light+=accent
light*=np.maximum(.33,1.-1.12*contact[:,:,None])
nearest=distance_transform_edt(~used,return_distances=False,return_indices=True)
light=gaussian_filter(light[tuple(nearest)],(1.11,1.11,0))
(np.clip(light/4,0,1)**(1/2.2)*255).astype('uint8').tofile(root/('night.rgb' if night else 'illumination.rgb'))
