import {captainTrim} from './atelier/captain';
import type { Vector3 } from 'three';
import { type Body, type Colors, sides, chalk, isPro, starter } from './roster';
import { bell, blend, clamp, Joint, legJoint, mix, ring, sculpt, smooth, Tailor, tau, v, type Row } from './mesh';
import { pattern } from './fabric';
import { equipment, shortsDye } from './wardrobe';
import { foldedHood } from './hood';
import { mensUniform, trunks } from './mensUniform';
import { buckle, carbon, hoop, linen, merlot, piping, station } from './trim';
import { gold } from '../2d/ink';

export type Fitting = {bands:(number|number[])[][]};
const skinTorso=(p:Vector3)=>p.y<63.45?blend(Joint.Hip,Joint.Spine,p.y,59.5,3.95):
  p.y<79.3?blend(Joint.Spine,Joint.Chest,p.y,68,4.55):blend(Joint.Chest,Joint.Neck,p.y,82.2,2.9);

export function jersey(m:Tailor,b:Body,c:Colors,fit:Fitting) {
  if(b.mens)return mensUniform(m,b,c);
  const val=!!b.jacket, pro=isPro(b.id), {hip}=b;
  const kit=(b.outfit??equipment(b.id)),custom=starter(b.id)||!!kit;
  const shorts=shortsDye(c,kit);
  const stripe=b.id==='mina'&&c.signature?gold:c.secondary;
  const neck=c.signature?kit?.neck??stripe:stripe;
  const hemInk=c.signature?kit?.hem??chalk:chalk;
  const measured=fit.bands.map(band=>band.slice(0,4) as Row).filter(row=>row[0]>(val?57.45:59.85));
  // Scale the cross sections along the ribcage, then taper the
  // adjustment before the neck and at the hip socket.
  const breadth=b.build/(val?.962:1.015);
  for(const row of measured){
    const t=smooth((82.26-row[0])/3.4);
    row[1]*=1+(breadth-1)*t*(.53+.47*smooth((row[0]-61)/12));
    row[2]*=1+(breadth-1)*t*.61;
  }
  const rows=sculpt([...measured,[84.42,val?1.94:2.22,2.31,.16],[86.08,val?1.91:2.16,2.35,.4],
    [87.9,2.19,2.46,.49],[89.7,2.25,2.54,.54]],.32);
  function fitPoint(p:Vector3,a:number,garment=true) {
    const y=p.y, x=p.x,front=Math.max(0,Math.cos(a)),side=Math.sin(a);
    const ring=clamp((y-55)/.375,0,fit.bands.length-1.00001);
    const idx=Math.round((a+tau)*96/tau)%96;
    const offset=(j:number)=>(fit.bands[j][4] as number[])[idx]/1000;
    const relief=mix(offset(Math.floor(ring)),offset(Math.ceil(ring)),ring%1);
    const ribs=bell(y-72.8,3.1)*front;
    const plane=bell(Math.abs(x)-3.34,2.18)*.56-bell(x,1.56)*.19;
    p.z+=ribs*plane;
    // Anatomical and garment folds are in object space. Curvature catches
    // the moving key, independently of the linework registered to the UV.
    const hem=val?65.34:62.22;
    const f=bell(y-hem-1.6-.28*side+.42*Math.cos(3*a+.8),.47);
    const roll=bell(y-hem-.46+.22*side,.37);
    const tension=bell(y-hem-2.5-.34*x,.43)*front**2;
    const flare=bell(y-hem-2.7,.94)*(.098*Math.sin(6*a-.18*y)+.104*Math.sin(9*a));
    const drape=val?.45:1;
    // The tucked shirt has less fabric to roll at the lower seam.
    const fold=val?.47:.35;
    const lift=garment?relief*.86+drape*(fold*f+.33*roll+.24*tension+flare):0;
    p.z+=lift*Math.cos(a);
    p.x+=lift*side;
    if(y>76){
      p.z+=front*.14*bell(y-79.47+.036*x*x,.34);
      if(y<86)p.z+=.113*bell(Math.abs(x)-1.47,.48)*bell(y-82.37,2.38)*front;
      p.y+=.22*bell(y-79,1.62)*Math.abs(side);
    }
  }
  const beltLow=val?57.56:59.91,beltTop=val?60.54:62.16;
  m.bind=skinTorso;
  const front=(y:number,a:number,raise:number,cloth=true)=>{
    const p=station(rows,y,a,raise);fitPoint(p,a,cloth);return p;
  };
  const span=(steps:number,fn:(t:number,a:number)=>Vector3,segments=128)=>
    Array.from({length:steps+1},(_,j)=>Array.from({length:segments},(_,i)=>fn(j/steps,-Math.PI*.5+i*tau/segments)));
  // The neck and clavicles are a single surface. Only keep the areas of
  // skin visible at the armhole, neckline and crop in the chosen outfit.
  m.panel('torso');
  m.finishMask=p=>[1,.48*smooth((77.91-p.y+.42*p.z)/3.16)*smooth((Math.abs(p.x)-4.49)/2.37)+.094*bell(p.y-85.84,1.25)+.12*bell(p.y-65,1.3)+.06*bell(p.y-60.48,.92),.015,.69];
  if(val)m.print=pattern('torso');
  m.grid(span(66,(t,a)=>{
    const p=front(mix(70.53,89.6,t),a,-.04,false);
    if(!val){
      // The underarm turns inward behind the raised binding.
      const side=Math.sin(a);
      const hollow=smooth((Math.abs(side)-.748)/.242)*bell(p.y-74.76,2.47);
      p.x-=.98*hollow*side;
      p.z-=.51*hollow*Math.cos(a);
    }
    return p;
  },val?128:160),b.skin);
  if(val){
    // Start the exposed stomach on the uppermost binding. The rolled
    // waist is rigid on the pelvis. Ease into the first spine joint only
    // after that shared edge, so a forward lean never covers the stripe.
    const lip=beltTop+.092;
    m.bind=p=>p.y<=lip+.0001?Joint.Hip:
      p.y<63.45?blend(Joint.Hip,Joint.Spine,p.y,(lip+63.45)*.5,(63.45-lip)*.5):skinTorso(p);
    m.grid(span(29,(t,a)=>{
      if(!t)return waist(lip,a,.215);
      const y=mix(lip,66.55,t);
      return front(y,a,-.04+.241*(1-smooth((y-lip)/1.09)),false);
    }),b.skin);
    m.bind=skinTorso;
  }
  m.print=undefined;
  const highNeck=b.id==='ish';
  if(highNeck||(!val&&!custom)){
    m.panel('collar');
    m.finishMask=[0,.066,.02,.51];
    m.print=pattern('collar');
    m.grid(span(61,(t,a)=>{
      const side=Math.abs(Math.sin(a));
      const low=73.41+8.32*smooth((side-.42)/.4)-1.31*Math.max(0,Math.cos(a))*bell(side-.69,.12);
      // Tuck Ish's insert under the cord on both shoulders.
      const tuck=highNeck ? .58*smooth((side-.74)/.14)*smooth(1-t/.26) : 0;
      const y=mix(low,83.71,t)-tuck;
      return front(y,a,.093+.079*bell(y-80.25,2.51)*Math.max(0,Math.cos(a))**2,false);
    },160),highNeck?b.gear!:'#153F41');
    m.print=undefined;
    const roll=highNeck?['#222133','#3E3D51','#353446','#1D1E2B']:
      ['#143E40','#224C4A','#204645','#0D3037'];
    m.grid(span(4,(t,a)=>front(83.44+.38*t,a,.067+.092*Math.sin(Math.PI*t),false)),
      (_,j)=>roll[j]);
  }
  // The neckline and armholes have separate edges. Both shoulders
  // start and end on exact columns of the 128-point chest rings.
  const narrow=b.id==='mina'||b.id==='camille';
  const sleeved=(s:number)=>b.shortSleeve||(val&&s>0);
  const outerColumn=21,innerColumn=narrow?5:6;
  const inside=tau*innerColumn/128, outside=tau*outerColumn/128;
  function neckLine(a:number) {
    const arc=Math.asin(Math.min(1,Math.abs(Math.sin(a))));
    const rear=Math.cos(a)<0;
    const collar=rear?79.62:78.16;
    if(arc<=inside){
      const centre=rear?79.06:val?76.75:b.id==='amara'?76.52:76.74;
      const t=arc/inside;
      return mix(centre,collar,rear||b.id==='mina'?t*t:t);
    }
    // A sleeve has no exposed armhole. Continue every chest column to
    // the neck in one shell, including cloth beneath the raised armpit.
    if(sleeved(Math.sin(a)))return mix(collar,81.96,smooth((arc-inside)/1.04));
    if(arc<=outside)return mix(collar,rear?77.63:76.82,(arc-inside)/(outside-inside));
    return mix(rear?77.63:76.82,val?72.68:73.64,smooth((arc-outside)/(Math.PI/2-outside)));
  }
  const hem=(a:number)=>val?65.17-.16*Math.cos(2*a)+.105*Math.cos(a):61.75+.12*Math.cos(3*a)-.24*Math.sin(a);
  const rise=(a:number,t:number)=>.145+.07*Math.sin(a*3+1.3)*(1-t)+
    (val?.28:.48)*bell(t-.089,.091)+.068*Math.sin(5*a+.7)*bell(t-.21,.15);
  m.panel('vest');
  m.print=pattern('vest');
  m.finishMask=p=>[0,.083*bell(p.y-(val?65.27:62.1),.91),.099,.83];
  // The high waistband holds the shirt in place through a deep bend.
  // Fold the bottom of the jersey into that exact rolled edge, then
  // ease the print back to its original height below the chest.
  const tucked=(a:number)=>waist(beltTop+.092,a,.215);
  const body=(t:number,a:number)=>{
    let y=mix(hem(a),neckLine(a),t);
    if(!val&&t<.23)y+=(tucked(a).y+.38-hem(a))*(1-smooth(t/.23));
    const p=front(y,a,rise(a,t));
    const side=Math.abs(Math.sin(a));
    p.z+=Math.sign(Math.cos(a))*.315*bell(side-.73,.16)*smooth((y-73.92)/2.55);
    return p;
  };
  // Below the ribs, ease out of the belt weights and recover the exact
  // chest twist. Carrying the pelvic shift higher drives the folded side
  // panel into the ball when the arm traps it against the ribs.
  if(!val)m.bind=p=>{
    if(p.y<65.35)return blend(Joint.Hip,Joint.Spine,p.y,64.05,1.3);
    if(p.y>=67.2)return skinTorso(p);
    const y=mix(63.45,p.y,smooth((p.y-65.35)/1.85));
    return blend(Joint.Spine,Joint.Chest,y,68,4.55);
  };


  // Both halves use the same dye sheet and incoming chest columns. Split
  // only where the right shoulder passes the wrapping edge of that sheet.
  const print=pattern('vest');
  const across=outerColumn-innerColumn, along=48;
  const cut=(s:number,t:number,u:number)=>{
    const rear=t>.5,angle=mix(inside,outside,u);
    const start=rear?Math.PI-angle:angle;
    if(t===0||t===1)return body(1,s*start);
    const travel=rear?2-2*t:2*t;
    const lift=Math.sin(.5*Math.PI*travel);
    const a=s*mix(start,Math.PI/2,Math.pow(travel,1.4));
    const peak=mix(val?81.76:82.18,val?79.81:79.97,u);
    const y=mix(neckLine(s*start),peak,lift);
    const raised=.061*bell(u,.108);
    const p=front(y,a,mix(rise(s*start,1),.41+raised,lift),false);
    // Fade the measured relief into the top rather than ending it
    // abruptly at the last ring of the printed chest.
    const sample=front(y,a,rise(s*start,1),false);
    p.addScaledVector(front(y,a,rise(s*start,1)).sub(sample),1-smooth(travel*4));
    p.z+=Math.sign(Math.cos(start))*.315*bell(Math.sin(start)-.73,.16)*(1-lift);
    p.y+=lift*(.146+raised+.027*Math.cos(u*5.8));
    return p;
  };
  // Fit the entire opening as a single loop. Its front and rear arcs
  // share the last chest ring with the strap. Fair the two corners in
  // space and spread the correction inward through the cloth.
  const half=along/2,under=64-outerColumn*2;
  const rim=new Map<number,Vector3[]>();
  const at=(s:number,i:number)=>tau*s*(outerColumn+i)/128;
  for(const s of sides){
    if(sleeved(s))continue;
    const points=[
      ...Array.from({length:half},(_,i)=>cut(s,.5-i/along,1)),
      ...Array.from({length:under},(_,i)=>body(1,at(s,i))),
      ...Array.from({length:half},(_,i)=>cut(s,1-i/along,1))
    ];
    let edge=points;
    const n=edge.length;
    for(let pass=0;pass<17;pass++){
      edge=edge.map((p,i)=>p.clone().multiplyScalar(.5)
        .addScaledVector(edge[(i+n-1)%n],.25).addScaledVector(edge[(i+1)%n],.25));
    }
    rim.set(s,edge.map((p,i)=>p.sub(points[i])));
  }
  const shirt=(t:number,a:number)=>{
    const p=body(t,a);
    if(t<.73)return p;
    const d=rim.get(Math.sin(a)>0?1:-1);
    if(!d)return p;
    const i=Math.round(Math.acos(Math.cos(a))*128/tau);
    const j=clamp(i-outerColumn,0,under);
    const strength=smooth(1-Math.abs(i-outerColumn-j)/(across*.72));
    return p.addScaledVector(d[half+j],strength*smooth((t-.73)/.27));
  };
  const panel=(s:number,t:number,u:number)=>{
    const p=cut(s,t,u),d=rim.get(s)!;
    const i=Math.round((1-t)*along)+(t<=.5?-half:half+under);
    return p.addScaledVector(d[i%d.length],smooth((u-.28)/.72));
  };
  m.grid(span(64,shirt),c.primary,true,false,'shell');
  m.print=undefined;
  for(const side of sides){
    if(sleeved(side))continue;
    const strips=Array.from({length:along+1},(_,j)=>Array.from({length:across+1},(_,i)=>
      panel(side,j/along,side===1?i/across:1-i/across)));
    for(const rear of [false,true]){
      m.print=(p,n,u,t)=>{
        const a=mix(inside,outside,side===1?u:1-u);
        const offset=side*mix(a,Math.PI/2,Math.pow(rear?1-t:t,1.4))/tau;
        return print(p,n,rear?.75-offset:.25+offset,t);
      };
      m.grid(rear?strips.slice(along/2):strips.slice(0,along/2+1),c.primary,false,false,side>0?'left strap':'right strap');
    }
  }
  m.print=undefined;
  // One neckline loop returns along each shoulder. Leave the armhole
  // bound into the fabric instead of a second floating strip of white.
  const collar:Vector3[]=[];
  for(let i=0;i<24;i++)collar.push(shirt(1,mix(-inside,inside,i/24)));
  for(let i=0;i<along;i++)collar.push(sleeved(1)?
    shirt(1,mix(inside,Math.PI-inside,i/along)):panel(1,i/along,0));
  for(let i=0;i<24;i++)collar.push(shirt(1,mix(Math.PI-inside,Math.PI+inside,i/24)));
  for(let i=0;i<along;i++)collar.push(sleeved(-1)?
    shirt(1,mix(Math.PI+inside,tau-inside,i/along)):panel(-1,1-i/along,0));
  collar.push(collar[0]);
  m.finishMask=[0,.008,.074,.62];
  // Tuck the rolled binding into the nape at the shoulder turn.
  if(!val)for(const p of new Set(collar)){
    const t=smooth((p.y-80.36)/1.85);
    p.y-=t*.39;
    p.x*=1-.067*t;
  }
  m.cord(collar,val?.144:.198,val?merlot:custom?neck:'#164549',10);
  if(pro){
    const lip=collar.map(p=>p.clone().add(v(.02*p.x,.173,.027*p.z)));
    m.cord(lip,.103,c.signature?stripe:c.print,7);
  }
  if(!val&&(!b.outfit||pro)){
    // A folded facing sits on the actual contour of the sleeveless jersey.
    // Carry the trim from the side panel over the shoulder and turn it
    // underneath the arm with the same torso binding as the base fabric.
    const dye=c.signature?kit?.piping??neck:c.secondary;
    const ribbed=b.id==='ish'||b.id==='dani'||b.id==='ruby';
    for(const s of sides){
      if(sleeved(s))continue;
      const turn=(t:number)=>panel(s,t,.59).add(v(0,.085,.096*Math.cos(t*Math.PI)));
      let facing=[
        ...Array.from({length:half},(_,i)=>turn(.5-i/along)),
        ...Array.from({length:under},(_,i)=>shirt(.94,at(s,i))),
        ...Array.from({length:half},(_,i)=>turn(1-i/along))
      ];
      const count=facing.length;
      for(let j=0;j<10;j++)facing=facing.map((point,i)=>point.clone().multiplyScalar(.5)
        .addScaledVector(facing[(i+count-1)%count],.25).addScaledVector(facing[(i+1)%count],.25));
      facing.push(facing[0]);
      m.cord(facing,pro?.211:ribbed?.167:.133,dye,8);
      // Short transverse shoulder seams on the broad knit straps.
      const edge=Array.from({length:across+1},(_,i)=>panel(s,.48,.59*i/across));
      m.cord(edge,.058,c.fold,6);
      m.cord(edge.map(p=>p.clone().add(v(0,.035,.105))),.033,c.shine,5);
    }
  }
  const welt=val?[carbon,linen,linen,merlot,merlot,linen,carbon]:
    custom?[c.deep,c.fold,c.primary,c.shine,c.primary,c.fold,c.deep]:
    ['#8C3912','#F17513','#CC530F','#FC841A','#FB7713','#FA811A','#953C13'];
  m.grid(span(7,(t,a)=>{
    if(val)return front(hem(a)-.064+t*1.08,a,
      t===0?.086:rise(a,.053*t)+.092+.084*Math.sin(t*Math.PI));
    const p=tucked(a).lerp(shirt(0,a),t),roll=.092*Math.sin(t*Math.PI);
    p.x+=Math.sin(a)*roll;
    p.z+=Math.cos(a)*roll;
    return p;
  }),(_,j)=>welt[j]);
  m.bind=skinTorso;
  if(val){
    foldedHood(m,c);
    m.panel('zip');
    captainTrim(m,shirt,neckLine,hem,collar,[
      ...Array.from({length:half},(_,i)=>panel(-1,.5-i/along,1)),
      ...Array.from({length:under},(_,i)=>shirt(1,at(-1,i))),
      ...Array.from({length:half},(_,i)=>panel(-1,1-i/along,1))
    ]);
    for(const s of sides){
      // Two tapes, actual teeth and hanging sliders in a separate material.
      const zip=(t:number,offset:number,up:number)=>{
        const a=s*(1.023-.32*t+.027*Math.sin(t*6.1)+offset);
        return front(65.08+t*8.42,a,rise(a,t*.76)+.163+up);
      };
      m.finishMask=[0,.017,.19,.53];
      m.grid(Array.from({length:43},(_,i)=>[-.048,-.025,.021,.044].map(dx=>zip(i/42,dx,0))),
        a=>a<1.48?carbon:merlot,false);
      m.cord(Array.from({length:41},(_,i)=>zip(i/40,-.011,.063)),.073,gold,8);
      for(let j=0;j<33;j++){
        const t=j/33;
        m.finishMask=[0,.023,.48,.16];
        m.cord([zip(t,-.034,.098),zip(t+.002,.016,.099)],.049,gold,6);
      }
      const q=zip(.014,0,.173);
      buckle(m,q.x,q.y+.13,q.z,.22,.26,s*.12);
      hoop(m,q.x+.054*s,q.y-.53,q.z+.089,.314,.59,-s*.14,.098);
    }
  }
  m.bind=Joint.Hip;
  m.panel('belt');
  m.finishMask=[0,.061,.09,.82];
  m.print=pattern('belt');
  function waist(y:number,a:number,d:number) {
    const f=(y-beltLow)/(beltTop-beltLow);
    const q=station(rows,y,a,d+.13*Math.sin(Math.PI*f));
    if(!val)q.y+=.15*Math.cos(3*a)-.31*Math.sin(a);
    return q;
  }
  m.grid(span(13,(t,a)=>waist(mix(beltLow,beltTop,t),a,.235)),val?merlot:shorts.primary,true,false,'rib');
  m.print=undefined;
  for(const y of [beltLow,beltTop]){
    m.grid(span(3,(t,a)=>waist(y+(t-.5)*.184,a,.215+Math.sin(t*Math.PI)*.157)),
      (_,j)=>val?(j===1?merlot:carbon):custom?(j===1?stripe:shorts.deep):(j===1?'#FB8B22':'#9A3E0D'));
  }
  if(val){
    const clip=waist(59.04,.341,.49);
    buckle(m,clip.x,clip.y,clip.z,.765,.85,.055);
    // A recessed tongue through the gold frame, and four rolled eyelets
    // on the front placket. The crossed tapes pass over one another.
    m.cord([clip.clone().add(v(0,-.82,.08)),clip.clone().add(v(0,.82,.08))],.091,gold,8);
    for(const s of sides){
      for(const h of [58.37,59.75]){
        const eye=waist(h,s*.087,.35);
        hoop(m,eye.x,h,eye.z,.154,.154,0,.057);
      }
      const cord=Array.from({length:13},(_,i)=>{
        const k=i/12;
        return waist(58.37+k*1.38,s*(.087-.174*k),.42+(.19+s*.086)*Math.sin(k*Math.PI));
      });
      m.finishMask=[0,.016,.44,.34];
      m.cord(cord,.119,carbon,7);
      m.cord(cord.map(p=>p.clone().add(v(0,0,.082))),.088,gold,8);
    }
    m.panel('drawstring');
    for(const s of sides){
      const end=v(s*.665,s>0?53.87:52.69,7.52);
      const tape=Array.from({length:14},(_,i)=>{
        const t=i/13,roll=Math.sin(t*3.9+.24*s);
        const mid=v(s*(.31+.355*t+.083*roll),mix(57.86,end.y,t),
          mix(5.35,end.z,t)+.22*Math.sin(t*Math.PI));
        return [-.283,-.207,.184,.283].map(x=>
          mid.clone().add(v(x,.13*s*x,x*.47*roll+.104*(1-Math.abs(x)/.283))));
      });
      m.finishMask=[0,.04,.136,.51];
      m.grid(tape,a=>a<1?carbon:a<3?merlot:'#87182E',false);
      for(const i of [0,3])m.cord(tape.map(row=>row[i]),.041,carbon,5);
      m.finishMask=[0,0,.76,.32];
      m.cord([end.clone().add(v(0,.11,0)),end,end.clone().add(v(.03*s,-.47,.052)),
        end.clone().add(v(.03*s,-.59,.052))],[.263,.257,.212,.159],
        (_,j)=>j===0?carbon:j===2?linen:gold,8);
    }
  }

  if(kit?.trunksHem!==undefined)return trunks(m,b,shorts,hemInk,false,kit.trunksHem);

  // At the fork the closed tube opens into two distinct cut edges. Keep
  // the front and back edges separate up to the waistband. Connecting
  // the last point back to the first would slice through the whole seat.
  const seat:Vector3[][]=[],frontJoin:Vector3[][]=[];
  const end=val?47.56:50.04;
  const shortWeight=(p:Vector3,s:typeof sides[number])=>{
    const tuck=smooth((p.y-end-1.81)/3.45)*smooth((3.72-Math.abs(p.x))/3.41);
    return blend(legJoint(s),Joint.Hip,p.y+6.12*tuck,val?53:54.52,val?4.6:4.8);
  };
  const lining=new Map<number,Vector3[]>();
  m.panel('shorts');
  for(const s of sides) {
    const xs=s*hip, belt=val?57.88:60.23;
    const r=hip+.14;
    const cuff=sculpt([[end,r*.997,5.77,.28,xs],[end+.18,r*1.012,5.92,.27,xs],
      [end+1.38,r*1.023,5.96,.29,xs],[end+2.13,r*.997,5.83,.23,xs],
      [53.09,r*.998,5.98,-.12,xs],[54.73,r*.97,5.83,-.23,xs],
      [56.43,r*.934,5.58,-.35,xs],[belt+.14,r*.833,5.23,-.29,xs]],.33);
    const fitShort=(p:Vector3,a:number)=>{
      const y=p.y,t=smooth((y-end-1.94)/3.39),f=1-smooth((y-end)/5);
      const out=Math.sin(a)*s, front=Math.cos(a);
      const u=clamp(.5+(s===1?a-Math.PI/2:Math.PI*1.5-a)/tau);
      const w=mix(val?9.61:9.82,val?7.82:7.85,smooth((y-51)/(belt-51)));
      const d=mix(6.62,val?5.17:5.33,smooth((y-52)/(belt-52)));
      const radius=val?.22*bell(y-53.81-out*.33+1.21*front,.45)
        :.134*bell(y-53.91-out*1.26+1.01*front+s*.24,.83)*smooth((out+.78)/.82);
      const relief=radius
        +.23*bell(y-51.58-1.06*out+.48*front,.38)*Math.max(front,0)
        +.14*bell(y-54.5,2.34)*Math.sin(a*4+.36*y)
        +.1*bell(y-end-.99,.22);
      p.x=mix(p.x,s*w*Math.sin(Math.PI*u),t)+Math.sin(a)*relief*(1-t*.79);
      p.z=mix(p.z,d*Math.cos(Math.PI*u)-.38,t)+front*relief;
      // The fabric bridges the inner seam when the hip folds up.
      p.z-=.334*bell(y-end-.96,1.48)*Math.max(0,-front)*smooth((.29-out)/.93);
      p.y+=f*((val?.64:1.1)*out+.24*Math.cos(2*a+.48)+.1*Math.sin(4*a));
      // Sink the crotch corner and roll the binding into the lining.
      if(y<end+.06){p.x-=Math.sin(a)*.16;p.z-=front*.31;}
    };
    m.bind=p=>shortWeight(p,s);
    m.finishMask=p=>[0,.12*bell(p.y-belt,.73)+(val?.21:.085)*bell(p.x,1.38),.095,.9];
    m.print=pattern('shorts',s<0,b.id==='tala');
    const fork=cuff.findIndex(r=>r[0]>end+1.94)-1;
    const cut=cuff.map((r,j)=>Array.from({length:65},(_,i)=>{
      const a=-s*Math.PI/2+i*tau/64,p=ring(r,a);
      fitShort(p,a);
      if(i===0||i===64){
        p.x=s*0.03;
        if(j>=fork){
          const rows=i===(s<0?64:0)?frontJoin:seat;
          (rows[j-fork]??=[])[s>0?1:0]=p;
        }
      }
      return p;
    }));
    m.grid(cut,shorts.primary,false,false,'hem');
    m.print=undefined;
    if(val){
      // Wrap the side insert directly onto the cut rows. It shares both
      // the thigh blend and the hem flare, including the lifted corner.
      const facing=cut.slice(5,-1).map((row,j)=>{
        const t=j/(cut.length-7);
        const width=6.6-3.55*t+1.16*Math.sin(Math.PI*t)+1.64*bell(t,.16);
        const edge=(col:number,d:number)=>{
          const i=Math.floor(col),a=-s*Math.PI/2+col*tau/64;
          return row[i].clone().lerp(row[i+1],col-i).add(v(d*Math.sin(a),0,d*Math.cos(a)));
        };
        const face=Array.from({length:15},(_,i)=>edge(32+width*(i/7-1),.155));
        const trim=(sign:number)=>[.12,.33,.48,.76,.88].map((u,i)=>
          edge(32+sign*(width+u),[.2,.236,.26,.228,.06][i]));
        return [...trim(-1).reverse(),...face,...trim(1)];
      });
      m.finishMask=[0,.018,.112,.31];
      m.grid(facing,a=>{
        const i=Math.floor(a*25/tau),edge=Math.min(i,23-i);
        return edge===0||edge===4?carbon:edge<4?linen:merlot;
      },false);
      m.cord(facing[0],.087,linen,6);
      for(const i of [5,19])m.cord(facing.map(row=>row[i]),.048,'#A13345',5);
    }
    const rim=[...cuff.filter(row=>row[0]<end+(val?1.18:1.39))];
    const hem:Row[]=[
      [end+.16,r*.79,5.04,.26,xs],
      ...rim.map(([y,w,d,z,x])=>[y,w+.09,d+.107,z,x] as Row)
    ];
    m.finishMask=[0,.01,.057,.7];
    const edge:Vector3[]=[];
    lining.set(s,edge);
    m.loft(hem,(_,i)=>i===0?carbon:i===hem.length-2?(val?merlot:custom?shorts.seam:'#983712'):val?linen:hemInk,64,(p,a,j)=>{
      fitShort(p,a);
      if(j===0)edge.push(p);
    },-s*Math.PI/2);
  }
  // The U-shaped seam shares the edge weights at each panel and narrows
  // into a single stitch at the belt. The folded underside stays dark.
  m.panel('inset');
  m.bind=p=>shortWeight(p,p.x<0?-1:1);
  m.finishMask=p=>[0,.14+.19*bell(p.y-end-2.1,2.6),.014,.07];
  m.grid([...seat.reverse(),...frontJoin.slice(1)],b.id==='mina'&&c.signature?gold:shorts.fold,false);
  if(val){
    m.panel('strap');
    m.bind=p=>blend(Joint.RThigh,Joint.Hip,p.y,53,4.6);
    // Front of the belt, then the actual rolled trouser profile. The
    // fourth term is the surface slope across the width of the strap.
    const strap=[
      [-2.74,59.84,4.86,.25],[-3.75,58.61,4.81,.36],[-4.63,57.55,4.78,.46],
      [-5.23,56.44,4.53,.54],[-5.77,55.07,4.74,.65],[-6.08,53.91,4.99,.72],
      [-6.43,52.66,5.24,.71],[-6.79,51.11,5.39,.58],[-6.97,49.74,5.77,.49],
      [-7.13,48.52,6.07,.62],[-7.24,47.34,5.98,.57],[-7.28,46.54,5.59,.52]];
    const chain=(x:number,d:number)=>strap.map(([u,y,z,slope])=>v(u+x,y,z+d+x*slope));
    m.finishMask=[0,.015,.23,.52];
    m.grid([chain(-.72,.01),chain(-.6,.062),chain(.56,.073),chain(.72,.01)],merlot,false);
    m.grid([chain(.72,.01),chain(.58,-.122),chain(-.58,-.122),chain(-.72,.01)],carbon,false);
    for(const s of sides){
      piping(m,chain(s*.72,0),carbon,.082);
      piping(m,chain(s*.6,.08).slice(3),gold,.062);
    }
    buckle(m,-4.52,57.46,5.24,.94,.78,.72);
    hoop(m,-6.72,53.82,5.1,.65,.86,-.65,.12);
    // Fold the leather back over the keeper. The end ferrule follows
    // the same swinging strap as the contrasting edge tape.
    const cap=(i:number)=>[-.75,-.5,.5,.75].map(x=>chain(x,.158)[i]);
    m.finishMask=[0,.012,.71,.39];
    m.grid([cap(10),cap(11)],gold,false);
    m.cord(cap(10),.075,carbon,6);
    m.cord(cap(11),.061,linen,6);
    for(const i of [3,4,5]){
      const q=chain(0,.155)[i];
      hoop(m,q.x,q.y,q.z,.088,.101,.31,.035);
    }
    m.bind=Joint.Hip;
    m.panel('loops');
    for(const s of sides) {
      const a=s*1.17;
      m.finishMask=[0,0,.16,.47];
      m.grid(Array.from({length:10},(_,i)=>[-.069,.069].map(dx=>waist(57.64+i*.326,a+dx,.389))),merlot,false);
    }
  }
  return lining;
}
