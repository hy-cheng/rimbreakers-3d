import { bindings } from './bindings';
import {shellFold} from './captain';
import { greenhouse } from '../../greenhouse/active';
import { Vector3, type BufferGeometry } from 'three';
import type { athleteKit } from '../kit';
import { Tailor, type Cut } from '../mesh';

type Kit = ReturnType<typeof athleteKit>;
type Relief = (x:number,y:number,z:number,a:number) => number;
const peak = (d:number,w:number) => Math.exp(-(d*d)/(w*w));
const rise = (t:number) => t<=0?0:t>=1?1:t*t*(3-2*t);
const zone = (y:number,low:number,high:number,w:number) => rise((y-low)/w)*rise((high-y)/w);
// Each tuck has a broad light plane and a tighter return beneath it.
const tuck = (d:number,w:number) => peak(d,w)-.49*peak(d+w*1.18,w*.66);

// Displace in pattern space, including duplicate print vertices. Transfer the
// original smooth normal through the same warp instead of averaging across UVs.
function sculpt(g:BufferGeometry,axis:number,low:number,high:number,relief:Relief,paired=false){
  const p=g.getAttribute('position'),n=g.getAttribute('normal');
  const finish=greenhouse?g.getAttribute('tailoring'):undefined;
  const q=new Vector3(),normal=new Vector3(),u=new Vector3(),v=new Vector3(),sample=new Vector3();
  function warp(out:Vector3){
    const {x,y,z}=out, dx=x-(paired?Math.sign(x)*axis:axis),a=Math.atan2(dx,z);
    const d=relief(dx,y,z,a);
    out.x+=Math.sin(a)*d;
    out.z+=Math.cos(a)*d;
    return out;
  }
  function tangent(t:Vector3){
    sample.copy(q).addScaledVector(t,-.035);
    t.multiplyScalar(.035).add(q);
    warp(t).sub(warp(sample));
  }
  for(let i=0;i<p.count;i++){
    q.fromBufferAttribute(p,i);
    if(q.y<=low||q.y>=high)continue;
    normal.fromBufferAttribute(n,i);
    u.set(0,1,0);
    if(Math.abs(normal.y)>.9)u.set(1,0,0);
    u.cross(normal).normalize();
    v.crossVectors(normal,u);
    tangent(u);tangent(v);
    normal.crossVectors(u,v).normalize();
    // Only the sunken half of each tuck receives contact shade. Retain
    // stronger seam masks and untouched skin on shared sleeve pieces.
    const dx=q.x-(paired?Math.sign(q.x)*axis:axis);
    const radius=finish?Math.hypot(dx,q.z):0;
    warp(q);
    if(finish&&finish.getX(i)<.05){
      const shrink=radius-Math.hypot(q.x-(paired?Math.sign(q.x)*axis:axis),q.z);
      if(shrink>0)finish.setY(i,Math.max(finish.getY(i),.165*rise(shrink/.155)));
    }
    p.setXYZ(i,q.x,q.y,q.z);
    n.setXYZ(i,normal.x,normal.y,normal.z);
  }
  p.needsUpdate=n.needsUpdate=true;
  g.boundingBox=g.boundingSphere=null;
}

// Follow the real cut panels, including their non-horizontal hems. Every stitch
// takes its two end bindings directly from the underlying cloth quad. The
// shared geometry stays in place for the contour pass and kit disposal.
function topstitch(g:BufferGeometry,panel:'vest'|'jacket'|'belt'){
  const m=new Tailor();
  m.include(g.clone());
  const p=g.getAttribute('position'),n=g.getAttribute('normal');
  const b=g.getAttribute('skinIndex'),w=g.getAttribute('skinWeight');
  const anchors:number[]=[];
  const width=panel==='jacket'?64:128;
  const id=(x:number,y:number)=>g.index!.getX(6*(y*width+x%width));
  const point=(i:number)=>new Vector3().fromBufferAttribute(p,i)
    .addScaledVector(new Vector3().fromBufferAttribute(n,i),.032);
  m.finishMask=[0,.02,.135,.83];
  function line(x:number,y:number,count:number,vertical=false){
    for(let k=0;k<count;k++){
      const i=id(x,y);
      if(vertical)y++;else x++;
      const j=id(x,y);
      const a=point(i),z=point(j);
      if(a.distanceToSquared(z)>1)continue;
      m.bind=q=>{
        const v=q.distanceToSquared(a)<q.distanceToSquared(z)?i:j;
        anchors.push(v);
        return 0;
      };
      m.cord([a.clone().lerp(z,.11),a.clone().lerp(z,.88)],.036,
        panel==='belt'?'#AF5362':'#F87962',5);
    }
  }
  if(panel==='jacket'){
    line(0,9,64);
    line(40,10,43,true);
    line(41,10,43,true);
  }else if(panel==='vest'){
    // Shoulder yoke across the back, ending at the two armholes.
    line(74,48,44);
    line(74,49,44);
    line(0,8,128);
  }else{
    line(0,2,128);
    line(0,11,128);
  }
  const sewn=m.finish();
  // The third and fourth channels include sleeve and blouse springs.
  for(let i=0;i<anchors.length;i++){
    const v=anchors[i],j=p.count+i;
    sewn.attributes.skinIndex.setXYZW(j,b.getX(v),b.getY(v),b.getZ(v),b.getW(v));
    sewn.attributes.skinWeight.setXYZW(j,w.getX(v),w.getY(v),w.getZ(v),w.getW(v));
  }
  for(const [k,a] of Object.entries(sewn.attributes))g.setAttribute(k,a);
  g.setIndex(sewn.index);
  sewn.dispose();
  g.boundingBox=g.boundingSphere=null;
}

// Read the actual lower edge after dressing. Ro's frayed hem and Imani's
// cropped panel terminate well above the waist of a tucked jersey.
function bottom(g:BufferGeometry,clothOnly=false){
  const p=g.getAttribute('position');
  const finish=g.getAttribute('tailoring');
  let y=Infinity;
  for(let i=0;i<p.count;i++){
    if(!clothOnly||finish.getX(i)<.5)y=Math.min(y,p.getY(i));
  }
  return Number.isFinite(y)?y:0;
}

// A worn ivory facing, with uneven short loops extending past the rim.
// Register in the same 26 by 28 unit front/back panels at either resolution.
function rawHem(kit:Kit){
  const tex=kit.textures.get('vest');
  if(!tex)return;
  const sheet=tex.image as HTMLCanvasElement;
  const c=sheet.getContext('2d');
  if(!c)return;
  c.save();
  c.setTransform(sheet.width/52,0,0,sheet.height/28,0,(84-65.57)*sheet.height/28);
  for(let i=0;i<272;i++){
    const x=i*52/272,wave=.092*Math.sin(x*3)+.057*Math.sin(x*11);
    const end=.17+.49*Math.sin(i*1.61+.32)**6;
    const arc=.118*Math.sin(i*4.1);
    c.lineWidth=.203;
    c.strokeStyle=i%5?'#F6E0C0':'#CFB592';
    c.beginPath();
    c.moveTo(x,wave-.27);
    c.quadraticCurveTo(x+arc,wave+.16,x+.052,wave+end);
    c.stroke();
  }
  c.restore();
  tex.needsUpdate=true;
}

// Use the material channels so the rolled thread inherits the local dye.
function binding(g:BufferGeometry,spacing:number){
  const {position:p,tailoring:f}=g.attributes;
  const rib=greenhouse&&(g.userData.cuts as Cut[]|undefined)?.find(c=>c.name==='rib');
  if(rib&&g.index){
    // The two stitches are two rows in from each edge, as in bindings().
    // Use the pattern rows even where the belt slopes or folds beneath a buckle.
    const {start,width,height}=rib;
    for(let row=1;row<height;row++){
      const distance=Math.abs(Math.min(row,height-row)-2);
      if(distance>1)continue;
      const first=start+6*width*row;
      // A print splits the back vertex into u=0 and u=1. Plain material
      // shares that vertex and must only get one coat.
      for(let x=0;x<=width;x++){
        const i=g.index.getX(first+(x===width?6*(width-1)+1:6*x));
        if(x===width&&i===g.index.getX(first))continue;
        if(f.getX(i)>.5)continue;
        if(distance===0)f.setZ(i,f.getZ(i)+.108);
        else f.setY(i,f.getY(i)+.068);
      }
    }
    f.needsUpdate=true;
    return;
  }
  const edge=bottom(g);
  for(let i=0;i<p.count;i++){
    const h=p.getY(i)-edge;
    if(h>spacing+1.1||f.getX(i)>.5)continue;
    const d=Math.min(Math.abs(h-.42),Math.abs(h-.42-spacing));
    f.setY(i,f.getY(i)+.096*peak(d-.25,.138));
    f.setZ(i,f.getZ(i)+.117*peak(d,.17));
  }
  f.needsUpdate=true;
}

function dressed(kit:Kit,id:string){
  const {hip,shoulder,mens,power,outfit,shortSleeve}=kit.profile;
  const tailored=/^(brick|slim|landlord|goro|kenji|toshi)$/.test(id);
  const close=/^(ren|rin|sami|nico|yori|streamer|blackout|mimic)$/.test(id);
  const loose=/^(kitt|ro|leni|bly|nae|zia|remy|tess|hana|specs|jace|andre|drew|teo)$/.test(id);
  const gi=/^(jun|mei|odette)$/.test(id);
  const depth=close?.28:tailored?.57:gi?.8:loose?1.25:power?.93:1;
  const waist=kit.garments.get('Jersey and shorts / vest')?.geometry;
  const hem=waist?bottom(waist,true):0;
  if(id==='ro')rawHem(kit);
  // The women's sleeve can cross two shoulder seams. Apply one continuous
  // field to all three meshes above the forearm twist correction at 62.4.
  const cuff=shortSleeve?(outfit?.sleeveBase??71.13):undefined;
  const shell=id==='kitt'||id==='leni'||id==='hana';
  const lo=Math.max(62.42,(cuff??74)+1.54);
  const sleeve:Relief=(x,y,z,a)=>{
    const h=y-lo;
    if(shell){
      // Nylon floats over the arm instead of following each muscle. Pull
      // the largest peaks into a round envelope and let the underside
      // sag towards the wrist. Leave the bound edge and shoulder intact.
      const radius=Math.hypot(x,z);
      const roll=tuck(y-70.15-.39*z,1.51);
      const elbow=tuck(y-65.6+.52*z,1.37);
      const volume=(id==='kitt'?3.68:id==='hana'?3.13:3.31)
        +.3*roll+.36*elbow+.29*peak(y-69,3.4)-.21*Math.cos(a);
      return zone(y,lo,73.7,3.14)*rise(radius/2.1)*(
        .48*(volume-radius)+.13*Math.sin(4*a+.19*h)*peak(y-67,2.7));
    }
    return zone(y,lo,73.7,1.41)*depth*rise(Math.hypot(x,z)/1.7)*(
      .186*tuck(h-1.72+.32*z,.82)*(.78+.22*Math.sin(a*3))
      +.144*tuck(y-65.7+.52*z+.12*x,1.04)*rise((64-(cuff??74))/5));
  };
  if(cuff&&!mens)sculpt(kit.skin.geometry,shoulder,lo,73.7,sleeve,true);
  for(const [name,mesh] of kit.garments){
    const panel=name.split(' / ')[1],g=mesh.geometry;
    const s=name.startsWith('Left')?1:-1;
    if(panel==='vest'){
      // Leave the centre clear for the zip / placket and the back number.
      // One long diagonal into the right side, two shorter left tucks.
      const lo=Math.max(61.8,hem+.12),hi=Math.min(75,lo+12.5);
      sculpt(g,0,lo,hi,(x,y,z,a)=>{
        const side=Math.abs(Math.sin(a)),h=y-lo;
        const flank=rise((side-.18)/.5),back=rise(-z/3);
        const pull=h-1.36-.82*back-(1-side)*(x<0?5.4:3.25);
        const gather=.126*Math.sin(a*7+.32*h)*peak(h-1.72,1.88);
        const welt=.118*tuck(h-.62,.39);
        // A single long fold hangs from the armhole into the waistband.
        const fall=tuck(Math.abs(x)-5.27-.23*h+.31*back,.92)*peak(h-5,4.46);
        const slack=loose?.19:tailored?.03:.092;
        return depth*zone(y,lo,hi,.61)*flank*(
          .245*tuck(pull,.94)+slack*(fall+peak(h-3,3.74))
          +welt+gather+.071*peak(z+.34,.38));
      });
    }else if(panel==='torso'&&!mens&&hem>64){
      const hi=hem-.25;
      sculpt(g,0,61.32,hi,(x,y,z)=>zone(y,61.32,hi,.86)*rise(z/3)*(
        .085*peak(Math.abs(x)-1.4,.96)-.049*peak(x,.44)
        -.078*peak(Math.abs(x)-3.47-.31*(y-62),.54)));
    }else if(panel==='shorts'){
      // Keep a continuous light plane over the join between the legs.
      const {position:p,normal:n}=g.attributes;
      const q=new Vector3();
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
        const t=.82*rise(z/3)*rise((5.7-Math.abs(x))/3)*zone(y,50.84,56.9,1.55);
        if(!t||n.getY(i)>=0)continue;
        q.fromBufferAttribute(n,i);
        q.y*=1-t;
        q.z+=t*.48;
        q.normalize();
        n.setXYZ(i,q.x,q.y,q.z);
      }
      // Fold inside the thigh panels, away from the gusset and vents.
      const edge=bottom(g),lo=Math.max(42,edge+2.83);
      sculpt(g,0,lo,57.85,(x,y,z)=>{
        const r=Math.abs(x)/hip,front=rise(z/3),hand=x<0?-1:1;
        const bias=y-54.65+1.91*(r-.76)+hand*.38;
        const h=y-lo;
        // A crease opens over the thigh, then fades out at the sewn
        // binding. Keep the cargo pockets and vents on the side clear.
        const hanging=tuck(Math.abs(x)-hip-.91+.152*h+.48*hand,1.22);
        const roll=.137*tuck(h-1.04+.19*hand,.61);
        const face=rise(Math.abs(z)/3.61);
        return depth*zone(y,lo,57.85,1.04)*zone(r,.19,1.73,.53)*(
          .192*tuck(bias,1.06)*front
          +face*(roll+(.116+.17*hanging)*rise((54-y)/3))
          +.152*tuck(y-54.33-2.11*(r-1),.83)*rise(-z/3)
          +.098*Math.cos(10*r+.35*y)*peak(y-56,1.19));
      });
    }else if(cuff&&(panel==='arm'||name.endsWith('shoulder join'))){
      sculpt(g,shoulder,lo,73.7,sleeve,true);
    }else if(panel==='tights'&&outfit?.trousers&&!close){
      if(id==='kitt'){
        sculpt(g,s*hip,14,48,(x,y,z,a)=>{
          const side=rise((s*x+2.45)/3.6);
          const tension=.42*tuck(y-29.4+.54*s*x+.26*z,2.35);
          const drape=.24*Math.cos(4*a+.17*y)*peak(y-22,6.1);
          return zone(y,14,48,4.2)*side*.87*(
            5.96+.24*rise((y-35)/9)+tension+drape-Math.hypot(x,z));
        });
        continue;
      }
      // Pressed slacks keep a narrow break, cargos and gi bunch behind
      // the knee. Leave ankle, kneepads and front tape alone.
      sculpt(g,s*hip,17,41,(x,y,z)=>{
        const h=y-31.64;
        const crease=peak(x-.085*s*h,.47)*rise(z/2.8);
        const fold=rise(-z/2.54)*(
          .21*tuck(h+2.35-.53*s*x,.84)+.156*tuck(h-1.84+.39*s*x,.88));
        return zone(y,17,41,3)*(depth*fold+(tailored?.141:0)*crease);
      });
    }else if(panel==='sock'){
      sculpt(g,s*hip,9.55,13.67,(_x,y,z,a)=>zone(y,9.55,13.67,.84)*(
        .09*tuck(y-11.21+.24*z,.43)+.043*Math.cos(14*a)));
    }else if(panel==='belt'||panel==='cuff'){
      binding(g,panel==='belt'?1.44:.78);
    }
    bindings(g,id);
  }
}

export function tailor(kit:Kit){
  const {id,shoulder,hip,jacket}=kit.profile;
  if(id!=='val'||!jacket)return dressed(kit,kit.root.name.split(' ')[0]||id);
  for(const [name,mesh] of kit.garments){
    const g=mesh.geometry;
    const panel=name.split(' / ')[1];
    const leg=name.startsWith('Left')?hip:-hip;
    if(panel==='jacket'){
      // Tension pulls from the outside shoulder into the bunched elbow.
      sculpt(g,shoulder,61.7,80,(_x,y,z,a)=>{
        const t=y-69,outer=rise(Math.sin(a)*.9+.25);
        return zone(y,61.7,80,1.6)*(
          .33*tuck(t-1.42+.51*z+.5*Math.cos(a*2),.83)
          +.19*tuck(t-3.05+.42*z,.61)*outer
          +.23*tuck(t+1.89-.5*z+.44*Math.sin(2*a),.61)
          +.18*tuck(t+5.12+.33*z,.42)*outer
          +.13*Math.sin(6*a+t*.5)*peak(t+5,2.7)
          +.22*outer*peak(t-6,3.4));
      });
    }else if(panel==='vest'){
      sculpt(g,0,66.45,76,shellFold);
    }else if(panel==='torso'){
      // Shallow linea alba and obliques on the strip between rib and welt.
      sculpt(g,0,60.7,65,(x,y,z)=>zone(y,60.7,65,1)*rise(z/3)*(
        .092*peak(Math.abs(x)-1.43,.95)-.057*peak(x,.42)
        -.081*peak(Math.abs(x)-3.57-.29*(y-62),.51)
        -.094*peak(x,.29)*peak(y-61.88,.27)));
    }else if(panel==='shorts'){
      sculpt(g,0,50,57.23,(x,y,z)=>{
        const r=Math.abs(x),t=y-53;
        return zone(y,50,57.23,1.18)*rise((r-1.08)/2)*(
          .22*tuck(t+.59*(r-4)-Math.sign(x)*.41,.79)*rise(z/3)
          +.16*tuck(t-.28*(r-5),.93)*rise(-z/3)
          +.12*Math.cos(2.02*r-.55*t)*peak(t-2.62,1.8));
      });
    }else if(panel==='sock'){
      const top=leg>0?11.88:15.48;
      sculpt(g,leg,8.96,top-.22,(_x,y,z,a)=>zone(y,8.96,top-.22,.68)*(
        .095*tuck(y-10.12-.18*z,.4)+.047*Math.cos(14*a)
        +.081*tuck(y-11.83+.23*z,.46)));
    }else if(panel==='shoe'){
      // Flex along the toe box only. Leave the contact patch and laces alone.
      sculpt(g,leg,2.65,4.8,(x,y,z)=>zone(y,2.65,4.8,.66)*zone(z,5.3,9.25,.74)*
        (.065*tuck(z-6.29+.15*x,.33)+.046*tuck(z-7.13+.21*x,.31)));
    }
    if(greenhouse&&panel==='belt')binding(g,1.44);
    if(panel==='jacket'||panel==='vest'||panel==='belt')topstitch(g,panel);
  }
}
