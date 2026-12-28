import type {Air} from '../heads/strands';
import type {athleteKit} from '../kit';
import {smooth} from '../mesh';

// The panel begins at the last fixed stitch. Length controls the response
// time, and travel is the lateral throw of the loose end in model units.
const cuts={
  keys:[54,7.5,1.18], towel:[76,10,.97], belt:[60,16,1.22],
  ribbon:[60,14,1.37], bow:[60.45,5.3,.83], sideBow:[65,3,.51],
  tie:[75,16,1.11], cord:[78.3,9,.93], whistle:[79,10,.79],
  necklace:[81.6,3.6,.24], charms:[60.7,5.5,.45]
} as const;
export type GearPanel=keyof typeof cuts|'fixed';
const still=(_air?:Air)=>{};

// Register after seam duplication. An accessory and its ink share this
// buffer. Only tagged panels move, and every sample starts in bind space.
export function gearMotion(kit:ReturnType<typeof athleteKit>){
  const g=kit.garments.get('Accessories')?.geometry;
  const index=g?.index;
  if(!g||!index||!g.userData.panels)return still;
  const p=g.attributes.position,n=g.attributes.normal;
  const panels=g.userData.panels as GearPanel[];
  const updates:((air?:Air)=>void)[]=[];
  for(const group of g.groups){
    const panel=panels[group.materialIndex??0];
    if(!Object.hasOwn(cuts,panel)||panel==='fixed')continue;
    const [pin,length,travel]=cuts[panel];
    const set=new Set<number>();
    for(let i=group.start;i<group.start+group.count;i++){
      const j=index.getX(i);
      if(p.getY(j)<pin)set.add(j);
    }
    if(!set.size)continue;
    const ids=Uint32Array.from(set);
    const rest=new Float32Array(ids.length*7);
    for(let i=0;i<ids.length;i++){
      const j=ids[i],k=i*7;
      rest[k]=p.getX(j);rest[k+1]=p.getY(j);rest[k+2]=p.getZ(j);
      rest[k+3]=n.getX(j);rest[k+4]=n.getY(j);rest[k+5]=n.getZ(j);
      rest[k+6]=smooth((pin-rest[k+1])/(length*.5));
    }
    const slow=Math.min(.88,length/19);
    updates.push(air=>{
      // Both responses come from the same baked or live cloth springs.
      // A negative forward impulse seats the piece against its backing.
      const force=(i:number)=>air?air.near[i]*(1-slow)+air.far[i]*slow:0;
      const side=(force(0)*.83+force(3)*.34)*travel/length;
      const lift=Math.max(0,force(2)*.76+force(1)*.39)*travel/length;
      for(let i=0;i<ids.length;i++){
        const j=ids[i],k=i*7,x=rest[k],y=rest[k+1],z=rest[k+2];
        const dx=side*rest[k+6],dz=lift*rest[k+6];
        const scale=1/Math.sqrt(Math.max(1,dx*dx+dz*dz));
        const a=dx*scale,b=dz*scale;
        // Rotate the downward tangent, conserving length through the swing.
        const c=Math.sqrt(Math.max(0,1-a*a-b*b)),d=pin-y;
        p.setXYZ(j,x+a*d,y+(1-c)*d,z+b*d);
        const nx=rest[k+3],ny=rest[k+4],nz=rest[k+5];
        const dot=a*nx+b*nz,h=ny+dot/(1+c);
        n.setXYZ(j,nx-a*h,c*ny+dot,nz-b*h);
      }
    });
  }
  if(!updates.length)return still;
  let moving=false;
  return (air?:Air)=>{
    if(!air&&!moving)return;
    for(const update of updates)update(air);
    moving=!!air;
    p.needsUpdate=n.needsUpdate=true;
  };
}
