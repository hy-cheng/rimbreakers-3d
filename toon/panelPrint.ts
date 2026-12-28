import { type Colors, tint, type Expansion } from './roster';

type InsertId=Expansion|'dani'|'soraia';
type Cut={
  // Open paths run from armhole to waist and belt to the outer split.
  rib:string; leg:string;
  tape:number; returnLine?:number; knit?:'bias'|'mesh'|'rib';
};

// Trace each side opening on the unrolled cloth. The return half is
// mirrored from the back centre, so these shapes meet at the outseam.
const cuts:Record<InsertId,Cut>={
  dani:{rib:'M7.58 77Q7.59 73.53 6.57 71.24Q5.76 69.62 6.96 66.7L6.09 65.19L6.69 61.1',
    leg:'M4.85 60.7Q3.54 56.73 3.86 54.43L3.23 49.42',tape:.47,knit:'rib'},
  soraia:{rib:'M7.24 81L7.03 74Q6.22 72.45 5.94 68.19L5.11 65.1L5.78 61.1',
    leg:'M4.17 60.7Q2.68 56.46 3.03 53.91L3.5 49.42',tape:.43,returnLine:2.53},
  jiyeon:{rib:'M7.6 77L7.11 72.9L6.39 68.57L6.76 67.29L5.82 64.47L6.19 61.1',
    leg:'M4.41 60.7Q4.28 57.37 3.46 55.4L4.39 49.42',tape:.41,knit:'bias'},
  freya:{rib:'M7.86 77Q8.23 72.55 6.18 68.39L7.56 69.03L5.26 64.36L6.77 61.1',
    leg:'M4.68 60.7Q4.07 55.94 2.07 53.04L4.27 54.66L5.63 49.42',tape:.33,returnLine:1.36},
  ruby:{rib:'M7.83 77L7.06 73.32Q5.73 70.09 6.58 66.92L5.83 61.1',
    leg:'M4.73 60.7L3.74 55.24L3.1 49.42',tape:.21,knit:'rib',returnLine:.81},
  ish:{rib:'M7.8 77L7.51 73.79L5.89 68.72L6.48 67.14L5.24 61.1',
    leg:'M4.59 60.7L3.37 55.61L4.15 49.42',tape:.32,returnLine:1.91,knit:'bias'},
  luana:{rib:'M8.03 77Q8.76 71.43 6.52 68.11Q4.93 65.56 6.66 61.1',
    leg:'M4.55 60.7Q3.85 56.06 2.23 54.02L4.34 54.91L6.35 49.42',tape:.32,returnLine:1.56},
  tala:{rib:'M7.7 77Q7.33 71.61 6.08 68.49L6.49 66.91L5.48 61.1',
    leg:'M4.91 60.7Q3.93 56.77 3.64 54.89L4.8 49.42',tape:.23,knit:'rib'},
  defne:{rib:'M8.21 77Q6.18 72.42 6.4 68.33L5.81 64.69L6.44 61.1',
    leg:'M4.42 60.7Q2.89 56.28 3.94 53.76L5.66 49.42',tape:.37,knit:'bias'},
  nadege:{rib:'M7.7 77L6.43 71.73L6.84 69.34L5.19 64.1L6.1 61.1',
    leg:'M4.29 60.7L3.41 56.56L2.57 49.42',tape:.36,returnLine:.84},
  saran:{rib:'M7.66 77L7.16 72.24L5.01 68.49L6.19 69.04L5.1 64.51L6.03 61.1',
    leg:'M4.8 60.7L3.16 55.31L4.3 56.05L3.06 49.42',tape:.29,knit:'bias'},
  jade:{rib:'M7.94 77L7.41 73.84L5.73 69.65L6.19 67.6L5.53 61.1',
    leg:'M4.9 60.7L3.44 56.31L4.17 55.52L3.24 49.42',tape:.44,returnLine:1.1},
  kira:{rib:'M7.6 77L7.4 72.28L5.47 68.3L6.61 66.93L4.85 61.1',
    leg:'M4.13 60.7L2.68 55.49L4.11 49.42',tape:.39,returnLine:2.12},
  roxy:{rib:'M7.58 77L6.92 72.92L5.43 69.08L6.49 67.76L5.3 61.1',
    leg:'M4.34 60.7L2.86 55.1L5.02 49.42',tape:.41,knit:'bias'},
};

// A narrow shadow at the joining seam, one reflected edge and individual
// thread catches. No added tags or logos. Offsets are in garment units.
export function topstitch(g:CanvasRenderingContext2D,d:string,offset:number,dy=0){
  const path=new Path2D(d);
  g.save();
  g.translate(offset,dy);
  g.strokeStyle='#190F2D57';g.lineWidth=.111;g.stroke(path);
  g.translate(-.025,.032);
  g.strokeStyle='#FFF1CE94';g.lineWidth=.055;
  g.setLineDash([.152,.102]);g.stroke(path);
  g.restore();
}

export function insert(g:CanvasRenderingContext2D,id:InsertId,leg:boolean,side:number,
  c:Colors,piping:string){
  const cut=cuts[id],d=leg?cut.leg:cut.rib;
  const top=leg?60.7:id==='soraia'?81:77,base=leg?49.42:61.1;
  const reverse=id==='kira'||(id==='roxy'&&!leg)||id==='jade';
  const field=id==='ruby'&&leg&&c.signature?c.primary:reverse?piping:c.secondary;
  const tape=id==='ruby'&&c.signature?c.fold:reverse?c.secondary:piping;
  const path=new Path2D(d+'H'+(side+.02)+'V'+top+'Z');
  const edge=new Path2D(d);
  g.save();
  // Two pieces of bias cut tape capture a softer knit. Clip all shading
  // to the facing so no ribs or highlights continue onto the chest.
  g.save();
  g.clip(path);
  g.fillStyle=field;g.fill(path);
  const highlight=tint(field,'#fff1db',c.dark?.12:.2);
  const shadow=tint(field,'#170e2b',.46);
  g.globalAlpha=.68;
  g.fillStyle=shadow;
  g.fill(new Path2D(leg?'M1 57.62L6.56 55.13L5.12 55.19L8 52.31L4.43 54.12L1 53.62Z':
    'M3 73.76L11.72 70.24L7.83 70.61L10.56 68.28L4 70.2ZM3 64.73L11.85 67.56L7.41 65.07L9.6 65.26L3 62.82Z'));
  g.fillStyle=highlight;
  g.fill(new Path2D(leg?'M2 54.04L5.78 53.47L7.9 51.88L5.1 53Z':
    'M4 68.23L9.5 67.7L7.71 67.46L5.27 66.79ZM7.04 73.58L11 72.23L8.06 72.51Z'));
  g.globalAlpha=1;
  const yarn=new Path2D();
  const knit=cut.knit??'mesh';
  if(knit==='mesh'){
    for(let j=0; j<(top-base)/.42; j++){
      for(let x=2+(j%2)*.21;x<side;x+=.42)yarn.rect(x,base+.42*j,.085,.156);
    }
    g.fillStyle='#1a102c33';g.fill(yarn);
  }else{
    for(let x=-6;x<side;x+=knit==='rib'?.24:.46){
      yarn.moveTo(x,base);yarn.lineTo(x+(knit==='rib'?1:9),top);
    }
    g.strokeStyle='#fff6e525';g.lineWidth=.069;g.stroke(yarn);
  }
  if(cut.returnLine){
    g.translate(cut.returnLine,0);
    g.strokeStyle=tape;g.lineWidth=cut.tape*.63;g.stroke(edge);
  }
  g.restore();
  g.strokeStyle='#1a0e294D';g.lineWidth=cut.tape+.16;g.stroke(edge);
  g.strokeStyle=tape;g.lineWidth=cut.tape;g.stroke(edge);
  g.translate(-cut.tape*.32,0);
  g.strokeStyle='#fff6e67A';g.lineWidth=.07;g.stroke(edge);
  topstitch(g,d,-.24);
  g.restore();
}
