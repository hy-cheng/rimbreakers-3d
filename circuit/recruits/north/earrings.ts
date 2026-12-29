import { metal } from '../../heads/styles';
import { add, tau, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, gold, line, type Sculpt } from '../../../toon/heads/sculpt';

const underside=dye(gold,'#5D2619',.88);

function stud(head:Sculpt,side:number){
  const p:Point=head.lobe?.(side)??[4.611*side,-3.949,.491];
  head.oval(p,[.191,.213,.198],underside,metal,14,8);
  head.oval(add(p,[side*.045,.02,.103]),[.157,.18,.149],gold,metal,14,8);
  head.oval(add(p,[.019,.092,.229]),[.059,.066,.048],'#FFFAEB',line,8,6);
  return p;
}

export function ring(head:Sculpt,side:number,w:number,h:number,gauge=.102){
  const p=stud(head,side),finish=head.pendant(p);
  const arc=(a:number,lift:number):Point=>add(p,[
    side*(w*Math.sin(a)+.09*(1-Math.cos(a))),-h*(1-Math.cos(a)),-.68*w*Math.sin(a)+lift,
  ]);
  const path:Knot[]=Array.from({length:21},(_,i)=>[...arc(i*tau/20,0),gauge+.021]);
  head.tube(path,underside,metal,undefined,2,8);
  head.tube(path.map(([x,y,z])=>[x,y,z+.051,gauge]),gold,metal,undefined,2,9);
  for(const a of [.44,3.42,5.18]){
    head.tube([[...arc(a,gauge+.039),.007],[...arc(a+.3,gauge+.053),gauge*.47],
      [...arc(a+.616,gauge+.039),.006]],'#FFF9E5',line,undefined,3,6);
  }
  finish();
}

// Fold the two gold faces of the drop over a central ridge. Its underside
// is visible behind the lower point when the head turns past the camera.
export function pendant(head:Sculpt,side:number,triangle=false){
  const p=stud(head,side),finish=head.pendant(p);
  const z=(x:number,y:number,d:number):Point=>add(p,[side*(x-.072*y),y,-x*.483+d]);
  head.tube([[...p,.067],[...z(0,-.277,.027),.078],[...z(0,-.54,0),.05]],underside,metal);
  const width=triangle?.571:.486;
  const edge=(v:number)=>width*(triangle?1-v:1-Math.abs(2*v-1));
  for(const back of [false,true]){
    for(const s of [-1,1]){
      head.grid(3,8,(u,v)=>{
        const radius=edge(v),height=triangle?1.243:1.978;
        const d=(back?-.59:.74)*(1-u)*radius;
        const light=u<.2&&s<0?'#FFF9DE':gold;
        const tint=back?underside:dye(light,underside,s<0?.039:.43);
        return {p:z(s*u*radius,-.356-height*(1-v),d),c:tint,art:metal};
      },false,(s*side<0)!==back);
    }
  }
  for(const s of [-1,1]){
    const start=z(s*width,-(triangle?1.599:1.345),0),end=z(0,-.356,0);
    head.tube([[...start,.041],[...end,.031]],underside,metal,undefined,1,7);
    if(!triangle)head.tube([[...start,.039],[...z(0,-2.334,0),.03]],underside,metal,undefined,1,7);
  }
  if(triangle)head.tube([[...z(-width,-1.599,0),.049],[...z(width,-1.599,0),.049]],underside,metal,undefined,1,7);
  finish();
}
