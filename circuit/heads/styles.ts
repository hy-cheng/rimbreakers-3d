import { lock } from '../../toon/heads/mane';
import { mix, tau, type Point, type Knot } from '../../toon/heads/mesh';
import type { Form } from '../../toon/heads/portrait';
import { dye, gold, line, smooth, type Sculpt, type Tint } from '../../toon/heads/sculpt';
import type { OpponentId } from '../lineup';

export type Length='fringe'|'bob'|'pony'|'drape'|'crest';
export type Cut=(kit:{
  id:OpponentId;
  form:Form;
  head:Sculpt;
  loose:(mount:Length)=>Sculpt;
})=>void;
export type Hair=Parameters<typeof lock>[2];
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

// Fit the short roots over the temple, leaving the lobe and sideburn free.
// A rolled edge turns into the skin before the lowermost row of the cap.
export function roots(head:Sculpt,hair:Hair,lineAt:(c:number,a:number)=>number,bulk=.5) {
  head.grid(104,36,(u,v)=>{
    const a=(u-.5)*tau,c=Math.cos(a),s=Math.sin(a);
    const theta=mix(Math.asin(lineAt(c,a)/(6.65+bulk)),Math.PI*.4998,v);
    const lift=bulk*(.59+.4*Math.sin(Math.PI*v))-.91*smooth(.047,0,v);
    const t=Math.cos(theta);
    const grain=.5+.5*Math.cos(20*a+.63*Math.sin(6*a)+2.34*v);
    const p:Point=[s*t*(4.96+lift),Math.sin(theta)*(6.71+bulk),
      -.44+c*t*((c>0?6.09:6.12)+lift)];
    const tone=dye(hair.return,hair.base,.63*grain+.23);
    return {p,c:dye(tone,hair.light,.35*v*grain),art:[.21,0,.13]};
  },true);
}

export function hoops(head:Sculpt,width=.54,length=.86,start=-4.07) {
  for(const side of [-1,1]){
    const base:Point=[side*4.67,start,.25];
    const arc=(a:number,extra=0):Point=>[base[0]+width*Math.sin(a)+side*.2*(1-Math.cos(a)),
      start-length*(1-Math.cos(a)),base[2]-side*width*Math.sin(a)*.7+extra];
    head.oval(base,[.23,.25,.2],'#6E372B',metal,14,9);
    head.oval([base[0],start+.03,.37],[.169,.19,.16],gold,metal,14,9);
    const path:Knot[]=Array.from({length:21},(_,i)=>[...arc(tau*i/20),.114]);
    head.tube(path,'#5A251A',metal,undefined,2,8);
    head.tube(path.map(([x,y,z])=>[x,y,z+.028,.099]),gold,metal,undefined,2,8);
    for(const t of [.41,2.84,4.31]){
      head.tube([[...arc(t,.13),.004],[...arc(t+.22,.13),.045],
        [...arc(t+.52,.13),.006]],'#FFF5E3',line,undefined,3,6);
    }
  }
}

// Continuous wire frames with open lenses. The bridge clears the nose
// while both temples curve back to the actual ear seats.
export function spectacles(head:Sculpt,round:boolean) {
  const dark=round?'#171118':'#3C3235';
  const light=round?'#70616A':'#B29990';
  const w=round?1.94:1.87,h=round?1.83:1.38,r=round?.19:.139;
  const cx=round?2.26:2.28;
  const depth=(x:number)=>5.96-.034*x*x;
  const stroke=(path:Knot[],tint:Tint)=>head.tube(path,tint,metal,undefined,2,9);
  for(const side of [-1,1]){
    const power=(t:number)=>round?t:Math.sign(t)*Math.abs(t)**.58;
    const arc=(t:number,raise=0):Point=>{
      const x=cx+w*power(Math.sin(t));
      return [side*x,-2.16+h*power(Math.cos(t))+.087*(x-cx),depth(x)+raise];
    };
    const path:Knot[]=Array.from({length:41},(_,i)=>[...arc(tau*i/40),r]);
    stroke(path,dark);
    for(const t of [-.99,.31,2.47]){
      stroke([[...arc(t,r),.003],[...arc(t+.241,r),r*.313],[...arc(t+.602,r),.003]],light);
    }
    const corner=arc(1.23);
    stroke([[...corner,r],[side*4.47,-1.51,5.16,r],[side*4.78,-1.37,3.84,r],
      [side*4.96,-1.49,1.26,r*.81],[side*4.94,-1.84,-.27,r*.48]],dark);
    head.oval([side*4.39,-1.51,5.22],[.17,.18,.15],light,metal,12,7);
  }
  stroke([[-.42,-1.83,5.94,r],[-.27,-1.53,6.04,r],[0,-1.49,6.08,r],
    [.27,-1.53,6.04,r],[.42,-1.83,5.94,r]],dark);
}
