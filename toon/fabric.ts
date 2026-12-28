import { CanvasTexture, SRGBColorSpace } from 'three';
import { mobileBudget } from '../mobileBudget';
import { gold } from '../2d/ink';
import { type Body,type Colors, isMens, sides, starter, tint } from './roster';
import { type Print,tau,clamp } from './mesh';
import { equipment, shortsDye, tallSockTop } from './wardrobe';
import { mensPrint } from './mensPrint';

// Each item has its own normalized coordinates, gutter and mip chain.
// [pixel width, height, nominal radius, low and high bind stations]
const panels={
  vest:[2048,1024,7.42,59,83],
  shorts:[1536,768,4.96,44,63.5],
  belt:[1536,256,7.47,56,64],
  tights:[1024,1536,3.5,5,53],
  jacket:[1024,1024,3.32,56,83],
  torso:[1536,1024,6.9,55,90],
  collar:[1024,384,2.28,78,85],
  calf:[768,1024,3.13,11,51],
  forearm:[512,768,1.89,48,74],
  sock:[512,512,1.79,5,16],
  shoe:[1024,512,3.84,1,11],
  cuff:[512,384,1.45,48,56],

} as const;
export type Panel=keyof typeof panels;
const gutter=9;
export function pattern(id:Panel,flip=false,split=false):Print {
  const [w,h,,lo,hi]=panels[id];
  return (p,_,u)=>{
    const x=flip?1-u:u;
    return [(gutter+(w-2*gutter)*(split?(x+Number(flip))*.5:x))/w,
      1-(gutter+(h-2*gutter)*clamp((hi-p.y)/(hi-lo)))/h];
  };
}
const ox='#450F24',wine='#5A0822',coal='#211224',cream='#FFFAF2',lemon='#FFEDD2';
const auburn='#6A2B20',teal='#164549';


export function wardrobe(b:Body,c:Colors) {
  const textures=new Map<string,CanvasTexture>();
  // Budget by device, including a phone rotated to landscape. Keep authored
  // coordinates and UV gutters unchanged while reducing backing-store area.
  const mobile = mobileBudget();
  let g:CanvasRenderingContext2D;
  const val=!!b.jacket;
  const kit=(b.outfit??equipment(b.id)),shorts=shortsDye(c,kit);
  const custom=starter(b.id)||!!kit,mina=b.id==='mina',amara=b.id==='amara',camille=b.id==='camille';
  const stripe=c.secondary,ink=c.deep;
  const piping=c.signature?kit?.piping??cream:c.print;
  const glint=kit&&c.dark?tint(c.primary,cream,.055):c.shine;

  function panel(id:Panel,draw:(back:number,side:number)=>void){
    const [w,h,r,lo,hi]=panels[id];
    const sheet=document.createElement('canvas');
    const scale=mobile ? .25 : 1;
    sheet.width=w*scale;sheet.height=h*scale;
    const context=sheet.getContext('2d');
    if (!context) {
      sheet.width=sheet.height=1;
      return;
    }
    g=context;
    g.save();
    g.scale(scale,scale);
    g.beginPath();g.rect(3,3,w-6,h-6);g.clip();
    g.translate(gutter+(w-2*gutter)/4,gutter+(h-2*gutter)*hi/(hi-lo));
    g.scale((w-2*gutter)/(r*tau),-(h-2*gutter)/(hi-lo));
    g.lineCap='round';g.lineJoin='round';
    draw(Math.PI*r,Math.PI*r/2);
    finishPanel(id,Math.PI*r,Math.PI*r/2);
    g.restore();
    const texture=new CanvasTexture(sheet);
    texture.name=b.id+' · '+id;
    texture.colorSpace=SRGBColorSpace;
    texture.anisotropy=8;
    textures.set(id,texture);
  }
  function paint(d:string,col:string,stroke?:string,width=.075) {
    const path=new Path2D(d);
    g.fillStyle=col;g.fill(path,'evenodd');
    if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(path);}
  }
  function line(d:string,col:string,width=.08) {
    g.strokeStyle=col;g.lineWidth=width;g.stroke(new Path2D(d));
  }
  function bar(x:number,y:number,w:number,h:number,col:string) {
    g.fillStyle=col;g.fillRect(x,y,w,h);
  }
  function mirror(x:number,k:number,draw:()=>void) {
    g.save();g.translate(x,0);g.scale(k,1);draw();g.restore();
  }
  // In pattern space the stitches compress and stretch with each fold.
  function finishPanel(id:Panel,back:number,s:number){
    const track=(path:string,x:number,y:number)=>{
      line(path,'#220F253D',.105);
      g.save();
      g.translate(x,y);
      g.setLineDash([.136,.095]);
      line(path,'#FFF4D95C',.052);
      g.restore();
    };
    if(id==='vest'){
      for(const x of [0,back])for(const side of sides)mirror(x,side,()=>{
        const shape=mens?'M8.63 74.1Q6.44 71.6 7.38 67.4':
          'M8.44 74.7Q6.18 71.5 6.67 68.2';
        track(shape+'T7.62 '+(val?65.6:62.4),-.144,0);
      });
      if(!val&&!mens)mirror(back,1,()=>{
        track('M-7.6 75.74Q0 73.63 7.6 75.74',0,.127);
        bar(-.91,74.47,1.82,.39,'#27162757');
        bar(-.78,74.7,1.56,.06,'#FFF3D67D');
      });
    }else if(id==='shorts'&&!kit?.trousers){
      for(const side of sides)mirror(side>0?0:back,side,()=>{
        track('M-5.8 51.11Q-.69 50.72 3.5 51.2L5.45 52.27',0,.133);
        for(let i=0;i<4;i++)line('M5.23 '+(52.18+i*.079)+'l.49 .1','#24172B66',.046);
      });
    }else if(id==='belt'){
      for(const y of val?[58.12,59.86]:[60.47,61.84]){
        track('M'+(-s-.3)+' '+y+'h'+(2*back+.6),0,.087);
      }
    }
  }
  const mens=isMens(b.id)?mensPrint(b.id,c,shorts,{paint,line,bar,mirror}):undefined;

  function arrows(x:number,y:number,w:number){
    g.save();g.translate(x,y);g.scale(w,w);
    for(const dy of [0,.51]) {
      g.translate(0,dy);
      paint('M-.48 -.31L0 0L.48 -.31V-.05L0 .27L-.48 -.05Z',gold,coal,.055);
      line('M-.42 -.05L0 .21L.42 -.05',cream,.032);
    }
    g.restore();
  }

  // Original jerseys keep their side colours below the armholes. Both ends
  // of the vest map meet at the right rib. The shorts wrap at the inseam.
  const signatureInset=c.signature&&(camille||mina);
  function originalInset(thigh:boolean) {
    if(thigh){
      const panel='M-2.59 59.24Q-2.81 56.83 -4.2 52.56L-.76 52.8L.06 53.67L.95 52.78L3.83 52.48Q2.34 55.63 2.84 58.87Z';
      paint(panel,camille?cream:stripe);
      paint('M-2.12 59.21Q-2.22 56.67 -3.57 52.61L-.76 52.8L.06 53.67L.95 52.78L3.25 52.55Q1.84 55.85 2.35 58.91Z',camille?stripe:cream);
      if(mina){
        paint('M-1.27 59.15Q-1.1 56.65 -2.44 52.69L-1.63 52.75Q-.4 56.53 -.58 59.1Z',stripe);
      }else{
        paint('M-2.26 57.71L1.59 56.03L-.17 56.32L2.06 54.72L-2.74 56.31L-.55 56.18Z',tint(stripe,ink,.37));
      }
    }else if(camille){
      paint('M-4.48 72.19L-.32 71.5L3.73 72.56Q2.64 68.41 3.01 67.72L3.93 63.69L1.85 63.06L-3.49 63.31L-2.77 66.73Z',cream);
      paint('M-3.93 72.1L-.32 71.5L3.2 72.42Q2.18 68.53 2.51 67.68L3.41 63.53L1.85 63.06L-2.96 63.28L-2.26 66.69Z',stripe);
      paint('M-3.6 71.03L1.35 68.19L-.38 68.64L2.78 65.95L-2.42 67.18L-.59 67.66Z',tint(stripe,ink,.36));
    }else{
      paint('M-4.52 72.39Q-3.36 69.42 -4.31 68.36Q-2.42 67.17 -3.82 63.25L2.74 63.15Q1.54 67.45 3.84 71.82L.36 71.03Z',stripe);
      paint('M-3.71 72.12Q-2.61 69.34 -3.54 68.48Q-1.75 67.08 -3.02 63.24L2.04 63.16Q.92 67.6 3.06 71.64L.36 71.03Z',cream);
      paint('M-3.71 72.12Q-2.61 69.34 -3.54 68.48Q-.1 69.92 2.28 69.73L3.06 71.64L.36 71.03Z',gold);
      paint('M-3.54 68.48Q-.1 69.92 2.28 69.73L2.09 69.1Q.33 69.19 -1.66 68.32Q-.31 66.72 -1.06 63.21L-1.81 63.22Q-1 66.95 -3.54 68.48Z',stripe);
    }
  }

  // The reference stripes turn back before the shoulder and hip folds.
  // Keep their width and colour order on the ribs and outer thigh only.
  function sidePanel(thigh:boolean){
    const ruby=b.id==='ruby'&&c.signature;
    const outer=ruby&&thigh?c.primary:stripe;
    const edge=ruby&&!thigh?c.fold:thigh&&b.id==='jade'?cream:piping;
    const sweep=b.id==='freya'||b.id==='luana';
    const inset=b.id==='kira'||(b.id==='roxy'&&!thigh);
    const wide=b.id==='nadege'||b.id==='saran'||b.id==='defne';
    if(wide){
      if(thigh){
        paint('M4.19 58.92Q4.01 56.16 2.97 54.74L4.44 52.29L6.94 52.72L5.89 54.91L7.42 58.16Z',edge);
        paint('M4.61 58.7Q4.42 56.25 3.45 54.77L4.78 52.48L6.94 52.72L5.89 54.91L7.42 58.16Z',outer);
      }else{
        paint('M8.86 72.84Q7.33 71.61 5.98 68.49L6.35 66.91L4.93 63.92L7.06 64.61L8.95 67.22L8.5 68.51L9.63 71.33Z',edge);
        paint('M8.86 72.37Q7.53 71.16 6.41 68.53L6.76 66.87L5.46 64.38L7.06 64.61L8.95 67.22L8.5 68.51L9.63 71.33Z',outer);
      }
    }else if(thigh){
      if(sweep){
        paint('M4.57 58.88Q4.07 55.94 2.07 53.04L4.27 54.66L6.91 52.35L5.94 55.61L6.57 58.76Z',edge);
        paint('M4.72 58.67Q4.25 55.71 2.93 54.13L4.29 55.14L6.35 53.34L5.58 55.45L6.07 58.62Z',outer);
        return;
      }
      paint('M4.19 58.92Q4.01 56.16 2.97 54.74L4.44 52.29L6.54 52.72L5.23 54.84L6.86 58.43Z',inset?outer:edge);
      paint('M4.54 58.7Q4.35 56.12 3.48 54.76L4.76 52.58L6.02 52.86L4.86 54.86L6.27 58.34Z',inset?edge:outer);
    }else if(sweep){
      paint('M8.92 72.64Q6.13 70.91 6.25 68.09L4.35 63.91L6.13 64.67Q7.89 66.02 8.92 72.64Z',edge);
      paint('M8.71 71.83Q6.84 69.86 6.69 67.93L5.12 64.78L6.13 65.22Q7.79 66.86 8.71 71.83Z',outer);
    }else{
      paint('M8.86 72.84Q7.33 71.61 5.98 68.49L6.35 66.91L4.93 63.92L7.06 64.61L8.37 67.09L7.91 68.61Z',inset?outer:edge);
      paint('M8.47 72.02Q7.21 70.72 6.35 68.53L6.72 66.87L5.46 64.38L6.83 64.87L7.99 67.17L7.51 68.66Z',inset?edge:outer);
    }
  }

  // Sewn panels and areas of compression follow the five generated turns.
  // Long angular wedges, broken highlight edges and narrow seam returns
  // stay sharp independent of additional normal or shadow detail.
  const dye=(original:string,team:string)=>c.signature&&!custom?original:team;
  panel('vest',(back,s)=>{
    bar(-s-1,56,2*back+2,30,c.primary);
    if(mens)return mens.vest(back);
    if(val){
      // The shell, hood and the entire sleeve share one bolt of cloth.
      // Keep Val's crest and flash on the sternum, clear of both sockets.
      // Bias-cut satin inset and the shadow of the raised lightning tape.
      const insert='M-6.32 75.62Q-3.67 75.46 -1.78 75.03L.77 73.6L-.47 73.72Q3.36 71.1 7.26 65.6L3.21 66.02L-3.67 69.68L-1.88 67.48L-5.86 69.96Z';
      paint(insert,dye('#650F2A',c.deep),'#300C245E',.077);
      g.save();g.clip(new Path2D(insert));
      paint('M-6 76L-1.09 75.35L6.84 66.32Q2.61 70 -6 73.34Z','#F44A5738');
      paint('M-7 73.38L1.19 69.45L-.58 70.8L6.66 66.15L-4 67Z','#190D2566');
      for(let i=-8;i<7;i+=1.13)mirror(i,1,()=>{
        for(let y=66;y<76;y+=1.33)line('M-.42 '+y+'l.42 .32 .42 -.32','#FFC29322',.092);
      });
      g.restore();
      line('M-5.4 69.51L-2.14 67.61M-3.48 69.34L2.93 66.03','#FF908E9E',.063);
      paint('M-5.9 67.4Q-2.11 66.41 2.6 66.71L.42 66.03L-3.49 66.09Z','#4F001C66');
      mirror(back,1,()=>{
        paint('M-5.63 69.82L-.71 68.43L5.15 70.25L1.2 68.42L5.73 68.97L-.52 66.38Z',dye('#C80F20',c.fold));
      });
      g.beginPath();g.ellipse(-3.36,74.32,1.52,1.49,0,0,tau);
      g.fillStyle='#3309218C';g.fill();
    }else{
      for(const [x,sign] of [[0,1],[back,-1]])mirror(x,sign,()=>{
        g.globalAlpha=.56;
        paint('M-8.58 76.62Q-5.85 73.58 -2.99 71.83Q.72 69.07 5.14 73.38L2.13 69.28L4.47 70.81L-1.08 66.71L1.51 70.06L-3.31 67.61L-.69 70.55L-4.49 69.09Z',dye('#DA5005',c.fold));
        paint('M-6.27 71.71L-3.59 69.93L-1.06 68.98L-3.01 69.31L-5.37 70.14Z',dye('#AD400D',c.deep));
        paint('M-6.14 66.82Q-2.09 66.92 3.32 71.32L.71 68.69L3.13 69.92Q.66 67.24 -3.8 66.15Z',dye('#FF9B28',glint));
        paint('M-8.52 66.31L-3.4 64.74Q1.92 62.43 6.22 66.42L4.36 64.42L7.26 64.68L3.28 63.23L.99 62.18L-2.47 63.98L-5.91 64.57L-4.23 64.01Z',dye('#BA4009',c.shadow));
        paint('M-8.48 63.94L-4.88 63.09L-.26 62.76L-2 62.41L4.04 62.44L7.23 63.97L7.54 61.1L-8.6 61.64Z',dye('#923718',c.deep));
        paint('M-5.14 65.95L-2.93 65.95L-.47 65.12L-2.27 65.43L.97 64.08L-4.53 65.22Z',dye('#FFBD55',glint));
        line('M-4.81 63.67Q-.62 63.01 2.18 62.88L4.42 63.09M2.97 65.07L4.42 65.72',custom?ink:auburn,.083);
      });
      // Short motifs sit on the ribs, away from the armholes.
      if(signatureInset){
        for(const x of [-s,s,back+s])mirror(x,x===s?1:-1,()=>originalInset(false));
      }else if(kit){
        for(const sign of sides){
          mirror(0,sign,()=>sidePanel(false));
          mirror(back,sign,()=>sidePanel(false));
        }
        if(b.id==='luana')paint('M-5.08 72.58L-4.18 74.77L-4.03 74.09L-2.29 73.62Q-4.14 73.88 -5.08 72.58Z',stripe);
      }else if(!amara)for(const sign of sides)mirror(0,sign,()=>{
        if(camille){
          paint('M4.06 70.66L6.23 68.28L5.79 68.42L7.35 65.43L4.31 67.79L5.06 67.94Z',stripe);
          paint('M4.61 69.8L5.82 68.23L4.88 67.86L5.63 68.46Z',cream);
        }else if(mina){
          paint('M7.3 69.21Q6.6 66.26 2 63.29Q5.7 64.64 7.16 66.2Z',stripe);
          paint('M6.63 67.42Q5.76 65.9 4.12 64.87L6.58 66.04Z',c.signature?gold:cream);
        }else{
          paint('M6.8 70.61Q6.71 67.01 2.5 64.98L4.66 65.36L2.21 63.4Q7.04 64.21 7.44 67.18Z',custom?stripe:teal);
          paint('M6.54 68.88Q5.37 66.56 3.01 65.31L4.79 65.58Z',lemon);
        }
      });
      if(amara){
        paint('M-6.96 64.25Q-.91 65.82 7.05 71.35L5.62 68.48L7.03 68.63Q-.21 63.87 -6.59 63.45Z',stripe);
        paint('M-4.83 64.89Q.04 66.16 5.39 69.82Q1.16 66.22 -4.83 64.89Z',gold);
      }
    }
    // Keep the small knit dimples below the graphics.
    g.globalAlpha=.1;
    for(let i=0;i<80;i++)for(let j=0;j<48;j++){
      const x=-s+2*back*((i+(j%2)*.5)/80), y=60+j*.46;
      if(y>65&&y<69)bar(x,y,.052,.103,coal);
    }
    g.globalAlpha=1;
  });
  panel('belt',(back,s)=>{
    bar(-s-.5,55,2*back+1,10,val?wine:dye('#E86209',shorts.fold));
    const bottom=val?57.71:60.12,top=val?60.54:62.17;
    if(val){
      bar(-s-.5,57.62,back*2+1,.29,coal);
      bar(-s-.5,60,back*2+1,.32,cream);
      bar(-s-.5,60.32,back*2+1,.32,coal);
      line('M-.69 58.37L.61 59.75M.61 58.37L-.69 59.75',coal,.37);
      line('M-.69 58.37L.61 59.75M.61 58.37L-.69 59.75',gold,.155);
      for(const k of sides)for(const y of [58.37,59.75]){
        g.beginPath();g.arc(k*.65,y,.118,0,tau);g.fillStyle=gold;g.fill();
      }
    }else{
      for(let j=0;j<144;j++){
        const x=-s+j*back/72;
        bar(x,bottom,.07,top-bottom,dye('#AB4310',shorts.shadow));
        bar(x+.1,bottom+.08,.06,top-bottom-.31,dye('#FF9122',shorts.shine));
      }
    }
    bar(-s-1,bottom,back*2+2,.122,val?coal:custom?shorts.deep:auburn);
    bar(-s-1,top-.132,back*2+2,.132,val?coal:custom?shorts.deep:auburn);
  });
  function shortsPanel(back:number,s:number,moon=false){
    const c=shorts;
    // Trousers have one continuous vertex dye down to the ankle. Leave
    // the fabric transparent in the same places as the lower leg map.
    const trousers=mens&&kit?.trousers;
    if(trousers){
      g.save();
      g.beginPath();g.rect(-s-.5,50.96,back*2+1,59.4-50.96);g.clip();
    }else bar(-s-.5,44,back*2+1,20,c.primary);
    if(mina&&c.signature)bar(-s-.5,44,back*2+1,20,gold);
    for(const half of sides)mirror(half>0?0:back,half,()=>{
      // Seams settle into the inner thigh on both legs.
      g.globalAlpha=mina&&c.signature?.29:val?.62:.42;
      paint('M-8.37 62L-4.46 60L-4.73 58.2Q-1.12 55.6 1.14 55L-3.04 55.94L-5.33 56.7Q-4.47 54.72 -1.37 52.52L-3.77 53.56L-6.47 49.68L-8.47 47Z',
        val?dye('#C00D1B',c.shadow):dye('#D44C06',c.shadow));
      paint('M-6.46 49.4L-4.72 52.55L-3.47 51.18Q-2.16 50.47 -.78 50.39L-3.39 50.5L-4.85 51.6L-6.13 49.6Z',val?dye('#920521',c.deep):dye('#A7350E',c.deep));
      paint('M-4.39 55.27L-1.23 53.48L3.79 57.2L.38 53.91L1.93 54.13L-1.26 53.02Z',val?dye('#DA0315',c.fold):dye('#E85E04',c.fold));
      paint('M-2.7 51.05L1.94 52.55L.46 51.64L2.22 51.87L.22 51.22Z',val?dye('#FF3626',c.shine):dye('#FFAB2B',c.shine));
      line('M-6.08 59Q-6.1 55.25 -4.71 53.58L-4.04 52.57',val?dye('#7A121F',c.deep):dye('#943412',c.deep),.092);
      g.globalAlpha=1;
      // A compact badge on the outside of each thigh leaves the hip
      // and turned hem solid when the leg folds into the trunk.
      if(signatureInset)return; // Print across both halves after the folds.
      const accent=val?wine:custom?stripe:teal;
      if(mens){
        // Both shorts lengths use the same 49.67–60.04 printed range.
        // Keep the flash clear of the raised outside corner of the vent.
        g.save();
        if(!kit?.trousers){
          g.translate(0,59);
          g.scale(1,1.13);
          g.translate(0,-59);
        }
        mens.thigh();
        g.restore();
      }else if(kit){
        sidePanel(true);
      }else if(camille){
        paint('M4.34 53.42L7.6 51.52L6.09 51.74L7.47 49.47L4.65 51.12L5.71 51.4Z',accent);
      }else if(mina||amara){
        paint('M7.1 54.18Q6 51.41 2.46 49.36L5.44 49.87L6.96 51.15Z',accent);
        paint('M6.35 52.17L3.36 49.74L5.07 50.03Z',amara?gold:cream);
      }else {
        paint('M6.84 53.2L5.61 51.94L6.06 52.14L3.32 49.58L5.61 50.06L6.77 51.26Z',accent);
        paint('M6.67 51.5L5.94 49.46L4.6 49.31Z',val?gold:cream);
      }
    });
    if(signatureInset)mirror(s,1,()=>originalInset(true));
    if(mens){
      if(trousers)g.restore();
      else{
        bar(-s-.5,59.4,back*2+1,4.6,c.primary);
        bar(-s-.5,44,back*2+1,6.96,c.primary);
      }
      mens.hip();
    }
    if(val)arrows(-.39,50.11,2.03);
    if(moon){
      // The right leg's UV runs from outside to inside on the front.
      // A light club's shorts can be the same gold as the crescent.
      paint('M.44 57.06C1.69 58.2 3.38 56.69 2.53 55.23C1.84 54.04 .02 54.42 -.05 55.76C.55 54.83 2.02 55.11 2 56.24C1.98 57.09 1.12 57.51 .44 57.06Z',
        gold,c.dark?undefined:c.print,.22);
    }
  }
  panel('shorts',(back,s)=>{
    if(b.id!=='tala')return shortsPanel(back,s);
    // Right leg alone carries the moon. Share one texture and draw call.
    for(const right of [false,true]){
      g.save();
      g.translate((right?1.5:-.5)*s,0);
      g.scale(.5,1);
      shortsPanel(back,s,right);
      g.restore();
    }
  });
  if(b.tight||b.pad)panel('tights',(back,s)=>{
    if(mens)return mens.leg(back,s);
    if(kit){
      bar(-s-.5,5,back*2+1,49,kit.tights??b.gear!);
      if(b.id==='freya'){
        // Ice ribbons disappear into the outer fold above and below the
        // knee. The loaded patella retains the dark stocking all around.
        paint('M-.43 48.25L.64 48.25Q1.57 42.61 6.18 37.82L4.52 38.06Q1.46 41.48 -.43 48.25Z','#BCE8FF');
        paint('M6.21 45.24Q2.56 42.24 -1.91 38.23L-1.06 36.42L6.96 44.54Z','#83BEEB');
        paint('M-3.32 17.47L-3.47 19.47Q.81 21.23 6.07 25.71L6.62 24.23Q1.57 19.69 -3.32 17.47Z','#BCE8FF');
      }else if(b.id==='defne'){
        paint('M-2.95 45.98L-2.51 46.08Q-.49 40.23 2.31 36.92L1.87 36.54Q-.83 39.64 -2.95 45.98Z','#926AB3');
        paint('M-1.59 15.05Q-.81 21.53 1.88 26.33L2.19 26.02Q-.52 20.29 -1.19 15.05Z','#926AB3');
      }else if(b.id==='saran'){
        // The bent front of the pad occupies less screen width than the
        // unrolled UV. Wrap the facing around the knee, keeping its profile.
        g.save();g.scale(1.40,1);
        const plate='M-1.11 34.16L1.13 34.16L2.21 32.79L1.91 29.09L.97 27.97L-.95 27.97L-1.94 29.09L-2.22 32.79Z';
        paint(plate,'#363444','#12121C',.61);
        line(plate,'#BFC0C7',.156);
        paint('M-1.84 32.75L-.98 33.89L.96 33.89L1.65 32.89L.81 33.27L-.87 33.34L-1.63 31.92Z','#565564');
        paint('M-1.69 30.32L-.8 28.94L.67 28.89L1.65 30.47L1.53 29.2L.81 28.34L-.82 28.34L-1.57 29.23Z','#292735');
        g.restore();
      }else if(b.id==='jiyeon'){
        g.save();g.translate(0,31);g.scale(1.59,.91);g.translate(0,-31);
        const pad='M-.14 33.98C2.71 34.28 3.07 27.98 .03 27.94C-2.84 27.95 -2.93 33.69 -.14 33.98Z';
        paint(pad,'#302B3D','#171526',.52);
        line(pad,'#CAC8D9',.15);
        paint('M-1.63 31.46Q-1.19 34.72 .84 33.33Q-.78 33.82 -1.63 31.46Z','#645E70');
        g.restore();
      }else if(b.id==='roxy'){
        paint('M-3.88 29.53L-1.11 30L-2.37 27.19L-1.96 29.49Z','#1B1924');
        paint('M1.09 34.89L2.51 32.73L2.89 30.33L2.49 33.55Z','#3B3844');
      }
      return;
    }
    if(mina){
      bar(-s-.5,5,back*2+1,49,cream);
      paint('M-3.6 32.1L-.52 30.3L1.14 33.12L.66 29.3L-1.43 28.41Z','#CFD1EA');
      return;
    }
    if(amara){
      bar(-s-.5,5,back*2+1,49,b.gear!);
      paint('M-2.34 29L-.89 33.2L1.43 36L.24 32.3L1.71 31.15L-.56 29.76Z','#1C503E');
      return;
    }
    if(val) {
      bar(-s-.5,5,back*2+1,49,ox);
      for(const [y,h] of [[35.41,.28],[34.8,.35],[25.56,.25]])bar(-s-.5,y,back*2+1,h,cream);
      bar(-s-.5,24.25,back*2+1,1.14,'#390E24');
    } else {
      bar(-s-.5,5,back*2+1,49,teal);
      for(const x of [0,back])mirror(x,x===0?1:-1,()=>{
        paint('M-4.03 29L-.95 30.8L-.46 33.11L-.02 31.36L1.5 31.95L3.21 35.04L2.14 31.19L2.74 29.82L.46 27.63L-1.82 27.84L.06 30.57Z','#0B343B');
        paint('M-2.48 33.61Q-1.79 38.75 -.56 41.21L-1.74 36.44L-1.36 37.44Z','#2F6260');
      });
      // Pattern is mirrored onto the anatomical right leg.
      bar(1.8,45.18,back-3.6,10,'#FB7611');
      line('M2.29 45.74L2.03 49L2.5 53.6',lemon,.74);
      for(const [y,h] of [[44.1,1.69],[20.28,1.82],[17.84,1.4]]){
        const path=new Path2D();
        for(let j=0;j<=128;j++) {
          const a=(j/128-.25)*tau;
          const py=y+(y>40?1.22:-2.17)*Math.sin(a)+(y>40?.59:.24)*Math.cos(a*2);
          path.lineTo(a*3.5,py);
        }
        g.lineWidth=h+.2;g.strokeStyle=coal;g.stroke(path);
        g.lineWidth=h;g.strokeStyle=lemon;g.stroke(path);
      }
    }
  });
  if(val)panel('jacket',(back,s)=>{
    // The elbow flexion and shoulder have the same solid jersey colour
    // through the full turn. Sculpted ridges supply the shifting light.
    bar(-s-1,55,back*2+2,30,c.primary);
    for(const x of [0,back])mirror(x,x===0?1:-1,()=>{
      paint('M-3.46 64.12Q-1.47 62.86 2.28 63.72L-.11 63.19L.84 62.59Z',dye('#C90B1C',c.fold));
      paint('M-2.55 62.32L1.36 62.86L1.94 62.68L-.2 62.36Z',dye('#FF4238',c.shine));
    });
  });
  panel('torso',(back,s)=>{
    // Pigment overlays fade into the base tone. The navel, clavicle and
    // inner collar shadow stay on skin as the zipper and jersey move.
    if(!val)return;
    for(const side of sides)mirror(0,side,()=>{
      paint('M.48 79.66Q1.33 80.87 2.88 80.72L4.28 80.46L2.83 80.5L1.76 80.36Z','#BE696283');
      paint('M.27 79.72L1.63 80.08L4.51 80.17L2.52 79.91Z','#FFF4E9C9');
      paint('M1.93 80.62L1.16 81.59L2.41 84.1L2.11 82.49L2.96 80.92Z','#E28C735C');
      paint('M3.99 65.34L4.04 63.38L4.67 62.21L4.27 61.79L3.69 62.94Z','#B45E5D52');
      paint('M5.42 63.82L5.16 61.39L4.36 60.11L6.61 60.24L6.67 64.66Z','#D582645C');
      paint('M1.21 64.47L2.01 64.68L1.44 63.85Z','#D276603D');
      line('M.86 79.89L2.14 80.32L3.73 80.34','#FFF6ED69',.068);
    });
    paint('M.11 63.99L.23 62.89L.063 61.89L-.117 62.53L-.103 63.18Z','#A5524F80');
    line('M.106 63.38Q-.03 62.79 .026 62.61','#A35555BA',.062);
    bar(-s-1,64.57,2*back+2,1.08,'#AF554F45');
  });
  if(b.id==='ish')panel('collar',(back,s)=>{
    bar(-s-1,77,2*back+2,10,b.gear!);
    for(const x of [0,back])mirror(x,1,()=>{
      paint('M-3.83 82.91Q-1.33 81.27 3.54 82.49L.8 81.55L2.36 81.64Q-.79 80.39 -3.83 82.91Z','#202131');
      paint('M-3.74 81.47L-.19 80.73L2.24 81.07L-.58 80.22Z','#48465B');
    });
  });
  else if(!val&&!custom)panel('collar',(back,s)=>{
    bar(-s-1,77,2*back+2,10,'#174546');
    for(const x of [0,back])mirror(x,1,()=>{
      paint('M-4.46 83.39L.67 82.86L2.97 83.3L2.38 82.75L3.76 81.06L-.68 82.25L-2.05 81.9Z','#0E373D');
      paint('M-3.38 81.57L2.77 81.87L.28 81.27L2.61 79.82L-.48 80.44Z','#205153');
      line('M-1.15 82.71L2.31 82.99M-2.11 81.34L-.3 81.14','#0F3034',.055);
    });
  });
  panel('calf',(back,s)=>{
    // Heel and patellar tendon marks taper to a point. The light and
    // shadow panels occupy the lateral and medial sides respectively.
    paint('M-4.17 47.18Q-2.04 43.08 -1.31 38.56L-1.46 40.35L-2.64 35.73L-3.48 32.57L-4.3 35.97Z','#C0685749');
    paint('M-5.4 47.63L-2.12 46.03L-1.36 46.96L-.63 46.31L2.64 48.36L3.71 51.14H-6.47Z','#AC554955');
    paint('M-2.24 35.13Q-1.06 32.21 -.36 32.47L.43 33.09L-.23 31.61L-.54 30.86L-.56 31.72L-1.57 31.4Z','#DC84656E');
    paint('M-1.38 31.63L-.16 31.06L.27 31.24L-.47 30.61Z','#B3564850');
    paint('M-2.42 30.03Q-1.23 28 -2.23 20.53L-1.02 25.73L-.93 28.24L-1.54 27.62Z','#B35E5C39');
    paint('M1.47 31.91Q2.73 29.25 2.14 24.36L1.49 26.27L1.97 29.21Z','#FDF1DF8C');
    line('M-.65 32.37L.37 32.92M-1.84 24.08L-1.41 25.49','#E784644D',.083);
    mirror(back,1,()=>{
      paint('M-2.07 34.04Q-.37 32.31 1.87 32.54L1.04 32.82L2.59 31.82L-.07 32.13L-2.15 30.99L-1.08 32.51Z','#BD644C50');
      paint('M-.52 30.52L.17 26.88L.02 23.61L-.41 25.54L-.18 27.11Z','#BD604739');
      line('M1.24 23.12Q.62 20.12 .17 16.37','#D27B5A52',.094);
    });
    bar(-s-.52,48.73,back*2+1,4.22,'#D9827055');
    if(kit?.roll){
      // Extend the knit across the original sock join. Body UVs are
      // measured in bind units, so the top follows each loaded calf.
      bar(-s-.52,10,back*2+1,tallSockTop-10,kit.sock[0]);
      bar(-s-.52,tallSockTop-1.33,back*2+1,1.33,kit.roll);
      bar(-s-.52,tallSockTop-1.38,back*2+1,.13,'#15132761');
      for(const x of [0,back])mirror(x,1,()=>{
        if(b.id==='tala'){
          paint('M-3.83 22.84Q-.12 18.97 5.01 17.73Q-1.14 17.71 -3.83 22.84Z',gold);
        }else{
          paint('M3.62 23.16L4.18 23.16Q4.82 18.21 3.94 14.55Q4.09 19.09 3.62 23.16Z','#D94655');
        }
        paint('M-3.61 22.83Q-2.15 19.78 -2.12 14.53L-1.31 17.03Z','#17152840');
      });
    }
  });
  panel('forearm',(back,s)=>{
    if(mens||mina||b.id==='soraia'||(kit&&b.sleeve)){
      // This panel is shared by the two forearms. Translucent planes
      // shade knit and bare skin without exposing a flesh-coloured slash.
      paint('M-1.28 64.27L.34 62.98L1.78 63.21L.47 62.51L-.52 63.07Z','#14153236');
      paint('M.33 61.7L1.57 59.86L1.95 56.91L1.4 59.17Z','#FAFAFF1C');
      return;
    }
    paint('M-2.87 64.67L-1.38 63.39L.28 63.02L-.79 62.89L.14 62.49L-1.04 62.68L-1.47 61.32Z','#C9634C55');
    paint('M.23 62.48L.97 60.73L.71 57.24L1.76 58.96L1.32 61.55Z','#FFEBD568');
    mirror(back,1,()=>{
      paint('M-1.83 64.02L-.76 62.42L.04 62.92L.46 64.67L1.57 66.22L.29 62.57L.48 61.76L-.67 62.24Z','#AC57463D');
      line('M-.51 62.42L-.16 62.34L.26 62.69','#BA645449',.071);
    });
    if(!val)bar(-s-.51,49.49,back*2+1,1.46,'#C76B532A');
  });
  panel('sock',(back,s)=>{
    for(let i=0;i<40;i++){
      const u=-s+(i+.5)*back/20;
      bar(u,5,.049,12,'#47212927');
      bar(u+.047,5,.022,12,'#FFFDF22C');
    }
    paint('M-1.58 9.53Q-.71 10.04 2.3 10.21L1.49 9.63L2.17 9.54L-.16 9.51Z','#4E212537');
    bar(-s-.53,7.66,back*2+1,1.26,'#3D1C331B');
    if(kit?.tights&&!mens){
      bar(-s-.53,8.46,back*2+1,2.19,cream);
      bar(-s-.53,10.11,back*2+1,.19,kit.tights);
    }
  });
  panel('shoe',(back,s)=>{
    for(const x of [0,back])mirror(x,1,()=>{
      line('M-3.63 5.62L-1.89 5.28Q-.62 5.04 .07 5.11L3.49 5.58','#37151F35',.087);
      for(const sign of sides)mirror(0,sign,()=>{
        for(let j=0;j<3;j++)for(let i=0;i<4;i++){
          g.beginPath();g.arc(2.25+.28*i+.1*j,4.31-.226*j-.06*i,.048,0,tau);
          g.fillStyle='#1C17314F';g.fill();
        }
      });
    });
    bar(-s-.5,1.96,back*2+1,.33,'#3514233B');
  });
  if(!kit||kit.cuff)panel('cuff',(back,s)=>{
    if(mens){
      mens.cuff(back,s);
    }else if(kit?.cuff){
      const [ground,band]=kit.cuff;
      bar(-s-.4,48,2*back+.8,9,ground);
      bar(-s-.4,51.04,2*back+.8,1.54,band);
      if(b.id==='jiyeon'||b.id==='freya'){
        for(const y of [51.06,52.39])bar(-s-.4,y,2*back+.8,.16,cream);
      }
    }else if(custom){
      bar(-s-.4,48,2*back+.8,9,b.gear!);
      bar(-s-.4,51.78,2*back+.8,1.45,cream);
      bar(-s-.4,51.22,2*back+.8,.47,mina?gold:b.accent);
    }else if(!val){
      bar(-s-.4,48,2*back+.8,9,coal);
      bar(-s-.4,50.21,2*back+.8,3.09,teal);
      bar(-s-.4,51.02,2*back+.8,1.51,cream);
      bar(-s-.4,50.92,2*back+.8,.094,'#15363D');
      bar(-s-.4,52.62,2*back+.8,.094,'#15363D');
    }
    for(let i=0;i<51;i++){
      const u=-s+2*back*i/51;
      bar(u,48,.057,9,'#21122420');
      if(i%2===1)bar(u+.062,48,.029,9,'#FFF1DF33');
    }
    for(let j=0;j<5;j++)bar(-s-.5,49.96+j*.95,2*back+1,.065,'#1912271A');
  });

  return textures;
}
