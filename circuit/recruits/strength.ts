import type { Body } from '../../toon/roster';
import type { athleteKit } from '../../toon/kit';
import { bell, smooth } from '../../toon/mesh';

// Keep a muscular arm wide through the wrist. The standard hand mesh is
// shared with the lightest builds, so a direct join leaves a sudden step.
// Shape both edges of each band before binding the moving forearm surface.
export function shapeArms(b:Body,k:ReturnType<typeof athleteKit>){
  const load=smooth((b.muscle-1.14)/.56);
  if(!load)return;
  const flex=b.shortSleeve?0:load;
  const bones=k.joints.map(j=>/^(upperarm|lowerarm|metacarpal|finger|wrist)/.test(j.name));
  const scale=(y:number,front:boolean)=>{
    const base=(b.muscle-1);
    const wrist=smooth((y-44.95)/3.87)*smooth((55.8-y)/5.76);
    const girth=1+base*smooth((y-49.4)/5.5);
    const gradual=1+base*smooth((y-46.5)/9.28);
    // Round the crease into the palm and ease out the source rig's
    // extra radial bulge at the wristband. Wider arms need a longer roll.
    const crease=.249*bell(y-49.84,1.09);
    const roll=base*(.242*bell(y-52.09,1.09)+.111*bell(y-53.43,1.25));
    const radius=1+load*(.264*wrist+crease-roll+(gradual/girth-1)*.53*smooth((y-47.5)/3.2));
    // Biceps and triceps peak at different heights. Taper the elbow
    // before the surface joins the moving shoulder.
    const shape=bell(y-(front?68.18:66.85),front?2.48:2.18)*smooth((71.1-y)/1.65);
    return radius+flex*(front?.092:.134)*shape;
  };
  for(const mesh of [k.skin,...k.garments.values()]){
    if(mesh!==k.skin&&!mesh.name.endsWith(' / cuff')&&!mesh.name.endsWith('shoulder join')&&
      !(b.shortSleeve&&mesh.name.endsWith(' / arm')))continue;
    const {position:p,normal:n,skinIndex:idx}=mesh.geometry.attributes;
    for(let j=0;j<p.count;j++){
      const y=p.getY(j);
      if(y<=44.95||y>=71.1||!bones[idx.getX(j)])continue;
      const x=p.getX(j),z=p.getZ(j),cx=Math.sign(x)*b.shoulder;
      const front=z>0;
      const a=scale(y,false),d=scale(y,front);
      const dx=(scale(y+.01,false)-a)*100;
      const dz=front?(scale(y+.01,true)-d)*100:dx;
      p.setXYZ(j,cx+(x-cx)*a,y,z*d);
      const nx=n.getX(j)/a,nz=n.getZ(j)/d;
      const ny=n.getY(j)-dx*(x-cx)*nx-dz*z*nz;
      const len=Math.hypot(nx,ny,nz)||1;
      n.setXYZ(j,nx/len,ny/len,nz/len);
    }
  }
}
