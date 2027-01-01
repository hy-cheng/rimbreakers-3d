import numpy as np,json
v=[];faces=[];groups={}
for line in open('base.obj'):
 a=line.split()
 if not a:continue
 if a[0]=='v':v.append(list(map(float,a[1:])))
 if a[0]=='g':g=a[1];groups[g]=[]
 if a[0]=='f':
  f=[int(i.split('/')[0])-1 for i in a[1:]];groups[g]+=f
  if g=='body':faces.append(f)
v=np.array(v)
for file in ['caucasian-female-young.target']:
 t=np.loadtxt(file);
 if not t.size:continue
 v[t[:,0].astype(int)]+=t[:,1:]
pts=v[:max(groups['body'])+1];v[:,1]-=pts[:,1].min();v*=930/pts[:,1].max()

tri=[i for f in faces for j in range(2,len(f)) for i in [f[0],f[j-1],f[j]]]
json.dump(dict(points=pts.round(3).flatten().tolist(),indices=tri),open('anatomy.json','w'),separators=(',',':'))
