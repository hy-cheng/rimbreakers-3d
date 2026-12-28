import type { Vector3 } from 'three';
import { gold } from '../../2d/ink';
import { smooth, tau, type Row, type Tailor } from '../mesh';
import { carbon, linen, merlot, station } from '../trim';

// Use the original jacket panel and its sleeve spring for the woven tape,
// cuff and letters. Unprinted trim samples the clear gutter in the atlas.
export function captainSleeve(m:Tailor,rows:Row[],puff:(p:Vector3,a:number)=>void){
  const onSleeve=(y:number,a:number,d:number)=>{
    const p=station(rows,y,a,d);
    puff(p,a);
    return p;
  };
  // Follow the actual ring stations so the white tape turns with each
  // gathered fold. Let it narrow to the top of the shoulder.
  const widths=[-.34,-.306,-.238,-.205,-.127,-.063,0,.063,.127,.205,.238,.306,.34];
  const inks=[carbon,merlot,'#A5253B','#EEDADB',linen,linen,linen,linen,'#EEDADB','#A5253B',merlot,carbon];
  m.finishMask=[0,.008,.105,.37];
  const tape=rows.filter(([y])=>y>61.36).map(([y])=>widths.map(w=>{
    const middle=1.18+.07*Math.cos(.37*y)+.32*smooth((y-77)/4);
    return onSleeve(y,middle+w,.105-.106*(Math.abs(w)/.34)**7);
  }));
  m.grid(tape,a=>inks[Math.round(a*widths.length/tau-.5)],false);

  // A shallow recess under the two rolled gold edges keeps the cuff
  // readable even when the arm is raised against the key.
  const band=(a:number,h:number,d:number)=>onSleeve(72.1-.37*Math.cos(a)+h,a,d);
  const roll=[
    [-1.27,-.024],[-1.26,.167],[-1.19,.237],[-1.13,.273],[-.967,.273],[-.894,.201],
    [-.66,.2],[-.33,.2],[0,.2],[.33,.2],[.66,.2],
    [.894,.201],[.967,.273],[1.13,.273],[1.19,.237],[1.26,.167],[1.27,-.024]
  ];
  const edge=[carbon,'#90293D','#AC5619',gold,'#FFE5A4'];
  m.finishMask=p=>[0,.01,Math.abs(p.y-72.1+.109*p.z)>.93?.52:.125,.42];
  m.grid(roll.map(([h,d])=>Array.from({length:80},(_,i)=>band(i*tau/80,h,d))),
    (_,j)=>edge[Math.min(j,roll.length-2-j)]??merlot);

  // Varsity initials are built from gold cord over a darker welt. Curve
  // the strokes around the biceps instead of projecting a flat label.
  const letters=[
    [[-.14,-.62],[-.14,.62],[.38,.62],[.56,.43],[.56,.19],[.39,.024],[-.14,.024]],
    [[.19,.024],[.603,-.62]],
    [[1.15,-.62],[1.15,.62],[1.69,.62],[1.86,.46],[1.86,.18],[1.65,.012],[1.15,.012]],
    [[1.65,.012],[1.901,-.16],[1.901,-.46],[1.726,-.62],[1.15,-.62]]
  ];
  for(const [j,ink] of ['#320D20',gold].entries()){
    m.finishMask=[0,0,j?.61:.1,.14];
    for(const stroke of letters){
      const path=stroke.map(([x,y])=>band(.417+(x+.104*y)/3.44,y,j?.34:.263));
      m.cord(path,j?.108:.136,ink,7);
    }
  }
}
