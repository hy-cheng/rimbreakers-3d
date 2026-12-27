import { metal } from '../../heads/styles';
import { tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, line, type Sculpt, type Tint } from '../../../toon/heads/sculpt';

type Glass={
  // Coordinates run from -1 (bridge) to +1 (outer hinge) on each lens.
  map:(x:number,y:number)=>Point;
  corner:number;
  rim:Tint;
  gauge:number;
  polish:Tint;
  pane?:(x:number,y:number)=>Tint;
  glints?:[number,number,number,number,number][];
};

// Fit a separate return, raised frame and bowed lens in the plane of each
// pair of glasses. An open frame leaves the actual eye visible through it.
export function eyepiece(head:Sculpt,s:number,glass:Glass){
  const {map,corner,rim,gauge,polish,pane,glints=[]}=glass;
  const power=(x:number)=>Math.sign(x)*Math.abs(x)**corner;
  const edge=(a:number,r=1):[number,number]=>[r*power(Math.sin(a)),r*power(Math.cos(a))];
  const arc=(a:number,lift=0):Point=>{
    const p=map(...edge(a));
    p[2]+=lift;
    return p;
  };
  if(pane){
    for(const front of [false,true]){
      head.grid(52,13,(u,v)=>{
        const [x,y]=edge(u*tau,v),p=map(x,y);
        if(!front)p[2]-=gauge*.71;
        return {p,c:front?pane(x,y):dye(rim,'#180F22',.81),art:metal};
      },true,front===(s<0));
    }
    for(const [x,y,w,h,tilt] of glints){
      head.grid(7,5,(u,v)=>{
        const a=2*u-1,b=(2*v-1)*Math.sqrt(Math.max(.001,1-a*a));
        const p=map(x+a*w+b*h*tilt,y+b*h-a*w*tilt);
        p[2]+=.033;
        return {p,c:polish,art:line};
      },false,s<0);
    }
  }
  const frame:Knot[]=Array.from({length:49},(_,i)=>[...arc(tau*i/48),gauge]);
  head.tube(frame,dye(rim,'#140E1C',.66),metal,undefined,2,9);
  const enamel:Knot[]=frame.map(([x,y,z])=>[x,y,z+gauge*.38,gauge*.88]);
  head.tube(enamel,rim,metal,undefined,2,10);
  for(const [a,span] of [[-.964,.486],[.147,.873],[2.384,.53],[4.498,.181]]){
    head.tube([[...arc(a,gauge*1.12),.004],[...arc(a+.43*span,gauge*1.209),gauge*.331],
      [...arc(a+span,gauge*1.19),.004]],polish,line,undefined,4,6);
  }
  return arc;
}
