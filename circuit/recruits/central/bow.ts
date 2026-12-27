import { add, mix, scale, tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, gold, loft, smooth, type Sculpt } from '../../../toon/heads/sculpt';
import { sides } from './trims';

const cream='#FFF0DA',shade='#B28361',green='#104636';
const satin:Point=[.47,0,.13];
const centre:Point=[-1.76,7.37,1.96];

// The streamers have two coloured selvages. Describing the borders as
// separate strips keeps them crisp as the fabric twists around the crown.
function streamer(bow:Sculpt,path:Knot[],turn:number,sign:number){
  const rows=(path.length-1)*6,frames=loft(path,[0,.16,1],rows);
  const at=(h:number,j:number,d:number):Point=>{
    const f=frames[j],v=j/rows,angle=turn*v-.31*Math.sin(5.11*v);
    const fold=.14*Math.sin(4.3*h+2.71*v)-.22*h*h+.11*Math.cos(8.46*h-2.41*v)*(1-v);
    const x=f.width*h*sign,z=f.width*fold+.067*d;
    const a=Math.cos(angle)*x-Math.sin(angle)*z,b=Math.sin(angle)*x+Math.cos(angle)*z;
    const p=add(f.p,add(scale(f.w,a),scale(f.n,b)));
    p[1]+=(.86*(1-Math.abs(h))-.21*h)*smooth(.77,1,v);
    return p;
  };
  for(const d of sides){
    for(const [lo,hi,c,shadow] of [
      [-1,.01,cream,shade],[.01,.46,green,'#08251D'],[.46,1,gold,'#BC6615'],
    ] as const){
      bow.grid(8,rows,(u,v,_i,j)=>{
        const h=mix(lo,hi,u),fold=.21*Math.cos(4.3*h+2.71*v)-.21*Math.cos(11*h-2.7*v)*(1-v);
        const tint=dye(shadow,c,.57+.29*d+fold);
        return {p:at(h,j,d),c:tint,art:satin};
      },false,d*sign<0);
    }
    bow.grid(1,rows,(u,_v,_i,j)=>({p:at(d,j,2*u-1),c:d>0?'#A96A25':shade,art:satin}),false,d*sign>0);
  }
  bow.grid(24,1,(u,v)=>({p:at(2*u-1,rows,2*v-1),c:'#986544',art:satin}),false,sign>0);
}

export function cheerBow(bow:Sculpt){
  streamer(bow,[[-1.53,7.49,1.93,.47],[-3.13,7.06,2.47,.89],[-4.87,6.17,2.29,1.26],
    [-6.18,4.96,1.48,1.59],[-6.94,3.79,.34,1.81],[-7.21,2.14,-.91,1.99]],-1.01,-1);
  streamer(bow,[[-1.59,7.48,1.47,.51],[.71,7.74,1.29,.89],[2.54,7.47,.69,1.21],
    [4.16,6.87,-.41,1.39],[5.57,5.61,-1.76,1.54],[6.41,3.91,-2.94,1.71]],.81,1);
  for(const s of sides){
    // Each loop turns down inside the open end. The right loop is taller,
    // with a crease from the pinched knot up through the front panel.
    const loop=(u:number,v:number,inside=0):Point=>{
      const a=u*tau,c=Math.cos(a),h=Math.sin(a);
      const r=.39+(s<0?1.91:1.54)*Math.sin(1.81*v);
      const width=(s<0?5.43:5.09)*v-.51*h*h*v**5+.23*c*v;
      const y=(s<0?1.83:1.19)*v+.41*Math.sin(v*3.14)+r*h*(1-.84*inside);
      const press=1-.51*v**3*(1-h*h);
      const depth=c*(.39+.79*v)*press*(1-.91*inside)+.26*Math.sin(6.81*h+.91*v)*(1-v);
      const x=(width-.59*inside)*s-.53*v*h;
      return add(centre,[x,y,.51*Math.sin(3.14*v)+depth+.19*x]);
    };
    bow.grid(52,23,(u,v)=>{
      const a=u*tau,h=Math.sin(a),c=Math.cos(a);
      const fold=.24*Math.cos(6.81*h+.91*v)*(1-v);
      const k=.74+.17*c+.24*h+fold-.31*Math.exp(-((h+.21-.37*v)**2)/.036);
      const tint=dye(shade,cream,k);
      return {p:loop(u,v),c:dye(tint,'#8A593F',smooth(.957,1,v)*.61),art:satin};
    },true,s>0);
    if(s===1){
      for(const [a,b,c] of [[-1,-.49,gold],[-.49,-.18,green]] as const){
        bow.grid(16,26,(u,v)=>{
          const edge=mix(a,b,u),k=edge+(1+edge)*(.29*v-.19);
          const h=Math.asin(k),d=Math.cos(h),n=Math.sin(h);
          const q=add(loop(h/tau,v),[0,.043*n,.053*d]);
          return {p:q,c:dye(c,'#603B2D',.31*(1-d)),art:satin};
        },false,true);
      }
    }
    bow.grid(52,6,(u,v)=>{
      const edge=s===1?'#857146':'#C79771';
      return {p:loop(u,1,v),c:dye(edge,'#54342E',v),art:satin};
    },true,s>0);
    bow.grid(52,2,(u,v)=>{
      const p=loop(u,1,1),mid=add(scale(loop(0,1,1),.5),scale(loop(.5,1,1),.5));
      return {p:add(scale(p,1-v),scale(mid,v)),c:'#54342E',art:satin};
    },true,s>0);
  }
  // A short kick of the folded ribbon shows above the smaller loop.
  bow.grid(26,14,(u,v)=>{
    const a=tau*u,h=Math.sin(a),d=Math.cos(a),w=.37+1.04*v;
    return {p:add(centre,[1.19*v+w*h,3.89*v-.36*h*h*v,-.56-.67*v+.54*d+.29*h]),
      c:dye(shade,cream,.61+.36*d+.14*h),art:satin};
  },true);
  bow.grid(26,1,(u,v)=>{
    const h=Math.sin(tau*u)*(1-v),d=Math.cos(tau*u)*(1-v);
    return {p:add(centre,[1.19+1.41*h,3.89-.36*h*h,-1.23+.54*d+.29*h]),c:shade,art:satin};
  },true);
  bow.oval(centre,[1.01,.97,.87],shade,satin,24,12);
  for(const [i,k] of [-.46,.13,.56].entries()){
    const x=centre[0]+k;
    bow.tube([[x-.23,6.69,1.71,.21],[x,6.57,2.49,.34,.29],
      [x+.21,7.03,2.86,.44,.37],[x+.09,7.81,2.86,.43,.33],
      [x-.27,8.27,2.47,.34,.26],[x-.39,8.24,1.67,.21]],i===1?cream:'#F2D9BC',satin);
  }
}
