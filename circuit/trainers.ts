import {CanvasTexture, Color, SRGBColorSpace, type BufferGeometry} from 'three';
import type {athleteKit} from '../toon/kit';
import type {Body} from '../toon/roster';
import type {Paint} from '../toon/rig';
import type {OpponentId} from './lineup';
import {outfit} from './outfits';

type Ink=string|CanvasGradient;
type Brush=CanvasRenderingContext2D;
const bone='#FFF1D6',white='#FFFBFF',pink='#FF2688',aqua='#19FBFF';
const edge='rgba(31,17,35,.59)',shine='rgba(255,250,242,.55)';

// One atlas per pair. The upper wraps around the heel and across the toe,
// the tongue faces forward, and the sole follows the rolled ground curve.
const width=24,height=16,left=6,top=12,tongue=14.5;
function pen(c:Brush){
  const fill=(color:Ink,d:string)=>{c.fillStyle=color;c.fill(new Path2D(d));};
  const line=(color:Ink,w:number,d:string)=>{
    c.strokeStyle=color;c.lineWidth=w;c.stroke(new Path2D(d));
  };
  const panel=(color:Ink,d:string)=>{
    fill(color,d);line(edge,.105,d);
  };
  const stitch=(d:string)=>{
    c.setLineDash([.165,.13]);line(shine,.065,d);c.setLineDash([]);
  };
  return {fill,line,panel,stitch};
}

function prism(c:Brush,x:number,y:number){
  const g=c.createLinearGradient(x,y,x+11,y+3.2);
  const colors=['#BDA4EC','#FFC5DF','#F9E5EE','#ACEDFF','#A4A3FE','#FFF9FF'];
  for(let j=0;j<=24;j++)g.addColorStop(j/24,colors[j%colors.length]);
  return g;
}

function flower(c:Brush){
  const {fill,line}=pen(c);
  c.save();c.translate(1.29,4.63);c.scale(1.11,.94);
  for(let j=0;j<5;j++){
    c.rotate(Math.PI*.4);
    fill('#FFF5E8','M0 0 C-.37 .7 -1.15 1.21 -.91 1.89 Q-.56 2.5 0 2.19 Q.6 2.46 .94 1.91 C1.12 1.42 .34 .44 0 0');
    fill('#CF302F','M-.19 .12 Q-.47 .76 -.21 1.23 Q-.32 .52 0 .14 Q.42 .65 .44 1.21 Q.47 .52 .21 .19Z');
    line('#D7292C',.112,'M0 0 Q-.17 .71 .04 1.35');
  }
  line('#B21F27',.13,'M0 0 Q.53 .32 .68 1.46');
  c.restore();
}

function upper(c:Brush,id:OpponentId){
  const {fill,line,panel,stitch}=pen(c);
  const [dark,base,trim]=outfit(id).outfit.shoe;
  const older=id.startsWith('unc-'),twin=id==='ren'||id==='rin';
  const toe='M4.14 .8 Q4.29 2.77 5.91 3.75 Q6.89 4.3 7.78 3.76 Q9.14 3.46 11 3.65 L11 .8Z';
  const welt='M4.42 1.42 Q4.66 2.91 6 3.59 Q6.9 4.08 7.71 3.6 Q9 3.33 10.72 3.52';
  c.fillStyle=base;c.fillRect(-6,.33,17.3,11);
  if(older||id==='landlord'){
    // The three vintage cuts share the polished toe and gum sole.
    // Gus wears a short collar strap, Walt has the split red quarter
    // and Hank's binding turns back over the heel.
    panel(dark,'M-2.68 1.45 Q-1.92 4.91 2.44 6.98 L3.86 5.71 Q.98 4.22 .17 1.64Z');
    stitch('M-2.22 2.1 Q-1.28 5.02 2.16 6.59 M.04 2 Q1.11 4.47 3.21 5.6');
    if(id==='unc-afro'){
      panel(dark,'M-5 9 L-5 1.41 L-.89 1.41 Q-1.29 3.38 -2.33 4.41 L2.27 6.64 L1.83 7.37 L-1.76 6.19 L-3.92 7.89Z');
      panel(bone,'M-4.86 4.86 Q-2.26 4.21 -.88 1.54 L-1.88 1.48 Q-3.08 3.37 -4.82 3.92Z');
      panel(dark,'M-4.22 7.89 L.06 7.92 L-.11 6.67 Q-2.32 6.74 -4.11 7.14Z');
    }else if(id==='landlord'){
      panel(dark,'M-5 6.51 Q-2.53 4.64 .31 1.42 L-5 1.43Z');
      panel('#E7CDA8','M-4.78 6.64 Q-2.21 4.61 4.65 2.01 L4.36 1.2 L-.36 1.3 Q-1.91 3.63 -4.84 5.74Z');
      line(shine,.15,'M-4.36 6 Q-.77 3.5 3.97 2.14');
    }else{
      panel(dark,'M-4.87 6.27 Q-1.09 5.17 .16 1.46 L-1.49 1.44 Q-2.46 3.95 -4.87 4.37Z');
      stitch('M-4.1 5.79 Q-1.15 4.46 -.22 2.15');
      panel(dark,id==='unc-brace'?
        'M-4.22 9 L.45 9 L.41 6.35 Q-1.23 5.52 -4.32 6.65Z':
        'M-4.22 9 L2 9 L2 6.81 L-1.91 5.56 Q-3.31 5.93 -4.22 6.42Z');
      line('#DA7353',.14,'M-3.54 7.82 Q-1.82 6.9 .04 6.83');
    }
    panel(dark,toe);stitch(welt);
    fill(shine,'M7.19 3.66 Q8.44 3.42 9.48 3.38 Q8.45 3.1 7.19 3.66');
  }else if(twin){
    panel(trim,'M-4.89 4.27 Q-2.37 3.59 -.5 1.4 L-5 1.41Z');
    panel(trim,'M.96 6.9 Q-1.16 5.41 1.01 3.79 Q3.7 3.63 4.5 1.4 L5.79 1.41 Q5.42 3.43 7.61 4.17 L7.01 4.47 Q5.43 4.37 4.58 3.67 L1.54 4.53 L2.93 5.61 L3.86 8.98Z');
    panel(dark,'M-4.93 2 L-4.51 4.73 L-2.1 4.12 L1.57 7.21 L2.44 6.47 L-.47 4.12 L2.69 1.43 L.74 1.24 L-1.39 3.06 L-3.8 1.5Z');
    panel(trim,'M-4.63 10 L2.99 10 L2.97 6.85 L2.24 7.42 Q1.21 8.08 .06 7.23 Q-1.31 6.46 -3.35 7.1 L-4.63 7.29Z');
    line('#FFBA70',.15,'M-3.71 7.75 Q-1.88 6.61 .41 7.58');
    line(dark,.16,'M5.24 1.41 Q5.69 3.37 7.45 3.8 L10.65 3.96');
    line(trim,.29,'M5.81 3.31 Q6.67 4.06 7.43 4.03 L10.33 4.18');
    stitch('M-.25 4.02 L2.21 1.67 M-1.57 3.86 L1.49 6.83');
  }else if(id==='specs'){
    panel(dark,'M-5 7.63 L-1.8 5.75 L1.8 7.9 L3.76 5.74 L.21 3.58 L3.54 1.16 L-5 1.14Z');
    panel(trim,'M-5 7 L-1.47 5.32 L1.96 6.91 L-.26 4.41 L1.96 1.49 L-.18 1.41 L-2.41 4.48 L-5 5.51Z');
    panel(trim,'M1.1 3.65 L3.91 5.61 L5.51 4.64 L2.78 2.87Z');
    panel(trim,'M4.91 2.49 L6.21 4.45 Q8.33 3.88 10.24 4 L10.32 3.57 Q7.38 3.57 6.79 2.96Z');
    line(shine,.14,'M-3.82 6.1 L-1.39 4.98 L.28 5.66 M6.61 4.29 L9.22 3.91');
  }else if(id==='kahuna'){
    panel(dark,'M-4.93 7.56 Q-2.13 5.25 -1.16 1.34 L-5 1.41Z');
    panel(bone,'M-4.71 7.66 Q-3.21 6.31 -1.22 5.6 L-1.46 4.84 L-4.84 6.97Z');
    panel('#CD2726',toe);stitch(welt);
    panel(white,'M5.82 4.28 Q6.71 3.75 8.22 3.88 L8.42 4.4Z');
    line('#F34C3F',.18,'M5.74 3.58 Q6.82 3.87 8.07 3.44 M-3.64 4.92 L-2.68 3.33');
    flower(c);
  }else if(id==='mimic'){
    const foil=prism(c,-4.2,3.5);
    c.fillStyle=dark;c.fillRect(-6,.33,17.3,11);
    panel(foil,'M-4.62 6.72 L-2.71 7.64 L1.43 7.3 L2.69 5.72 L1.47 4.92 L-2.45 3.44 L-4.74 1.69 L-4.92 3.64 L-2.4 5.24Z');
    panel(foil,'M-1.52 5.42 L1.36 7.11 L6.11 4.17 L7.1 2.71 L4.87 2.82Z');
    panel(foil,'M4.91 1.4 L4.39 3.72 L7.02 4.67 L11 4.54 L11 1.5Z');
    fill('#FFF8FFAD','M-3.28 6.86 L-1.19 5.65 L1.66 6.64 L-.91 6.25Z M5.18 2.16 L5.1 3.13 L6.67 4.03Z M6.8 3.66 L10.51 3.41 L9.19 3.15Z');
    line(white,.11,'M.62 5.93 L4.36 4.2 M5.37 3.74 L7.17 4.46');
  }else if(id==='streamer'){
    panel(dark,'M-5 7.7 L-2.75 7.67 L-.1 5.83 L2.31 7.51 L2.83 6.18 L.81 4.99 L2.86 3.36 L4.03 4.71 L5.11 3.79 L4.13 1.44 L-5 1.41Z');
    panel(pink,'M-4.48 9.47 L3.44 9.48 L3.11 6.86 L1.8 7.19 Q-1.58 5.91 -4.32 6.89Z');
    panel(pink,'M1.22 7.86 Q1.74 6.37 2.97 5.54 L5.1 4.06 L6.68 4.02 L6.71 4.61 L4.11 5.66 L2.57 7.98Z');
    panel(dark,'M4.89 1.43 L4.93 3.54 L6.46 4.42 L8.02 4.06 L6.59 3.47 L6.07 1.44Z');
    line(pink,.19,'M-4.5 5.5 L-2.62 5.02 L-.17 2.06');
    line('#81EEFF',.31,'M-4 8.24 L-3.25 7.8 L-1.17 7.12');
  }else{
    const circuit='M-4.6 6 L-2.27 6 L.81 7.02 L-.74 5.61 L.45 3.26 L4.72 2.79 L5.65 3.57 L6.63 3.51 Q7.37 3.2 8.61 3.51 L11 3.56 M4.72 2.79 L5.48 1.61 M.45 3.26 L-1.53 2.52 L-3.61 4.07 L-4.92 4.03';
    panel('#151E2B','M-5 6.81 L-.44 6 L.71 3.56 L4.62 2.45 L6.46 1.47 L-5 1.44Z');
    line('#098C9B',.93,circuit);line(aqua,.57,circuit);line('#CEFFFF',.12,circuit);
  }
}

function front(c:Brush,id:OpponentId){
  const {fill,line,panel,stitch}=pen(c),[dark,base,trim]=outfit(id).outfit.shoe;
  const vintage=id.startsWith('unc-')||id==='landlord',twin=id==='ren'||id==='rin';
  const stay=twin?white:id==='streamer'?pink:id==='kahuna'||id==='specs'?base:dark;
  c.save();c.translate(tongue,0);
  c.fillStyle=stay;c.fillRect(-3.1,2,6.2,10);
  const face='M-1.23 3.9 L-1.16 7.53 Q-1.62 9.58 -1.49 10.76 L1.49 10.76 Q1.62 9.58 1.16 7.53 L1.23 3.9Z';
  panel(vintage&&id!=='unc-afro'?bone:twin?white:id==='kahuna'?'#C52926':dark,face);
  if(twin||vintage&&id!=='unc-afro'){
    // A recessed, shaded channel keeps pale lacing legible on light leather.
    const shade=c.createLinearGradient(0,4.1,0,8.51);
    shade.addColorStop(0,twin?'#D1C8DB':'#D9B796');
    shade.addColorStop(.37,twin?'#8B86A1':'#AF7753');
    shade.addColorStop(.91,twin?'#6C6C8C':'#93593D');
    shade.addColorStop(1,twin?'#E6E1EF':'#F3DABD');
    fill(shade,'M-1.28 4.3 L-1.36 8.38 Q0 8.85 1.36 8.38 L1.28 4.3Z');
    if(twin){
      line(dark,.29,'M-1.16 7.96 Q-1.62 9.58 -1.49 10.61 Q0 10.84 1.49 10.61 Q1.62 9.58 1.16 7.96');
      line(trim,.29,'M-1.88 4.31 L1.88 4.31');
    }
  }
  stitch('M-1.05 4.82 L-.99 7.61 L-1.36 10.51 L1.33 10.51 L.96 7.61 L1.03 4.82');
  if(id==='kahuna'){
    fill(white,'M-.42 8.01 L-.19 11 L.44 11 L.32 8.01Z');
    line('#F98071',.17,'M-.99 10.52 L.09 10.56');
  }else if(id==='mimic'||id==='streamer'){
    panel(id==='mimic'?prism(c,-2,9):'#FAE2F4','M-.73 8.59 L-1.09 10.57 L1.07 10.57 L.7 8.59Z');
    fill(id==='mimic'?'#FFFCFF9A':'#9EDAEF','M-.55 8.72 L.96 10.42 L.63 8.74Z');
    line(white,.09,'M-.61 8.87 L-1 10.47 L.88 10.47');
  }else if(id==='blackout'){
    line(aqua,.2,'M-1.42 10.91 L-1.09 8.17 M1.42 10.91 L1.09 8.17');
  }else if(id==='specs'||id==='unc-afro'){
    panel(id==='specs'?trim:bone,'M-.62 9.34 L-.89 10.51 L.89 10.51 L.63 9.34Z');
    line(edge,.17,'M-.29 9.63 Q0 9.78 .29 9.63');
  }else{
    line(vintage?'#D3AE85':'#C0C1DE',.14,'M-1 9 Q0 9.31 1 9 M-.98 6.43 Q0 6.81 .98 6.43');
  }
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    const rail='M1.29 4.26 Q1.94 5.75 1.28 8.19 Q1.74 8.63 2.59 8.25 L2.86 4.07Z';
    panel(stay,rail);
    if(twin)line(trim,.18,'M1.75 4.46 L2.02 6.02 L1.66 8.06');
    line(shine,.09,'M1.43 4.44 Q1.94 5.93 1.47 7.95');
    c.restore();
  }
  c.restore();
}

function sidewall(c:Brush,id:OpponentId){
  const {line,fill}=pen(c),kit=outfit(id).outfit;
  const lights=id==='blackout',foil=id==='mimic',retro=id.startsWith('unc-');
  const foam=foil?prism(c,-4,-2):lights?'#12313D':kit.midsole!;
  const rubber=retro?(id==='unc-towel'?'#803522':'#AE642F'):id==='kahuna'?'#AD998D':id==='landlord'?'#224936':kit.outsole!;
  c.fillStyle=foam;c.fillRect(-6,-3.4,17.3,3.4);
  const split=lights?'M-6 -1.6 Q-5 -1.06 -1 -1.26 L2 -1.97 L4 -1.69 L6 -1.88 L8 -1.67 L11 -1.02':
    id==='streamer'?'M-6 -1.26 L-1.7 -1.63 Q1 -2.36 3 -2.13 L6.13 -2.32 Q8.34 -2.49 11 -.83':
    retro||id==='landlord'?'M-6 -2.59 L6 -2.59 Q8.5 -2.59 11 -1.55':
    'M-6 -2.46 L-.5 -2.46 Q1 -2.31 1.7 -1.81 Q2.42 -1.33 3.7 -2.28 Q6 -2.7 8.11 -2.41 L11 -.74';
  fill(rubber,split+' L11 -3.4 L-6 -3.4Z');
  line(lights?'#6EFFFF':edge,.105,split);
  line(lights?'#099FA9':shine,.155,'M-5 -.91 L11 -.91');
  line(edge,.16,'M-5 -.6 L11 -.6');
  if(lights){
    for(const x of [-3.65,-2.87,-2.44,5.31,6.04,7.36,8.14]){
      c.save();c.translate(x,-2.42);
      fill('#AEFFFF','M0 0 Q-.31 .32 .05 .63 L.14 .21Z');c.restore();
    }
  }else{
    line('#49273655',.105,'M-2.65 -3.4 L-2.58 -2.41 M4.86 -3.4 Q4.91 -1.86 5.53 -2.05 Q5.97 -2.17 6.08 -3.34');
    fill('#392B462E','M-4.83 -.82 L-1.11 -2.36 L1.8 -2.04 Q.86 -1.13 -4.83 -.82');
  }
}

// The finishing masks in toon/shoes distinguish the overlapping leather,
// rubber, tongue, eyelets and loose laces. Use their occlusion values to
// register each cut independently of vertex order, size and skeleton slot.
function pin(g:BufferGeometry,b:Body,id:OpponentId){
  const {position:p,uv,tailoring:t,color}=g.attributes;
  const cut=(i:number)=>Math.round(1000*t.getY(i));
  const sole=new Map<number,{floor:number,rim:number}>();
  for(let i=0;i<p.count;i++){
    if(cut(i)!==58)continue;
    const z=p.getZ(i),y=p.getY(i),s=sole.get(z);
    if(s){s.floor=Math.min(y,s.floor);s.rim=Math.max(y,s.rim);}
    else sole.set(z,{floor:y,rim:y});
  }
  const cyan=id==='blackout',lace=new Color(cyan?'#82FDFF':outfit(id).outfit.shoe[3]);
  const shadow=new Color(cyan?'#069FB0':id==='mimic'||id==='streamer'?'#B2ACC4':'#BFA28C');
  const tread=id==='kahuna'?new Color('#A99B91').toArray():id==='landlord'?new Color('#275439').toArray():
    id==='ren'||id==='rin'||id==='specs'?new Color(outfit(id).outfit.outsole).toArray():undefined;
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i),y=p.getY(i);
    let u=z,v=y;
    switch(cut(i)){
      case 58:{
        const s=sole.get(z)!;
        // Tread islands can share a station with the sidewall. Keep all
        // relief on its unprinted edge to preserve the original traction.
        v=s.rim-s.floor<.5||y-s.floor<.07?-3.9:-3.4+2.8*(y-s.floor)/(s.rim-s.floor);
        if(v===-3.9&&tread){
          // Extend the sidewall colour under the rolled toe and heel.
          // Preserve the concentric grooves in the central grip patches.
          const blend=Math.min(1,Math.max(0,Math.abs(z-2.85)-4.29));
          for(let j=0;j<3;j++){
            const old=color.getComponent(i,j);
            color.setComponent(i,j,old+(tread[j]-old)*blend);
          }
        }
        break;
      }
      case 31:v=-1.33;break; // moulded edge
      case 64:case 117:case 25: // tongue, backing and eyelet stays
        u=tongue+p.getX(i)-Math.sign(p.getX(i))*b.hip;break;
      case 15:case 45:{ // ribbon and knot
        const dye=color.getX(i)+color.getY(i)+color.getZ(i)>.96?lace:shadow;
        color.setXYZ(i,dye.r,dye.g,dye.b);t.setW(i,.26);
        uv.setXY(i,1,0);continue;
      }
      case 60:uv.setXY(i,1,0);continue; // metal eyelets
    }
    uv.setXY(i,(u+left)/width,1-(top-v)/height);
  }
}

export function trainers(k:ReturnType<typeof athleteKit>,id:OpponentId,b:Body,paint:Paint){
  const canvas=document.createElement('canvas');
  canvas.width=width*16;canvas.height=height*16;
  const c=canvas.getContext('2d');
  if(!c)return;
  c.setTransform(16,0,0,-16,left*16,top*16);
  c.lineCap='round';c.lineJoin='round';
  upper(c,id);front(c,id);sidewall(c,id);
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;texture.anisotropy=4;texture.name=id+' / trainers';
  k.textures.set('trainers',texture);
  const material=paint.cloth('shoe',texture);
  for(const [name,m] of k.garments){
    if(!name.endsWith(' / shoe'))continue;
    pin(m.geometry,b,id);
    m.material=material;
  }
  const release=k.dispose;
  k.dispose=()=>{material.dispose();release();};
}
