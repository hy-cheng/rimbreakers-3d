import numpy as np,json
d=json.load(open('anatomy.json'))
v=np.array(d['points']).reshape(-1,3)
f=np.array(d['indices']).reshape(-1,3)
a,b=v[f.flatten()],v[np.roll(f,1,1).flatten()]
def section(y):
 mask=(a[:,1]<y)&(b[:,1]>=y)
 A,B=a[mask],b[mask]
 p=A+(B-A)*((y-A[:,1])/(B[:,1]-A[:,1]))[:,None]
 return p[abs(p[:,0])<np.interp(y,[420,510,655,690,710,770],[130,120,100,99,94,100])][:,[0,2]]
from scipy.spatial import ConvexHull
from scipy.ndimage import gaussian_filter
# Stretch across concavities using the convex boundary of each cross section.
def wrap(y):
 p=section(y)
 if y>=695:p=p[abs(p[:,0])<np.interp(y,[695,715,775],[87,88,90])]
 p=np.vstack([p,p*[-1,1]])
 center=[0,(p[:,1].max()+p[:,1].min())/2]
 eq=ConvexHull(p-center).equations
 t=np.linspace(0,np.pi,49)
 rays=np.stack([np.sin(t)*p[:,0].max(),np.cos(t)*np.ptp(p[:,1])/2],axis=1)
 dist=1/((rays@eq[:,:2].T)/-eq[:,2]).max(1)
 return center+dist[:,None]*rays
profile=gaussian_filter(np.array([wrap(y) for y in range(390,781,5)]),[1.08,1.25,0])
profile[:,[0,-1],0]=0
json.dump(profile.round(2).tolist(),open('sections.json','w'),separators=(',',':'))
