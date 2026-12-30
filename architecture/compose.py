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
if '--daylight' in sys.argv:
    if night:
        raise ValueError('Daylight cannot be applied to the night bake')
    daylight=np.load(root/'daylight.npy')
    if daylight.shape!=light.shape or not np.isfinite(daylight).all():
        raise ValueError('Invalid daylight irradiance')
    # Trade warm practical light for window light. Limit highlights by
    # luminance, keeping the hue of the bounce and the existing UV seams.
    peak=daylight.max(axis=2,keepdims=True)
    light*=.82
    light+=daylight*(.63/(1.+.27*peak))
if '--contact' in sys.argv:
    near=np.load(root/'near-occlusion.npy')
    if near.shape!=contact.shape or not np.isfinite(near).all():
        raise ValueError('Invalid Cycles contact map')
    # Mix the two ray estimates instead of multiplying the same shadow twice.
    # A small warm bounce remains in crevices even at night.
    occlusion=1-np.clip(near,0,1)
    shade=np.maximum(.29,1.-.85*contact-.44*occlusion)
    light*=shade[:,:,None]
    light*=1.-occlusion[:,:,None]*np.array([.008,.039,.068],np.float32)
else:
    light*=np.maximum(.33,1.-1.12*contact[:,:,None])
nearest=distance_transform_edt(~used,return_distances=False,return_indices=True)
sigma=.83 if '--contact' in sys.argv else 1.11
light=gaussian_filter(light[tuple(nearest)],(sigma,sigma,0))
(np.clip(light/4,0,1)**(1/2.2)*255).astype('uint8').tofile(root/('night.rgb' if night else 'illumination.rgb'))
