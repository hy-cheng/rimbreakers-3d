import type { Vector3 } from 'three';
import { gold } from '../2d/ink';
import { pattern } from './fabric';
import { armJoint, bell, blend, elbowY, kneeY, legJoint, mix, sculpt, section, smooth,
  type Row, type Tailor } from './mesh';
import { tint, wears, type Body, type Colors, type Side } from './roster';
import { shoeShinWeight } from './shoes';
import { equipment, shortsDye } from './wardrobe';

type Shape = (p:Vector3,a:number)=>void;

// Insert exact sections at a cut without keeping a near-coincident row.
// Adjacent materials sample the same profile, winding and skin weights.
function span(rows:Row[],lo:number,hi:number,...extra:number[]) {
  const cuts=[lo,...extra,hi];
  return [...cuts.map(y=>section(rows,y)),...rows.filter(([y])=>
    y>lo&&y<hi&&cuts.every(t=>Math.abs(y-t)>.09))].sort((a,b)=>a[0]-b[0]);
}

// The weighted forearm ends one unit before this opening. Only the inside
// edge of the roll meets the skin bridge. The raised lip and the rest of
// the sleeve are successive rings of the same surface, including the elbow.
export function mensSleeve(m:Tailor,b:Body,s:Side,c:Colors,arm:Row[],shape:Shape) {
  const kit=(b.outfit??equipment(b.id))!;
  const hem=kit.sleeveBase!,dye=kit.sleeveColor!;
  const varsity=b.id==='teo',windbreaker=b.id==='rio',track=b.id==='kenzo';
  const gathered=varsity||windbreaker||track;
  const width=track?2.53:gathered?1.84:b.id==='ari'?1.57:.93;
  const cuff=varsity?(c.signature?kit.neck!:c.primary):
    windbreaker?(c.signature?kit.neck!:c.secondary):track?kit.neck!:dye;
  const bone=armJoint(s);
  const rows=span(arm,hem,arm.at(-1)![0],hem+.13,hem+.36,hem+.71,hem+width-.13,
    hem+width,hem+width+.22,hem+width+.54);
  const swell=gathered?(c.signature?1:.55):0;
  const crease=tint(cuff,'#090D16',.26);
  const seam=tint(dye,'#090D16',.15);
  const color=(a:number,j:number)=>{
    const y=(rows[j][0]+rows[j+1][0])*.5,h=y-hem;
    if(h<.13||Math.abs(h-width+.065)<.066)return crease;
    if(h<width)return varsity&&h>.36&&h<.71?dye:cuff;
    if(h<width+.22)return seam;
    // Cut the signature jacket panels into the same continuous sleeve.
    // Keep the piping lengthwise so the elbow has no separate binding.
    if(c.signature&&gathered){
      const lane=Math.atan2(Math.cos(a),s*Math.sin(a));
      if(varsity&&Math.abs(lane)<.68){
        if(lane>.56)return gold;
        return lane>.33&&lane<.45?dye:cuff;
      }
      if(windbreaker){
        if(lane>.11&&lane<.45)return kit.piping!;
        if(y>66.17&&y<71.12)return cuff;
      }
      if(track){
        if(lane>-.56&&lane<.79)return lane>.44&&lane<.67?kit.piping!:cuff;
        if(lane<-1.91&&y<64.12)return cuff;
      }
    }
    return dye;
  };
  const sleeve=(p:Vector3,a:number)=>{
    const y=p.y,h=y-hem,side=Math.sin(a)*s;
    const roll=smooth(h/.18)*(1-smooth((h-width+.12)/.27));
    const loose=smooth((h-width)/.63)*swell;
    const under=smooth((h-width-.12)/1.97);
    const k=b.muscle;
    // Radii and centre offsets at the exposed ends include the taper
    // of the donor muscle into the unscaled wrist and palm.
    const [rx,rz,dx,dz]=track?[1.22,1.17,-.02,.03]:
      gathered?[1.76,1.81,-.04,-.17]:hem<elbowY?[1.58,1.7,-.09,-.07]:
      [2.11,2.52,-.03,-.08];
    p.x=mix(s*(b.shoulder+k*dx)+k*rx*Math.sin(a),p.x,under);
    p.z=mix(k*(dz+rz*Math.cos(a)),p.z,under);
    const bent=bell(y-elbowY,2.14);
    const fold=.36*bell(h-width-1.03+.54*side,.47)
      -.19*bell(h-width-2.04-.52*side,.57)+.27*bell(y-66.8+.94*side,.72)
      +.12*Math.sin(3*a*s+.95*y)*bell(y-65,4.87);
    const ease=.13+.68*loose+.32*loose*bell(h-width-1.3,1.63);
    const rib=.14+(gathered?.034:.012)*Math.cos(a*24);
    const lift=roll*rib+under*.045+loose*fold+
      ease*smooth(h/.49)*(1-.27*bent);
    const radius=lift*smooth((80.31-y)/3.32);
    p.x+=radius*Math.sin(a);p.z+=radius*Math.cos(a);
    if(c.signature&&windbreaker){
      // Tilt the upper-arm panel with the cut of the windbreaker front.
      p.y+=1.43*side*bell(y-69,4.25)*smooth((y-63)/2.93)*smooth((77-y)/3.72);
    }
    shape(p,a);
  };
  m.panel('arm');
  m.bind=p=>blend(bone+1,bone,p.y,elbowY,gathered?4.43:3.72);
  m.finishMask=(p,n)=>[0,.17*bell(p.y-hem-width,.25)+.12*bell(p.y-elbowY,.89)*Math.max(n.z,0),
    gathered?.13:.061,.76-.5*smooth((p.y-76.24)/3.55)];
  m.loft(rows,color,56,sleeve,0,true);
}

// The lining is stitched to the top ellipse by the kit fitter. Keep that
// ellipse level and put the knee and ankle creases below the seam.
function trousers(m:Tailor,b:Body,s:Side,top:number,ankle:Row,dye:string,original:boolean) {
  const x=b.hip*s,k=b.hip/5,cargo=original&&b.id==='bo';
  const rows=sculpt([
    ankle,[9.13,2.05,2.39,-.18,x],[10.65,2.18,2.47,-.22,x],
    [11.43,2.2,2.49,-.23,x],[12.31,2.74*k,3.11*k,-.34,x+.14*s],
    [14.79,2.89*k,3.36*k,-.47,x+.08*s],[18.4,3.21*k,3.76*k,-.66,x+.17*s],
    [23.04,3.43*k,3.94*k,-.68,x+.21*s],[27.18,3.18*k,3.61*k,-.31,x+.12*s],
    [30.67,3.02*k,3.33*k,.03,x],[32.4,3.12*k,3.61*k,.24,x],
    [35.92,3.49*k,3.89*k,.14,x-.08*s],[39.92,3.99*k,4.44*k,.17,x+.05*s],
    [44.15,4.34*k,4.92*k,.25,x+.04*s],[top,.9*b.hip,5.29,.24,x],
  ],.48);
  const cuff=tint(dye,'#090D16',.27);
  m.finishMask=p=>[0,.13*bell(p.y-11.47,.37)+.06*bell(p.y-30.47,.64),.075,.82];
  m.loft(rows,(_a,_j,y)=>y<11.44?cuff:dye,56,(p,a)=>{
    const y=p.y,out=Math.sin(a)*s,z=Math.cos(a);
    const fold=.37*bell(y-12.99-out*.62,.54)-.21*bell(y-14.01+.83*out,.51)
      +.33*bell(y-16.78+1.45*z,.88)+.23*bell(y-26.89-.93*out,.67)
      -.18*bell(y-29.09+z,.62)+.24*bell(y-35.87-1.38*out,.78)
      +.14*Math.sin(4*a*s+.43*y);
    const drape=smooth((y-11.5)/1.07)*smooth((top-y)/2.23);
    let bulge=.65*drape*fold;
    if(cargo){
      // Bo's oversize shell gathers over a narrow rib. Leave room for
      // the other knee on the inside and turn the pocket toward the front.
      const outside=smooth((out+.88)/1.34),h=y-.44*z;
      const room=.51+.56*outside+.36*bell(y-16,4.32)-.24*bell(y-32,2.63);
      const pleat=.36*bell(y-18.3+2.16*z-.91*out,.83)
        -.32*bell(y-20.2+2.56*z,.98)+.33*bell(y-29.3-1.71*out,.75);
      const panel=smooth((out-.42)/.26)*smooth((z+.55)/.32);
      const pocket=panel*smooth((h-37.4)/.59)*smooth((46.21-h)/.55);
      const flap=.39*bell(h-43.09,.35)-.17*bell(h-42.44,.28);
      bulge=drape*(room+1.38*fold+pleat)+pocket*(.85+flap);
    }
    p.x+=bulge*Math.sin(a);p.z+=bulge*z;
  },-s*Math.PI/2);
}

export function mensLeg(m:Tailor,b:Body,s:Side,top:number,leg:Row[],shape:Shape,c?:Colors) {
  const kit=(b.outfit??equipment(b.id))!;
  const bone=legJoint(s),angle=-s*Math.PI/2;
  const sock=kit.trousers?8.89:14.89;
  const [ground,stripe,rib]=kit.sock;
  const ankle=section(leg,sock);
  const foot=(y:number):[number,number,number]=>[bone+2,bone+1,shoeShinWeight(y)];
  m.bind=p=>foot(p.y);
  m.panel('sock');
  m.print=pattern('sock',s<0);
  m.finishMask=[0,.04,.049,.74];
  const knit=span(leg,leg[0][0],sock,sock-2.13,sock-1.63,sock-1.22,sock-.62,sock-.16);
  m.loft(knit,(_a,_j,y)=>{
    const h=sock-y;
    return h>1.63&&h<2.13?rib:h>.62&&h<1.22?stripe:ground;
  },56,(p,a)=>{
    // Continue the calf's anterior plane all the way through the roll.
    // The trouser cuff uses the unmodified ankle ellipse instead.
    if(!kit.trousers)shape(p,a);
    const h=sock-p.y;
    const r=.113*smooth(h/.16)*smooth((2.44-h)/.65);
    p.x+=r*Math.sin(a);p.z+=r*Math.cos(a);
  },angle);
  m.print=undefined;
  const tight=wears(b.tight,s);
  if(!tight&&!wears(b.pad,s))return;
  m.bind=p=>p.y<11.3?foot(p.y):blend(bone+1,bone,p.y,kneeY,4.09);
  if(tight&&b.threeQuarter){
    // A real bare shin below the cropped compression layer. The shared
    // donor has already been cut away for this leg, including the calf.
    m.panel('calf');
    m.print=pattern('calf',s<0);
    m.finishMask=[1,0,.018,.84];
    m.loft(span(leg,sock,24),b.skin,56,shape,angle);
  }
  m.panel('tights');
  m.print=pattern('tights',s<0);
  if(kit.trousers){
    const dye=c&&!c.signature?shortsDye(c,kit).primary:kit.tights!;
    trousers(m,b,s,top,ankle,dye,!!c?.signature);
  }else if(tight){
    const edge=b.threeQuarter?24:sock;
    m.finishMask=p=>[0,.093*bell(p.y-edge-.4,.25),.084,.86];
    m.loft(span(leg,edge,top,edge+.16,edge+.61),kit.tights!,56,(p,a)=>{
      const r=.105*smooth((p.y-edge)/.16)*(1-smooth((p.y-edge-.61)/.33));
      if(b.id==='malik'&&p.y>16&&p.y<28){
        const side=s*Math.sin(a),rear=Math.max(0,-Math.cos(a));
        const taper=smooth((p.y-16)/3)*smooth((28-p.y)/2.7);
        const belly=taper*bell(p.y-22.81-.79*side,3.32);
        p.x+=.32*belly*Math.sin(a);
        p.z-=.36*belly*rear*rear;
      }
      p.x+=r*Math.sin(a);p.z+=r*Math.cos(a);
      shape(p,a);
    },angle);
  }else{
    // These are the two physical join rings. Relief belongs to the knit
    // itself so a tucked knee never exposes a second skin or a hard disk.
    const lo=24.346,hi=35.98;
    m.finishMask=p=>[0,.064+.12*bell(Math.min(p.y-lo,hi-p.y)-.75,.19),.105,.82];
    m.loft(span(leg,lo,hi,lo+.15,lo+.58,lo+.76,hi-.76,hi-.58,hi-.15),
      b.gear!,56,(p,a)=>{
        const d=Math.min(p.y-lo,hi-p.y);
        const plate=bell(p.y-31.07,3.1)*smooth((Math.cos(a)-.58)/.29);
        const r=.04+smooth(d/.17)*(.096+.19*plate+.062*bell(d-.42,.23));
        p.x+=r*Math.sin(a);p.z+=r*Math.cos(a);
        shape(p,a);
      },angle);
  }
  m.print=undefined;
}
