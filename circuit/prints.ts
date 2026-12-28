import {lockstitch,weave} from './needlework';
import {CanvasTexture, SRGBColorSpace} from 'three';
import type {OpponentId} from './lineup';
import {sleeves,twill} from './suit';
import {backDrape,blockIn,drapery} from './creases';
import {patterns,type Pattern} from './fitting';
import {outfit} from './outfits';

type Ctx=CanvasRenderingContext2D;
type Ink=string|CanvasGradient;
type Stamp=(c:Ctx)=>void;

// Neutral-pose projections follow the skin weights all the way into the cuffs.
export const maps={
  vest:[12,46,84],belt:[12,46,64],shorts:[12,31,63],tights:[12,3,52],calf:[28,14,81],
  arm:[7,14,81],shoe:[6,-1,12],sock:[5,2,17],cuff:[4,50,55],
} as const;
export type Panel=keyof typeof maps;
export function boundHem(id:OpponentId){
  if(id==='kahuna')return 38.83;
  if(id==='specs'||id==='blackout'||id==='streamer'||id.startsWith('unc-'))return outfit(id).outfit.trunksHem;
}
function fill(c:Ctx,ink:Ink,d:string){
  c.fillStyle=ink;c.fill(new Path2D(d));
}
function line(c:Ctx,ink:Ink,w:number,d:string) {
  c.strokeStyle=ink;c.lineWidth=w;c.stroke(new Path2D(d));
}
function repeat(c:Ctx,make:Stamp){
  c.save();make(c);c.scale(-1,1);make(c);c.restore();
}
function foil(c:Ctx) {
  const g=c.createLinearGradient(-11,4,10,0);
  const colors=['#A691C1','#E0EDFF','#FCF5FF','#AEABE3','#ECABD8','#F6FFEB','#87BFE6','#E0D8FF'];
  for(let i=0;i<=32;i++)g.addColorStop(i/32,colors[i%colors.length]);
  return g;
}

// Offset breakers across the chest with smaller curls on each leg.
function breaker(c:Ctx,x:number,y:number,k:number) {
  c.save();c.translate(x,y);c.scale(k,k);
  const foam='#FFF6E6';
  fill(c,'#196478','M-11 0 Q-5 1 -2 8 Q3 16 8 9 C2 11 1 4 10 0 Q0 3 -11 0');
  fill(c,'#3D8C97','M-9 0 Q-7 2 -3 8 L1 10 Q-2 5 -9 0 M6 10 C1 10 0 4 9 .5 Q2 4 6 10 M3 10 Q-2 4 4 2 Q-1 6 3 10');
  fill(c,foam,'M-11 .2 C-5 3 -5 8 -1 10 Q.5 12 2 11.35 Q3.7 12.7 5.3 11.4 Q7.9 11.8 8.6 9.2 C9.5 9.4 10.5 6.4 9 7 Q9.7 8 7.8 8.7 C8.6 6.1 6.5 6.7 7 7.8 Q7.3 8.9 5.4 9 Q6.3 7.6 5.1 7.6 Q5.6 9.2 3 9.3 C0 9.4 -1.4 8.4 -3.8 5.1 Q-1.2 7.9 -.5 7 Q1.9 7.3 2.1 5.7 Q2.2 4.6 1 5.1 Q1.5 6.4 -.2 5.9 Q.4 4.5 -.8 4.7 Q-1.4 6 -2.7 5.3 Q-7 .8 -11 .2');
  fill(c,foam,'M-11 -.2 Q-3 .5 0 2 Q4 4.8 5 2.1 Q5 .8 4 1.5 Q4 2.9 2.3 2.2 Q1.2 1 7 -.4 Q-1 .6 -11 -.2 M2 9.5 Q-1 8 2 4 Q-.3 8 2 9.5 M4 9 Q1.2 4 12 -.1 Q3 2.6 4 9');
  c.restore();
}
function tattoos(c:Ctx) {
  const ink='#43312E';
  function band(y:number,slant:number){
    c.save();c.translate(0,y);c.transform(1,slant,0,1,0,0);
    for(const [dy,w] of [[-2.65,.29],[-2.14,.6],[.3,.25],[1.25,.89],[2.08,.2]]){
      c.fillStyle=ink;c.fillRect(-7,dy,14,w);
    }
    for(let i=-8;i<7;i+=1.83){
      c.save();c.translate(i,0);
      fill(c,ink,'M0 .3 L1.84 .3 L-.1 -1.45 L.28 -.29 Z M.64 -1.56 L1.84 -.32 L1.84 -1.56 Z');
      c.restore();
    }
    c.restore();
  }
  band(20,-.53);band(56,.39);band(68,-.31);
  line(c,ink,1.11,'M-5 73 Q-1 70 1 68 M-3 73 Q-1 73 2 70 M-5 74 C0 82 6 77 2 73 C-1 71 -.9 76 1.5 74.5');
  fill(c,ink,'M-5 75 Q-1 79 1 71 Q-1 74 -5 75 M-3 61 Q0 59 5 59 Q3 60 2 62 L2 60.4 Q-1 62 -3 61 M-4 27 Q0 26 3 20 Q1 23 -4 24 M-3 53 Q0 51 3 54 L2 52 Q-1 49 -3 53');
  line(c,ink,.37,'M-5 76 Q0 84 5 76 M-4 24 Q0 23 5 16 M-4 52 Q0 49 4 53');
}
// The ribbed edge is printed in one continuous stroke across the
// shoulder, so the edge of a triangle never dictates the trim.
function binding(c:Ctx,id:OpponentId,key:Panel,back:boolean,p:Pattern){
  const retro=id.startsWith('unc-');
  if(key==='vest'&&(retro||id==='specs'||id==='kahuna')){
    const neck=back?'M-3.74 82 Q-3.34 79.5 0 79.49 Q3.34 79.5 3.74 82':
      id==='specs'?'M-4 81.12 L0 74.57 L4 81.12':
      'M-3.56 82 C-2.91 78 -1.73 75.51 0 75.51 C1.73 75.51 2.91 78 3.56 82';
    line(c,p.edge,id==='specs'?3.02:2.46,neck);
    line(c,id==='specs'?p.accent:p.shirt,id==='specs'?1.14:.55,neck);
    lockstitch(c,neck,0,-.114);
    if(id!=='specs')repeat(c,ctx=>{
      const arm=id==='unc-brace'||id==='unc-afro'?
        'M6.64 82.02 C7.86 79.16 7.86 77.28 7.32 75.04 Q7.04 73.08 10.72 71.74':
        'M4.78 81.82 C7.91 78.38 4.07 74.13 10.7 69.43';
      line(ctx,p.edge,2.03,arm);
      line(ctx,p.shirt,.46,arm);
      lockstitch(ctx,arm,-.103,0);
    });
  }
  const y=boundHem(id);
  if(key==='shorts'&&y!==undefined){
    const width=id==='blackout'?.58:id==='streamer'?.82:id==='kahuna'?1.22:1.09;
    const trim=id==='unc-towel'||id==='streamer'||id==='specs'?p.accent:p.edge;
    c.fillStyle=trim;c.fillRect(-12,y-2,24,2+width);
    lockstitch(c,`M-12 ${y+width}H12`,0,.118);
    if(retro){
      c.fillStyle=p.shorts;c.fillRect(-12,y+.016,24,.13);
    }
  }
}
export function prints(id:OpponentId,p=patterns[id]) {
  const page=new Map<string,CanvasTexture>(),white='#FAFAFF';
  const draw=(key:Panel,make:(c:Ctx,back:boolean)=>void)=>{
    const [hw,bottom,top]=maps[key],paper=document.createElement('canvas');
    const split=key==='calf'||key==='vest'||key==='shorts'||key==='belt'||key==='tights'&&id==='landlord';
    const width=hw<10?160:key==='calf'?512:384;
    paper.width=split?width*2:width;
    paper.height=key==='arm'||key==='calf'?768:key==='cuff'?96:key==='belt'?192:key==='shoe'||key==='sock'?192:384;
    const c=paper.getContext('2d')!,sx=width/(hw*2),sy=paper.height/(top-bottom);
    c.lineCap='round';c.lineJoin='round';
    for(let j=0;j<(split?2:1);j++){
      c.save();
      c.setTransform(sx,0,0,-sy,width*(j+.5),sy*top);
      c.beginPath();c.rect(-hw,bottom,2*hw,top-bottom);c.clip();
      if(!(j&&id==='kahuna'&&key!=='calf'))make(c,j!==0);
      if(id==='kahuna'&&key==='vest')fill(c,p.edge,'M-12 60 L-12 63.15 Q-6 62 0 62.9 Q5 61 12 63.15 L12 59 Z');
      if(j)backDrape(id,key,c);else drapery(id,key,c);
      if(key==='vest'||key==='shorts'){
        const fabric=id==='landlord'?'twill':id==='blackout'||id==='mimic'?'shell':'mesh';
        const side=key==='vest'?'M6.84 73Q5.32 67 5.91 61':'M5.67 60Q7.24 53 6.91 38';
        repeat(c,ctx=>weave(ctx,side+(key==='vest'?'H12V73Z':'H12V60Z'),fabric));
      }
      binding(c,id,key,j!==0,p);
      if(id==='streamer'&&key==='vest'){
        // End the side knit and its shadow on the same rolled edge, on
        // both atlas halves. The midriff below is exposed skin.
        c.clearRect(-hw,bottom,2*hw,68.65-bottom);
        c.fillStyle=p.shirt;c.fillRect(-hw,68.65,2*hw,.62);
        lockstitch(c,'M-12 68.97H12',0,.103);
      }
      c.restore();
    }
    const tex=new CanvasTexture(paper);
    tex.name=id+' / '+key;tex.colorSpace=SRGBColorSpace;tex.anisotropy=4;
    page.set(key,tex);
  };
  if(id==='landlord'){
    draw('arm',sleeves);draw('tights',twill);
  }else if(id==='kahuna'){
    draw('vest',c=>{
      breaker(c,-.64,62.65,1.01);breaker(c,-3.52,62.7,.48);
    });
    draw('shorts',c=>{
      breaker(c,-6.32,39.2,.57);breaker(c,5.22,38.95,.43);
      line(c,p.edge,1.13,'M-8.4 62 L-8.8 44 M8.36 62 L8.7 40.4');
      fill(c,p.edge,'M4.75 46 a.44 .44 0 1 0 .02 .02 M5.96 47.2 a.64 .64 0 1 0 .02 .02');
    });

  } else if(id==='mimic'){
    draw('vest',c=>{
      const g=foil(c);
      fill(c,g,'M-7 64 L5.4 80.4 L8.5 72 L5.7 73.9 Z M-9 74 L-5.1 71 L-7 68 Z M-2.8 62.3 L5.4 69.7 L4.5 65.2 L7 63 Z');
      line(c,white,.13,'M-7 64 L5.4 80 M-2.8 62.3 L5.4 69.7');
    });
    draw('shorts',c=>{
      const g=foil(c);
      fill(c,g,'M-10.5 47 L-7 56 L-7.1 53 L.1 60 L-4.1 45.6 L-5.45 50 L-8.1 42 Z M.85 48 L4.6 45.8 L10.5 53.5 L9.5 48 L10.3 41 L2 42 Z M7 54 L10.7 58 L10.4 55.7 Z');
      line(c,g,1.4,'M-12 41.1 L12 41.1');
    });
    draw('tights',c=>repeat(c,c=>{
      const g=foil(c);
      fill(c,g,'M1 30 L9 41 L9 44 L1 36 Z M1 12 L7.4 21 L8.1 27 L1 18 Z');
    }));
    draw('cuff',c=>{c.fillStyle=foil(c);c.fillRect(-4,51.2,8,2.62);});
  } else if(id==='streamer'){
    const blue=p.accent,pink=p.edge;
    draw('vest',c=>{
      fill(c,blue,'M-6.6 82 L8 77 L-6.2 69.6 L-3.7 76.1 Z');
      fill(c,'#BAF7FC','M-5.4 69.9 L6 78.3 L7.4 77.3 Z');
      fill(c,pink,'M-10 68.9 L8 77.92 L9 76 L7.2 69.1 L6.55 72.8 L1.6 69.1 Z M-10 80 L-7.1 80 L-4.55 76 L-7.8 70.2 L-11 74 Z');
      line(c,'#F991D6',.28,'M-8 69.6 L7.1 77.4');
    });
    draw('shorts',c=>{
      fill(c,pink,'M-12 62 L-4.71 61 L-6.67 55 L-3.1 43 L-11 43 Z M.56 44 L8.1 52 L7.29 61 L10 61 L12 43 Z');
      fill(c,blue,'M-11 43 L-10.4 58 L-5.8 60.7 L-8 53 L-7.1 44 Z M6 44 L8.5 55 L8 60 L12 59 L10.4 43 Z');
      line(c,blue,.54,'M-11 44.72 L-2 44.61 M5 44.72 L11 44.49');
    });
    draw('cuff',c=>{c.fillStyle=white;c.fillRect(-4,52,8,1);c.fillStyle=patterns[id].accent;c.fillRect(-4,53,8,2);});
  } else if(id==='blackout'){
    const trace=(c:Ctx,d:string)=>repeat(c,c=>{
      line(c,'#087E89',1.11,d);line(c,p.edge,.61,d);line(c,'#BDFFFF',.16,d);
    });
    draw('vest',c=>trace(c,'M4.54 81 L6.6 76 L4.4 70.9 L6.3 69.04 L5.3 66.6 L6.42 62 M4.4 70.9 L6.94 67.1 L11.5 69'));
    draw('shorts',c=>trace(c,'M5.6 61 L6.82 57.83 L7.13 48.7 L4.16 46 L3.1 40'));
    draw('tights',c=>trace(c,'M6 49 L6.7 36 L5.24 32 L6.34 25 L7.42 23 L7.13 15'));
    draw('cuff',c=>line(c,patterns[id].edge,.32,'M0 50 L0 55'));
  } else if(id==='ren'||id==='rin'){
    const inset:Stamp=c=>repeat(c,c=>{
      fill(c,p.edge,'M5.89 82 Q4.76 75 4.73 73.25 C4.93 70.4 3.75 69.2 4.36 64.05 C5.1 57.78 7.83 56.06 7.09 44 L9.11 44 Q8.1 46 8.46 51.8 L7.79 56.29 L8.68 53.64 C8.17 57.33 5.82 60.84 5.62 64.48 C5.5 69.16 6.9 71.59 6.11 75.28 Z');
      line(c,'#111F5659',.108,'M4.75 74 C4.93 70.4 3.75 69.2 4.36 64.05 C5.1 57.78 7.83 56.06 7.09 44');
    });
    for(const key of ['vest','shorts','belt'] as const)draw(key,inset);
  } else if(id==='specs'||id.startsWith('unc-')){
    const trim=id==='unc-towel'?p.accent:p.edge;
    if(id==='specs'){
      draw('arm',c=>{
        fill(c,p.shirt,'M-7 84 L7 84 L7 73.62 Q1 75.77 -2 74.09 L-7 72.88 Z M-7 58 L7 58 L7 63.32 Q1 62.38 -7 63.54 Z');
        fill(c,'#68172F6F','M-4 73 L-1 64 L-1.37 69 L.31 64 L-4 65 Z M-.13 64 L3.6 68 Q1.75 65 5.33 64.12 L2.1 64.37 Z');
        fill(c,'#FFAA7E80','M-2.26 72.9 L.86 73.31 L2.09 68.46 L.73 70.42 L.1 66.71 Z');
        line(c,'#FF8577',.14,'M-6 63.93 Q1 62.77 7 63.7');
      });
    }
    draw('vest',c=>repeat(c,c=>{
      if(id==='specs'){
        fill(c,p.edge,'M6.1 48.66 L12 46 L12 74 L8.9 74 Q8.14 62.38 6.1 48.66');
        fill(c,'#951E3860','M8.73 71 L7.9 54 L10.19 57.41 Z');
      }else{
        fill(c,p.edge,'M7 59 L11 59 L12 73 L8.9 74 L6.12 68 Z');
        line(c,p.edge,.48,'M7.41 74 L6.12 68 L6.63 64');
      }
    }));
    draw('shorts',c=>repeat(c,c=>{
      fill(c,trim,'M5.37 62 Q6.8 55 7.31 39 L12 39 L12 62 Z');
      if(id==='specs')line(c,p.accent,.55,'M5.37 62 Q6.8 55 7.31 39');
      if(id!=='specs')line(c,p.shorts,.86,'M9 60 L9.64 39');
    }));
    draw('belt',c=>{
      if(id==='specs')repeat(c,ctx=>fill(ctx,p.edge,'M6.1 48.66 L12 46 L12 74 L8.9 74 Q8.14 62.38 6.1 48.66'));
    });
    if(id!=='specs')draw('cuff',c=>{c.fillStyle='#A73427';c.fillRect(-4,52,8,1.13);});
  }
  if(id!=='landlord')draw('calf',(c,back)=>{
    blockIn(c,id,back);
    if(id==='streamer'||id==='blackout'){
      // Bind to the right biceps on both sides of the fold. A rigid
      // tube drifted off this tapered arm as the elbow bent.
      const pink=id==='streamer';
      c.fillStyle=pink?p.edge:'#292538';
      c.fillRect(.12,66.49,13.76,3.17);
      c.fillStyle=pink?'#FFF3F6':'#746579';
      c.fillRect(.12,pink?67.55:69.18,13.76,pink?.94:.17);
      c.fillStyle=pink?'#A61F65':'#171524';
      c.fillRect(.12,66.49,13.76,.21);
    }
    if(id!=='kahuna')return;
    // Right cap and left forearm/calf form three independent bands.
    for(const [tile,lo,hi] of [[1,14,41],[2,62.5,81],[3,49,62.5]]){
      c.save();c.translate((tile-1.5)*14,0);
      c.beginPath();c.rect(-6.85,lo,13.7,hi-lo);c.clip();
      c.scale((tile===2?-1:1)*(tile===1?.91:.74),1);
      if(back){
        if(tile===2)line(c,'#43312E',.93,'M-5.3 73 Q1.21 68 -.74 72 Q-1.23 73.94 .83 73.48 M-4.1 75.5 Q2.9 79.36 4 73');
        if(tile===3)line(c,'#43312E',1.02,'M-3.5 59 Q.31 54 5.1 56.6 M-4.84 60.26 Q-1.06 56.71 1 58.54');
      }
      tattoos(c);c.restore();
    }
  });
  return page;
}
