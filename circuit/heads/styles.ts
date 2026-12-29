import { lock as sweep, type Finish } from '../../toon/heads/mane';
import { add, mix, scale, tau, type Point, type Knot } from '../../toon/heads/mesh';
import type { Form } from '../../toon/heads/portrait';
import { dye, gold, line, loft, smooth, type Sculpt, type Tint } from '../../toon/heads/sculpt';
import type { OpponentId } from '../lineup';

export type Length='fringe'|'bob'|'pony'|'drape'|'crest'|'halo'|'crop'|'tufts';
export type Cut=(kit:{
  id:OpponentId;
  form:Form;
  head:Sculpt;
  loose:(mount:Length)=>Sculpt;
})=>void;
export type Hair=Parameters<typeof sweep>[2];
export const raven:Hair={
  base:'#28212F', light:'#443948', return:'#171421', edge:'#0F0D16',
  glint:'#C7B4D8', tip:'#41364B', gloss:.19,
};
export const coal:Hair={
  base:'#252127', light:'#413538', return:'#18131A', edge:'#110F16',
  glint:'#967876', tip:'#35282B', gloss:.14,
};
export const frost:Hair={
  base:'#E7DDDA', light:'#FFF7EE', return:'#9B8C94', edge:'#615762',
  glint:'#FFFFFF', tip:'#FFF7F3', gloss:.12,
};
export const steel:Hair={...frost,base:'#B6A9AB',light:'#E3DADB',return:'#837581'};
export const metal:Point=[.43,0,.65];

// Keep the shine on the actual loft through a turn. Large locks carry
// a separately tapered ridge, occasionally breaking free at a split end.
// A few broad sweeps carry the crown reflection across adjacent locks.
export function lock(head:Sculpt,path:Knot[],hair:Hair,finish:Finish={}){
  const phase=path[1][0]*2.04+1.227*path[1][1]+.643*path[2][2];
  const turn=Math.sin(phase),drift=Math.cos(3.337*phase);
  const gleam=finish.gleam?.[0]??.989;
  const brush:Finish={
    satin:hair.base==='#F65091'||hair.base==='#C82E69',part:.191+.372*turn,...finish,
    gleam:[gleam*(.733+.259*turn),-.724+.112*drift,.547+.217*Math.sin(phase+2.27)]
  };
  sweep(head,path,hair,brush);
  if(finish.thin||finish.fire||path.length<5||!path.some(k=>k[3]>1.103))return;
  const frames=loft(path,finish.axis??[0,0,1],(path.length-1)*3);
  const split=turn>.491,angle=turn>0?1:-1;
  const ridge:Knot[]=frames.map(({p,w,n,width,depth},i)=>{
    const t=i/(frames.length-1),a=(finish.twist??0)*t;
    const wave=.267*Math.sin(4.128*t+phase),out=smooth(.442,.981,t);
    const h=angle*(.641+wave+.333*out),b=Math.sqrt(Math.max(0,1-h*h));
    const dx=h*width+angle*(split?.373:.041)*out;
    const dz=b*(1-.261*Math.abs(h)**1.73)*depth+.024;
    const c=Math.cos(a),s=Math.sin(a);
    const pos=add(p,add(scale(w,dx*c-dz*s),scale(n,dz*c+dx*s)));
    const radius=Math.max(.003,(.089*width+.039)*Math.sin(Math.PI*t));
    return [...pos,radius,radius*.658];
  });
  const shine=dye(hair.light,hair.glint,.173);
  const half=dye(hair.base,hair.return,.571);
  head.tube(ridge,split?shine:half,[.364,0,.131],finish.axis,1,7);
}

// Fit the short roots over the temple, leaving the lobe and sideburn free.
// A rolled edge turns into the skin before the lowermost row of the cap.
export function roots(head:Sculpt,hair:Hair,lineAt:(c:number,a:number)=>number,bulk=.5) {
  head.grid(104,36,(u,v)=>{
    const a=(u-.5)*tau,c=Math.cos(a),s=Math.sin(a);
    const hairline=lineAt(c,a)+.081*Math.sin(16*a+.837*Math.sin(6*a));
    const theta=mix(Math.asin(hairline/(6.65+bulk)),Math.PI*.4998,v);
    const lift=bulk*(.59+.4*Math.sin(Math.PI*v))-.91*smooth(.047,0,v);
    const t=Math.cos(theta);
    const grain=.42+.374*Math.cos(16*a+1.38*Math.sin(5*a)+4.96*v)
      +.196*Math.sin(43*a+2.47*Math.cos(21*a)+7.19*v);
    const p:Point=[s*t*(4.96+lift),Math.sin(theta)*(6.71+bulk),
      -.44+c*t*((c>0?6.09:6.12)+lift)];
    const tone=dye(hair.return,hair.base,.63*grain+.23);
    return {p,c:dye(tone,hair.light,.35*v*grain),art:[.21,0,.13]};
  },true);
}

export function hoops(head:Sculpt,width=.54,length=.86,start=-4.07) {
  for(const side of [-1,1]){
    const base:Point=head.lobe?.(side)??[side*4.67,start,.25];
    const [x,y,z]=base;
    const arc=(a:number,extra=0):Point=>[x+width*Math.sin(a)+side*.2*(1-Math.cos(a)),
      y-length*(1-Math.cos(a)),z-side*width*Math.sin(a)*.7+extra];
    head.oval(base,[.23,.25,.2],'#6E372B',metal,14,9);
    head.oval([x,y+.03,z+.12],[.169,.19,.16],gold,metal,14,9);
    const end=head.pendant(base);
    const path:Knot[]=Array.from({length:21},(_,i)=>[...arc(tau*i/20),.133]);
    head.tube(path,'#5A251A',metal,undefined,2,8);
    head.tube(path.map(([x,y,z])=>[x,y,z+.039,.12]),gold,metal,undefined,2,8);
    end();
    head.oval([x,y+.078,z+.301],[.053,.044,.052],'#FFF8DA',line,10,6);
    head.oval([x,y-.291,z+.023],[.136,.161,.131],gold,metal,12,7);
    const finish=head.pendant(base);
    for(const t of [.41,2.84,4.31]){
      head.tube([[...arc(t,.163),.004],[...arc(t+.22,.163),.063],
        [...arc(t+.52,.163),.006]],'#FFF5E3',line,undefined,3,6);
    }
    finish();
  }
}

// Continuous wire frames with open lenses. The bridge clears the nose
// while both temples curve back to the actual ear seats.
export function spectacles(head:Sculpt,round:boolean) {
  const dark=round?'#171118':'#3C3235';
  const light=round?'#70616A':'#B29990';
  const w=round?1.879:1.911,h=round?1.764:1.558,r=round?.186:.126;
  const cx=round?2.26:2.28;
  const depth=(x:number)=>(round?5.888:5.881)-.044*x*x;
  const stroke=(path:Knot[],tint:Tint)=>head.tube(path,tint,metal,undefined,2,9);
  for(const side of [-1,1]){
    const power=(t:number)=>round?t:Math.sign(t)*Math.abs(t)**.58;
    const arc=(t:number,raise=0):Point=>{
      const x=cx+w*power(Math.sin(t));
      return [side*x,(round?-2.274:-2.028)+h*power(Math.cos(t))+.032*(x-cx),depth(x)+raise];
    };
    const path:Knot[]=Array.from({length:41},(_,i)=>[...arc(tau*i/40),r]);
    stroke(path,dark);
    for(const t of [-.99,.31,2.47]){
      stroke([[...arc(t,r),.004],[...arc(t+.241,r),r*.469],[...arc(t+.602,r),.003]],light);
    }
    const corner=arc(1.189);
    // A silver hinge and nose rest flank each open lens.
    const bridge=arc(-1.681);
    head.oval([bridge[0],bridge[1],bridge[2]-.188],[.157,.237,.198],light,metal,12,7);
    stroke([[...corner,r],[side*4.47,-1.279,5.16,r],[side*4.78,-1.07,3.84,r],
      [side*4.96,-1.364,1.26,r*.81],[side*4.94,-1.84,-.27,r*.48]],dark);
    head.oval([side*4.435,-1.51,5.179],[.211,.193,.264],dark,metal,14,8);
    for(const y of [-1.446,-1.612]){
      head.oval([side*4.487,y,5.432],[.056,.048,.048],light,metal,10,6);
    }
    stroke([[side*4.456,-1.399,5.059,.022],[side*4.769,-1.321,4.089,.064],
      [side*4.922,-1.348,3.112,.028],[side*5.031,-1.453,1.215,.008]],light);
  }
  stroke([[-.42,-1.83,5.94,r],[-.27,-1.53,6.04,r],[0,-1.49,6.08,r],
    [.27,-1.53,6.04,r],[.42,-1.83,5.94,r]],dark);
}
