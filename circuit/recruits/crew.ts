import {dye,type Sculpt} from '../../toon/heads/sculpt';
import type {Knot,Point} from '../../toon/heads/mesh';
import {glasses} from './central/hardware';
import {across,Detail,frame,leather,steps} from './gear/detail';
import {shift} from './gear/surface';
import {v} from '../../toon/mesh';

const black='#131524',rim='#41495E',blue='#2CE3F6',pink='#FF3883';
const metal:Point=[.36,.05,.16];
export function hood(head:Sculpt,wide:boolean){
  // Continuous stretch fabric, pulled over the jaw and bridge of the nose.
  const point=(u:number,t:number):Point=>{
    const a=u*Math.PI*2,b=(t-.5)*3.1414,h=Math.cos(b),f=Math.cos(a);
    const w=(wide?5.68:5.17)*(1-(wide?.19:.29)*Math.max(0,-b-.22));
    const nose=Math.exp(-43*(1-f)-((b+.42)**2)*23);
    return [w*h*Math.sin(a),7.78*Math.sin(b)-.52,6.41*h*f-.26+.39*nose+Math.max(0,-b)*2.48];
  };
  head.grid(80,48,(u,t)=>{
    const a=u*2*Math.PI,side=Math.abs(Math.sin(a)),p=point(u,t);
    const turn=Math.min(1,Math.max(0,(side-.68-.25*(t-.46))*5));
    const jaw=Math.min(1,Math.max(0,(.245+.101*side-t)*27));
    const sheen=Math.exp(-32*(t-.69)**2-12*(Math.sin(a)+.56)**2);
    const base=dye(wide?'#51D32C':'#61E631','#136232',.41*turn+.49*jaw);
    return {p,c:dye(base,'#DEFFA6',.36*sheen),art:[.18,.02,.06]};
  },true);
  for(const u of [.34,.66]){
    const path:Knot[]=steps(30,t=>[...point(u,t),.065] as Knot);
    head.tube(path,'#379922',undefined,[1,0,0],2,6);
  }
}
export function actionCam(head:Sculpt,mod:boolean){
  const strap:Knot[]=steps(48,t=>[(mod?6.12:5.74)*Math.sin(t*6.283),mod?2.93:3.16,(mod?7.21:6.93)*Math.cos(t*6.283)-.42,.55] as Knot);
  head.tube(strap,black,metal,[0,1,0],2,10);
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:string)=>{
    const curve=(a:number)=>Math.sign(a)*Math.abs(a)**.29;
    head.grid(32,16,(u,t)=>{
      const a=u*6.283185,b=(t-.5)*3.1415,k=curve(Math.cos(b));
      return {p:[x+w*k*curve(Math.sin(a)),y+h*curve(Math.sin(b)),z+d*k*curve(Math.cos(a))],c,art:metal};
    },true);
  };
  for(const s of [-1,1]){
    const edge=strap.map(([x,y,z]):Knot=>[x*1.046,y+s*.42,(z+.42)*1.046-.42,.073]);
    head.tube(edge,rim,metal,[0,1,0],2,6);
    box(s*2.98,3,mod?5.94:5.76,.38,.73,.62,rim);
    box(s*2.98,3,mod?6.51:6.33,.21,.42,.12,black);
  }
  box(0,3.12,7,1.28,1,.75,rim);
  box(0,4.52,7.66,2.35,1.54,1.06,black);
  box(-1.07,4.45,8.73,.85,.76,.08,rim);
  box(-1.07,4.45,8.82,.67,.54,.04,'#498298');
  for(const [i,c] of [rim,black,'#16638B','#102439'].entries())
    head.oval([1,4.7,8.7+i*.16],[1.09-i*.17,1.09-i*.17,.28],c,metal);
  head.oval([.75,5,9.44],[.22,.18,.07],blue);
  head.oval([-1.67,5.6,8.75],[.19,.17,.1],pink);
  if(!mod)return;
  glasses(head,false);
  for(const s of [-1,1]){
    head.oval([s*6.26,-1.71,.37],[1.45,2.5,2.04],black,metal);
    head.oval([s*7.23,-1.71,.37],[.67,1.96,1.62],blue,metal);
    head.oval([s*7.56,-1.71,.37],[.48,1.55,1.31],rim,metal);
  }
  head.tube([[-7,-2,1,.19],[-6,-4,4,.18],[-3,-5,6,.16],[-1.89,-5,6.2,.17]],black);
  head.oval([-1.89,-5,6.2],[.69,.42,.43],black);
}

export function backpack(g:Detail,mod:boolean){
  const c=g.cloth,accent=mod?pink:blue;
  for(const s of [-1,1]){
    const x=(u:number)=>s*g.b.shoulder*.56+1.74*(u-.5);
    const front=steps(20,t=>steps(8,u=>c.front(x(u),(mod?68:64)+(mod?6:10)*t,.44)));
    const top=steps(32,t=>steps(8,u=>c.shoulder(x(u),Math.PI*t,.44)));
    const rear=steps(20,t=>steps(8,u=>c.front(x(u),74-10*t,.46,true)));
    g.grid([...front,...top.slice(1),...rear.slice(1)],across([black,rim,black,black,black,black,rim,black]),leather);
    g.block(g.mount(x(.5),70,.45),.94,.77,.39,[black,rim,black,accent]);
  }
  const pin=c.front(0,71,.02,true);
  const at=(y:number,d:number)=>frame(shift(pin,0,y,-d),v(-1));
  const w=mod?4.92:5.67;
  g.block(at(0,-1),w,6.87,4.3,[black,rim,black,'#242635']);
  g.block(at(-2,3.25),w-.62,3.46,1.47,[black,rim,black,'#303142']);
  g.block(at(.12,4.74),w-1.16,.18,.12,[black,rim,black,black]);
  g.block(at(3.65,3.32),1.43,.43,.16,[black,rim,black,accent]);
  g.line([at(0,4.9)(-2,0),at(0,4.9)(-2.24,-1.04)],.13,accent);
  g.line([at(0,1)(-2,6),at(0,1)(-1.46,7.74),at(0,1)(1.46,7.74),at(0,1)(2,6)],.36,black);
}
