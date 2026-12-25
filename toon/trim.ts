import { CatmullRomCurve3, type Vector3 } from 'three';
import { gold } from '../2d/ink';
import { Tailor, v, type Row, section, tau } from './mesh';
export const merlot='#540A22',carbon='#271323',linen='#FFFAEF';

export function piping(m:Tailor,path:Vector3[],color:string,radius:number,detail=3,round=9){
  const steps=Math.max(path.length-1,detail*(path.length-1));
  m.cord(new CatmullRomCurve3(path).getPoints(steps),radius,color,round);
}
export function hoop(m:Tailor,x:number,y:number,z:number,w:number,h:number,tilt:number,r:number,color=gold){
  const sn=Math.sin(tilt),cs=Math.cos(tilt);
  const loop=(d:number)=>Array.from({length:49},(_,j)=>{
    const a=j*tau/48,dx=Math.cos(a)*w,dy=Math.sin(a)*h;
    return v(x+dx*cs-dy*sn,y+dx*sn+dy*cs,z+d);
  });
  m.finishMask=[0,0,.72,.57];
  m.cord(loop(-.023),r*1.41,carbon,9);
  m.cord(loop(.052),r,color,12);
}
export function buckle(m:Tailor,x:number,y:number,z:number,w:number,h:number,tilt=0){
  const sn=Math.sin(tilt),cs=Math.cos(tilt);
  const at=(a:number,b:number,d:number)=>v(x+a*cs-b*sn,y+a*sn+b*cs,z+d);
  const edge=(d:number)=>[[-w,-h],[w,-h],[w,h],[-w,h],[-w,-h],[w,-h]].map(([a,b])=>at(a,b,d));
  m.finishMask=[0,0,.77,.42];
  m.cord(edge(-.06),.168,carbon,11);m.cord(edge(.018),.111,gold,12);
  m.cord([at(-w,0,.036),at(w,0,.036)],.082,gold,10);
  m.cord([at(-w,h,.117),at(.17*w,h,.117)],.032,linen,8);
}
export function chevron(m:Tailor,x:number,y:number,z:number,w:number){
  for(const h of [0,.57*w]){
    const row=(height:number,d:number)=>[v(x-w,y+h-.46*w+height,z-.055+d),
      v(x,y+h+.16*w+height,z+d),v(x+w,y+h-.46*w+height,z-.055+d)];
    m.finishMask=[0,0,.47,.4];
    m.grid([row(-.102,0),row(.35*w+.065,0)],carbon,false);
    m.grid([row(0,.033),row(.31*w,.033)],gold,false);
    m.grid([row(.24*w,.041),row(.3*w,.041)],linen,false);
  }
}
export function station(rows:Row[],y:number,a:number,raise=0) {
  const [,w,d,z=0,x=0]=section(rows,y);
  return v(x+(w+raise)*Math.sin(a),y,z+(d+raise)*Math.cos(a));
}

// Rolled edging follows exactly the same profile as the joint beneath it.
export function binding(m:Tailor,rows:Row[],bottom:number,top:number,colors:string[],raise=.105,warp?:(p:Vector3,a:number)=>void){
  const shape:Row[]=[],inks:string[]=[];
  const many=Math.max(1,Math.ceil((top-bottom)/(.48*colors.length)));
  function sample(y:number,r:number,color:string){
    const t=section(rows,y);
    t[1]+=r;t[2]+=r;shape.push(t);inks.push(color);
  }
  sample(bottom+.046,-.07,colors[0]);
  sample(bottom,raise*.68,colors[0]);
  for(let k=0;k<colors.length*many;k++)
    sample(bottom+(top-bottom)*k/(colors.length*many),raise,colors[Math.floor(k/many)]);
  sample(top,raise,colors.at(-1)!);
  sample(top-.04,-.07,colors.at(-1)!);
  m.loft(shape,(_,i)=>inks[i],48,warp);
}
