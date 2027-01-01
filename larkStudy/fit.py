"""Run beside the two MakeHuman input files listed in README.md. Requires NumPy."""
import numpy as np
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
import json
def ramp(x):
 t=np.clip(x,0,1);return t*t*(3-2*t)
def fit(x,y,z):
 s=np.sign(x);x=abs(x)
 if y>784:
  # Fit skull to hair and eye landmarks
  a=ramp((y-784)/32)
  h=(y-810)*.804
  X=x*(.91+.07*a-.12*ramp((810-y)/20))
  Z=(z-33)*.85
  if z>55:
   Z-=6*np.exp(-((y-851)/10)**2-(x/8)**2)
   u=ramp((h-33)/6)*ramp((66-h)/7)*ramp((36-x)/6)*ramp((x-2)/5)
   Z+=u*(39.7-.011*X*X-Z)
  h+=(2.7-.85*s)*ramp(x/14)*np.exp(-((h-21)/8)**2-(x/21)**4)
  return [X*s,(y+1)*(1-a)+(824+h)*a,(z-12)*.86*(1-a)+Z*a,0]
 if y<490:
  u=ramp((y-135)/67)
  X=(68+(x-93)*.61)*(1-u)+u*(x*.92-np.interp(y,[100,260,460],[19,11,4]))
  X+=(21-X*.29)*ramp((y-381)/37)
  return [X*s,y+12,(-13+(z-13)*.62)*(1-u)+(z-24)*(.85-.38*ramp((y-393)/40))*u,0]
 # Rotate upper arm around the acromion. Preserve elbow depth in the forearm.
 b=ramp((x-71+(738-y)*.125)/39) if y>705 else ramp((x-84)/29)
 if y<570:b=ramp((x-115)/38)
 B=np.array([x*(.91-.09*ramp((750-y)/42)),y+1,(z-12)*(.75-.26*ramp((750-y)/34))])
 if b:
  D=np.array([x-181.6,y-638.4,z-14.3])
  A=np.array([.875*D[0]+.484*D[1],-.484*D[0]+.875*D[1],D[2]])
  F=np.array([.82*D[0]+.57*D[1],-.52*D[0]+.57*D[1]-.636*D[2],-.363*D[0]+.522*D[1]+.77*D[2]])
  u=ramp((630-y+(x-180)*.6+24)/44)
  arm=np.array([123,622,1])+.94*((1-u)*A+u*F)
  B[2]*=1-.26*ramp((y-720)/30)*ramp((-B[2])/15)*ramp((85-x)/16)
  B=B*(1-b)+b*arm
 if z<0 and x<80:B[2]*=.72
 B[0]*=s
 return [*B,s*b]
out=np.array([fit(*pt) for pt in pts]);tri=[]
for f in faces:
 x,y,z=pts[f].mean(0)
 if y>385 and y<490 and min(abs(pts[f,0]))<5:continue
 if y<112 or (y<689 and y>447 and abs(x)<114):continue
 for i in range(2,len(f)):tri.extend((f[0],f[i-1],f[i]))
idx,inv=np.unique(tri,return_inverse=True)
json.dump(dict(points=np.rint(out[idx]*100).astype(int).ravel().tolist(),indices=inv.tolist()),open('anatomy.json','w'),separators=(',',':'))
