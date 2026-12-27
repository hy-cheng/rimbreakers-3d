import { CanvasTexture, SRGBColorSpace, Vector3 } from 'three';
import { tunnelGuests } from './arenaFans';
import { finalsEntrance } from './finalsHall';
import { entranceEnds, entranceSide, mouth, portal } from './bowlCorners';
import { type Gallery, type Point, sides } from './bowlGallery';
import { Facades } from './facades';

const prints = {
  gametime: ['val','ish','dani','ruby'],
  solstice: ['amara','dani','ish','val'],
};

export async function loadEntryArt(id: string) {
  if (id !== 'gametime' && id !== 'solstice') return;
  return Promise.all(prints[id].map(async key => {
    const image = new Image();
    image.src = new URL('pack/'+key+'.webp',document.baseURI).href;
    // Keep the underlying arena graphic if a portrait is unavailable.
    try { await image.decode(); } catch { return new Image(); }
    return image;
  }));
}

// Each print continues across six steps, terminating at the concrete reveal.
function wallPrint(sunset:boolean, art:HTMLImageElement[]) {
  const canvas = document.createElement('canvas');
  canvas.width=1024; canvas.height=1024;
  const c=canvas.getContext('2d')!;
  const ink=sunset?'#2b164c':'#0a2650', light=sunset?'#ff9171':'#65dfff';
  const middle=sunset?'#cc367e':'#196dcc', edge=sunset?'#69e1ed':'#c6f5ff';
  function polygon(color:string, ...p:number[]) {
    c.fillStyle=color; c.beginPath(); c.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
    c.fill();
  }
  for(let wall=0;wall<2;wall++){
    c.save();
    c.translate(0,wall*512);
    c.beginPath(); c.rect(0,0,1024,512); c.clip();
    const wash=c.createLinearGradient(0,0,0,512);
    wash.addColorStop(0,ink); wash.addColorStop(.56,middle); wash.addColorStop(1,ink);
    c.fillStyle=wash; c.fillRect(0,0,1024,512);
    if(sunset){
      {
        const center=627;
        c.save();
        c.beginPath(); c.arc(center,282,217,0,Math.PI*2);c.clip();
        for(let i=0;i<14;i++){
          c.fillStyle=i<6?'#ffbaa2':light;
          c.fillRect(center-220,60+i*32,440,32-i*1.45);
        }
        c.restore();
      }
      for(const [i,color] of [ink,edge,middle].entries()){
        c.strokeStyle=color; c.lineWidth=[135,15,36][i];
        c.beginPath(); c.moveTo(0,385+i*25);
        c.bezierCurveTo(530,578,940,54+i*33,1450,294+i*30);
        c.quadraticCurveTo(1750,460,1024,223+i*33);c.stroke();
      }
    } else {
      polygon(ink,0,478,645,40,415,322,1024,119,1024,512,0,512);
      polygon(light,0,445,680,124,526,307,1174,53,413,442,518,264,0,499);
      polygon(middle,811,512,1024,378,1024,475);
    }
    c.fillStyle='#ffffff32';
    for(let y=0;y<512;y+=13)for(let x=(y%26?6:0);x<1024;x+=13){
      const size=1.2+1.15*Math.sin(x*.009+y*.012);
      c.beginPath(); c.arc(x,y,size,0,Math.PI*2); c.fill();
    }
    // Crop the original card poses at the waist and unify the uniforms
    // with each venue's screen-print palette.
    for (const i of [0,1]) {
      const image=art[wall*2+i];
      if (!image?.naturalWidth) continue;
      const key=prints[sunset?'solstice':'gametime'][wall*2+i];
      const height=i?798:590, width=height*1.22*image.naturalWidth/image.naturalHeight;
      const x=i?812:418;
      const y=(i?228:359)-height*({val:.194,ish:.135,dani:.197,ruby:.24}[key]??.193);
      c.save(); c.translate(x,y);
      if (wall===1) c.scale(-1,1);
      c.filter='grayscale(1) contrast(1.18)';
      c.drawImage(image,-width/2,0,width,height);
      c.restore();
    }
    c.globalCompositeOperation='multiply';c.fillStyle=sunset?'#ffb9d2':'#87ceff';c.fillRect(0,0,1024,512);
    c.globalCompositeOperation='screen';c.fillStyle=ink;c.fillRect(0,0,1024,512);
    c.globalCompositeOperation='source-over';
    polygon(middle,0,481,375,440,304,470,901,396,538,512,0,512);
    polygon(edge,0,472,370,424,330,442,0,485);
    polygon(light,873,512,1024,483,1024,512);
    c.fillStyle=ink;c.fillRect(0,490,2048,22);
    c.restore();
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace; map.anisotropy=4;
  return map;
}

// Two sections of one concrete atlas. The light pools are baked to the
// fluorescent spacing so the room needs no extra shadow or light passes.
function concrete() {
  const canvas=document.createElement('canvas');
  canvas.width=1024; canvas.height=768;
  const c=canvas.getContext('2d')!;
  let state=341;
  const random=()=> (state=Math.imul(state,1664525)+1013904223>>>0)/4294967296;
  for(const floor of [false,true]){
    c.save();
    c.translate(0,floor?384:0);
    c.beginPath();c.rect(0,0,1024,384);c.clip();
    const shade=c.createLinearGradient(0,0,0,384);
    shade.addColorStop(0,floor?'#43464a':'#575e65');
    shade.addColorStop(.23,floor?'#62636a':'#8a9094');
    shade.addColorStop(.77,floor?'#62636a':'#73777b');
    shade.addColorStop(1,floor?'#41444c':'#373d45');
    c.fillStyle=shade;c.fillRect(0,0,1024,384);
    for(let j=0;j<4;j++){
      const x=128+j*256,y=floor?192:54;
      const light=c.createRadialGradient(x,y,0,x,y,floor?191:247);
      light.addColorStop(0,floor?'#e6eff936':'#eefaff85');
      light.addColorStop(1,'#e6eff900');
      c.fillStyle=light;c.fillRect(x-250,0,500,384);
    }
    for(let i=0;i<18500;i++){
      const u=random(),x=random()*1024,y=random()*384;
      c.fillStyle=u>.48?'#10192a10':'#fafbed12';
      const d=.42+random()**5*3.5;
      c.fillRect(x,y,d,d*.74);
    }
    for(let x=0;x<1024;x+=256){
      c.fillStyle='#191b242e';c.fillRect(x,0,2,384);
      c.fillStyle='#ffffff20';c.fillRect(x+2,0,1,384);
      if (!floor) for(const dx of [25,231]) for(const y of [41,191,341]){
        c.fillStyle='#eff5fb55';c.beginPath();c.arc(x+dx,y+1,3,0,Math.PI*2);c.fill();
        c.fillStyle='#363837aa';c.beginPath();c.arc(x+dx,y,3,0,Math.PI*2);c.fill();
      }
    }
    c.restore();
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;map.anisotropy=4;
  return map;
}

// In the entrance frame +Z points onto the court. At the bend a player
// can wait out of sight at (turn*4, 0, -8.55), round the corner at x=0
// and run straight onto the apron. The elbow mirrors at the other end.
export function dressPassages(g:Gallery,art:HTMLImageElement[] = []) {
  const bank=entranceSide(g.id);
  const panels=new Facades(), shell=new Facades();
  const half=1.25, bend=-8.55, back=bend-half, front=bend+half;
  const p=new Vector3();
  for(const end of entranceEnds(g.id)){
    const gate=portal(end,bank),turn=-end*bank;
    g.portal(gate);
    const pt=(x:number,y:number,z:number):Point=>p.set(x,y,z).applyMatrix4(gate).toArray();
    // Stand just inside the opening, leaving the centre lane free.
    const yaw=Math.atan2(gate.elements[8],gate.elements[10]);
    tunnelGuests(g.group,.88,gate,g.id==='finals');
    if (g.id==='finals') finalsEntrance(g,mouth);
    function wall(x:number,z:number,x1:number,z1:number,light:number) {
      const width=Math.hypot(x1-x,z1-z);
      shell.quad(pt(x,0,z),pt(x1,0,z1),pt(x1,2.5,z1),pt(x,2.5,z),0xffffff,light,
        [.002,.002,Math.min(.998,width/6.52),.498]);
      g.box((x+x1)/2,.076,(z+z1)/2,Math.abs(x1-x)+.034,.152,Math.abs(z1-z)+.034,0x232935);
    }
    function slab(x:number,z:number,w:number,d:number,light:number) {
      const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2;
      shell.quad(pt(a,.004,l),pt(a,.004,r),pt(b,.004,r),pt(b,.004,l),0xffffff,light,[.001,.502,.998,.998]);
    }
    for (const s of sides) {
      const x=s*1.246,v=s>0?.5:0;
      if (g.id==='finals') {
        // Dark sloping returns with a narrow gold stripe under the handrail.
        const pitch=Math.atan2(.38,.8);
        g.box(x,1.90,-.88,.035,.049,6*Math.hypot(.38,.8),0xfdd102,0,pitch);
      } else for(let row=0;row<6;row++){
        const z=1.52-row*.8, top=.824+row*.38;
        panels.quad(pt(x,.065,z),pt(x,.065,z-.8),pt(x,top,z-.8),pt(x,top,z),
          0xffffff,.31-row*.019,[row/6,v+.5-top/6,(row+1)/6,v+.489]);
      }
      g.box(s*1.24,.055,-.88,.055,.11,4.8,g.ink);
      const stop=s===turn?front:back;
      wall(s*half,mouth,s*half,stop,.115);
      // Close the space between the thin lining and the seat supports.
      g.box(s*1.985,1.275,mouth-.045,1.465,2.55,.09,0x353b45);
    }
    wall(turn*half,front,turn*5.25,front,.086);
    wall(-turn*half,back,turn*5.25,back,.052);
    wall(turn*5.25,front,turn*5.25,back,.038);
    slab(0,-.88,2.53,4.8,.46);
    slab(0,(mouth+front)/2,2.51,mouth-front,.56);
    shell.quad(pt(-turn*half,.004,front),pt(turn*5.25,.004,front),pt(turn*5.25,.004,back),
      pt(-turn*half,.004,back),0xffffff,.42,[.001,.502,.998,.998]);
    g.box(0,2.54,(mouth+front)/2,2.54,.08,mouth-front,0x545965);
    g.box(turn*2,2.54,bend,6.54,.08,2.51,0x484e59);
    // Housings, end caps and two exposed tubes under each pool of light.
    for (const [x,z] of [[0,-4.12],[0,-5.75],[0,-7.38],[turn*1.18,bend],[turn*3.62,bend]]) {
      g.place(...pt(x,0,z),yaw+(x?Math.PI/2:0));
      g.box(0,2.463,0,1.34,.071,.306,0x555b62);
      g.box(0,2.423,0,1.31,.024,.282,0xc5cbd1);
      for(const s of sides){
        g.box(s*.619,2.39,0,.058,.062,.269,0x999fa4);
        g.rod([-.597,2.39,s*.065],[.597,2.39,s*.065],.044,0xf5fcff);
      }
    }
  }
  if (g.id!=='finals') panels.mount(g.group,'Players passage murals',wallPrint(g.id==='solstice',art));
  shell.mount(g.group,'Players passage concrete',concrete());
}
