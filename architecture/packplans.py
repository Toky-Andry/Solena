"""Pack the independent furniture bakes without rescaling their texels."""
from pathlib import Path
import sys
sys.path.insert(0,'.tools/bake')
import numpy as np
from scipy.ndimage import gaussian_filter

root=Path('.tools')
for mode,suffix in [('day',''),('night','-night')]:
    strips=[]
    for floor,height in enumerate([512,256,512,256,512],10):
        data=np.fromfile(root/f'geometry{floor}.bin',np.float32).reshape(-1,8)
        assert data[:,7].max()*2048+3<=height, f'Floor {floor} exceeds atlas strip'
        image=np.load(root/f'cycles{floor}{suffix}.npy',mmap_mode='r')[:height]
        assert np.isfinite(image).all() and image.max()>.1
        # Keep the three-pixel Cycles dilation between UV charts.
        light=gaussian_filter(np.maximum(image,0),(.78,.78,0))
        light=1.15*light/(1+.32*light)+.024
        strips.append(np.uint8(255*np.clip(light/4,0,1)**(1/2.2)))
    np.concatenate(strips).tofile(root/f'suites{mode}.rgb')
