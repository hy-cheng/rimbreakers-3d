import { Vector3, type BufferGeometry } from 'three';
import type { athleteKit } from '../kit';
import { Tailor } from '../mesh';

type Kit = ReturnType<typeof athleteKit>;
type Relief = (x:number,y:number,z:number,a:number) => number;
const peak = (d:number,w:number) => Math.exp(-(d*d)/(w*w));
const rise = (t:number) => t<=0?0:t>=1?1:t*t*(3-2*t);
const zone = (y:number,low:number,high:number,w:number) => rise((y-low)/w)*rise((high-y)/w);
// Each tuck has a broad light plane and a tighter return beneath it.
const tuck = (d:number,w:number) => peak(d,w)-.49*peak(d+w*1.18,w*.66);

// Displace in pattern space, including duplicate print vertices. Transfer the
// original smooth normal through the same warp instead of averaging across UVs.
function sculpt(g:BufferGeometry,axis:number,low:number,high:number,relief:Relief){
  const p=g.getAttribute('position'),n=g.getAttribute('normal');
  const q=new Vector3(),normal=new Vector3(),u=new Vector3(),v=new Vector3(),sample=new Vector3();
  function warp(out:Vector3){
    const {x,y,z}=out, a=Math.atan2(x-axis,z);
    const d=relief(x-axis,y,z,a);
    out.x+=Math.sin(a)*d;
    out.z+=Math.cos(a)*d;
    return out;
  }
  function tangent(t:Vector3){
    sample.copy(q).addScaledVector(t,-.035);
    t.multiplyScalar(.035).add(q);
    warp(t).sub(warp(sample));
  }
  for(let i=0;i<p.count;i++){
    q.fromBufferAttribute(p,i);
    if(q.y<=low||q.y>=high)continue;
    normal.fromBufferAttribute(n,i);
    u.set(0,1,0);
    if(Math.abs(normal.y)>.9)u.set(1,0,0);
    u.cross(normal).normalize();
    v.crossVectors(normal,u);
    tangent(u);tangent(v);
    normal.crossVectors(u,v).normalize();
    warp(q);
    p.setXYZ(i,q.x,q.y,q.z);
    n.setXYZ(i,normal.x,normal.y,normal.z);
  }
  p.needsUpdate=n.needsUpdate=true;
  g.boundingBox=g.boundingSphere=null;
}

// Follow the real cut panels, including their non-horizontal hems. Every stitch
// takes its two end bindings directly from the underlying cloth quad. The
// shared geometry stays in place for the contour pass and kit disposal.
function topstitch(g:BufferGeometry,panel:'vest'|'jacket'|'belt'){
  const m=new Tailor();
  m.include(g.clone());
  const p=g.getAttribute('position'),n=g.getAttribute('normal');
  const b=g.getAttribute('skinIndex'),w=g.getAttribute('skinWeight');
  const width=panel==='jacket'?64:128;
  const id=(x:number,y:number)=>g.index!.getX(6*(y*width+x%width));
  const point=(i:number)=>new Vector3().fromBufferAttribute(p,i)
    .addScaledVector(new Vector3().fromBufferAttribute(n,i),.032);
  m.finishMask=[0,.02,.135,.83];
  function line(x:number,y:number,count:number,vertical=false){
    for(let k=0;k<count;k++){
      const i=id(x,y);
      if(vertical)y++;else x++;
      const j=id(x,y);
      const a=point(i),z=point(j);
      if(a.distanceToSquared(z)>1)continue;
      m.bind=q=>{
        const v=q.distanceToSquared(a)<q.distanceToSquared(z)?i:j;
        return [b.getX(v),b.getY(v),w.getY(v)];
      };
      m.cord([a.clone().lerp(z,.11),a.clone().lerp(z,.88)],.036,
        panel==='belt'?'#AF5362':'#F87962',5);
    }
  }
  if(panel==='jacket'){
    line(0,9,64);
    line(40,10,43,true);
    line(41,10,43,true);
  }else if(panel==='vest'){
    // Shoulder yoke across the back, ending at the two armholes.
    line(74,48,44);
    line(74,49,44);
    line(0,8,128);
  }else{
    line(0,2,128);
    line(0,11,128);
  }
  const sewn=m.finish();
  for(const [k,a] of Object.entries(sewn.attributes))g.setAttribute(k,a);
  g.setIndex(sewn.index);
  sewn.dispose();
  g.boundingBox=g.boundingSphere=null;
}

export function tailor(kit:Kit){
  const {id,shoulder,hip}=kit.profile;
  if(id!=='val')return;
  for(const [name,mesh] of kit.garments){
    const g=mesh.geometry;
    const panel=name.split(' / ')[1];
    const leg=name.startsWith('Left')?hip:-hip;
    if(panel==='jacket'){
      // Tension pulls from the outside shoulder into the bunched elbow.
      sculpt(g,shoulder,61.7,80,(_x,y,z,a)=>{
        const t=y-69,outer=rise(Math.sin(a)*.9+.25);
        return zone(y,61.7,80,1.6)*(
          .33*tuck(t-1.42+.51*z+.5*Math.cos(a*2),.83)
          +.19*tuck(t-3.05+.42*z,.61)*outer
          +.23*tuck(t+1.89-.5*z+.44*Math.sin(2*a),.61)
          +.18*tuck(t+5.12+.33*z,.42)*outer
          +.13*Math.sin(6*a+t*.5)*peak(t+5,2.7)
          +.22*outer*peak(t-6,3.4));
      });
    }else if(panel==='vest'){
      sculpt(g,0,66.45,76,(x,y,z,a)=>{
        const side=Math.abs(Math.sin(a)),height=y-68;
        const clearZip=1-rise((z+.3)/2)*peak(side-.76+.022*height,.19);
        return zone(y,66.45,76,1.3)*clearZip*(
          .24*tuck(height-.25-.27*x+.05*x*x,.68)*peak(x-3,4.2)
          +.17*tuck(height-1.04+.43*x,.59)*peak(x+4,3.4)
          +.145*Math.cos(8*a+.46*height)*peak(height,1.57)
          +.14*tuck(height-3.12+.25*Math.abs(x),.72)*rise(-z/2));
      });
    }else if(panel==='torso'){
      // Shallow linea alba and obliques on the strip between rib and welt.
      sculpt(g,0,60.7,65,(x,y,z)=>zone(y,60.7,65,1)*rise(z/3)*(
        .092*peak(Math.abs(x)-1.43,.95)-.057*peak(x,.42)
        -.081*peak(Math.abs(x)-3.57-.29*(y-62),.51)
        -.094*peak(x,.29)*peak(y-61.88,.27)));
    }else if(panel==='shorts'){
      sculpt(g,0,50,57.23,(x,y,z)=>{
        const r=Math.abs(x),t=y-53;
        return zone(y,50,57.23,1.18)*rise((r-1.08)/2)*(
          .22*tuck(t+.59*(r-4)-Math.sign(x)*.41,.79)*rise(z/3)
          +.16*tuck(t-.28*(r-5),.93)*rise(-z/3)
          +.12*Math.cos(2.02*r-.55*t)*peak(t-2.62,1.8));
      });
    }else if(panel==='sock'){
      const top=leg>0?11.88:15.48;
      sculpt(g,leg,8.96,top-.22,(_x,y,z,a)=>zone(y,8.96,top-.22,.68)*(
        .095*tuck(y-10.12-.18*z,.4)+.047*Math.cos(14*a)
        +.081*tuck(y-11.83+.23*z,.46)));
    }else if(panel==='shoe'){
      // Flex along the toe box only. Leave the contact patch and laces alone.
      sculpt(g,leg,2.65,4.8,(x,y,z)=>zone(y,2.65,4.8,.66)*zone(z,5.3,9.25,.74)*
        (.065*tuck(z-6.29+.15*x,.33)+.046*tuck(z-7.13+.21*x,.31)));
    }
    if(panel==='jacket'||panel==='vest'||panel==='belt')topstitch(g,panel);
  }
}
