import { onlookers } from './coastFans';
import { Concrete } from './coastConcrete';
import { spall, washing } from './streetWear';
import {CanvasTexture, SRGBColorSpace, type Object3D} from 'three';
import {addFan,fanBank,type Artwork} from './arenaFans';
import {Paint,type Point} from './platformMesh';

const cream=0xf2d5b6, iron=0x425057, rust=0x94523c;
const walls=[0xec9781,0xffcf92,0xf5d1af,0xf7e3c2,0xf5b672];
const tiles=[0xbc563d,0xea8154,0xb5543e,0xe89462];

// Sunburned plaster on the villas and the two painted end walls.
function plaster(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1536;
  const c=canvas.getContext('2d')!;
  let seed=8421;
  const r=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<6;i++){
    c.save();
    c.translate(i%2*768,Math.floor(i/2)*512);
    c.beginPath();c.rect(0,0,768,512);c.clip();
    c.fillStyle='#'+walls[i%5].toString(16);
    c.fillRect(0,0,768,512);
    if(i===5){
      // Glazed tile band below the road. A school of sardines swims
      // across the staggered blues of the old municipal pool colours.
      c.fillStyle='#496b81';c.fillRect(0,0,768,512);
      for(let x=0;x<768;x+=12)for(let y=0;y<512;y+=24){
        const line=y+37*Math.sin(x*.023+y*.006)+18*Math.cos(x*.051);
        c.fillStyle=line<110?'#edce93':line<166?'#e99b65':line<232?'#f7e8bf':
          line<280?'#5dabb2':line<364?'#25869b':'#245c7b';
        c.fillRect(x,y,11.4,23);
      }
      for(let j=0;j<9;j++){
        const x=40+j*89,y=316+77*Math.sin(j*2);
        c.fillStyle='#e3ddba';c.beginPath();
        c.ellipse(x,y,26,13,-.11,0,Math.PI*2);
        c.moveTo(x-22,y);c.lineTo(x-34,y-16);c.lineTo(x-34,y+17);c.fill();
        c.fillStyle='#293d55';c.fillRect(x+16,y-6,4,6);
      }
    }
    const g=c.createLinearGradient(0,0,0,512);
    g.addColorStop(0,'#3318329e');g.addColorStop(.12,'#b04a2d08');
    g.addColorStop(.62,'#fbe39912');g.addColorStop(1,'#50433888');
    c.fillStyle=g;c.fillRect(0,0,768,512);
    for(let j=0;j<920;j++){
      const x=r()*768,y=r()*512,w=2+14*r()**3;
      c.fillStyle=j%2?'#6229251f':'#fff5de47';
      for(let k=0;k<21;k++)c.fillRect(x+(r()-.5)*w,y+(r()-.5)*w,1+r()*4,1+r()*3);
      if(j%7===0)c.fillRect(x,0,w*.49,120*r());
    }
    for(let j=0;j<30000;j++){
      c.fillStyle=j%2?'#431b2626':'#fff9d637';c.fillRect(768*r(),512*r(),2,1);
    }
    if(i!==5)spall(c,768,512,1208+i*321);
    c.restore();
  }
  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
  return map;
}

function panel(p:Paint,a:Point,b:Point,h:number,index:number){
  const u=index%2*.5,v=Math.floor(index/2)/3;
  p.skin(a,b,[b[0],b[1]+h,b[2]],[a[0],a[1]+h,a[2]],u+.002,v+.002,u+.498,v+.331);
}

// Bent segmented trunks and folded fronds; the leaflets separate near their tips.
export function palm(p:Paint,x:number,y:number,z:number,h:number,lean:number){
  const trunk=(t:number):Point=>[x+lean*t*t,y+h*t,z-.45*t];
  const n=Math.ceil(h*3);
  for(let i=0;i<n;i++){
    const t=i/n,r=.14+.14*(1-t)**6+.09*t**6;
    p.rod(trunk(t),trunk((i+1)/n),r,rust+(i%3)*0x040403,r+.035,8);
    p.rod(trunk((i+.87)/n),trunk((i+1)/n),r+.04,0x653f36,r+.043,8);
  }
  const [u,v,w]=trunk(1);
  for(let k=0;k<19;k++){
    const a=k*2.4+x,c=Math.cos(a),s=Math.sin(a),lift=1-k/19;
    const length=(3.7-.8*lift)*(1+.14*Math.cos(k*17));
    const shade=[0x355e48,0x608241,0x719344,0x3f773d,0xa2ac47][k%5];
    const tip=(t:number,side:number):Point=>{
      const b=.49*side*Math.sin(Math.PI*t)**.7,d=length*(t+.19*Math.abs(b))*(1-.52*lift**4);
      return [u+c*d-b*s+.62*t*t,v+length*((.44+lift)*t-1.03*t*t)-.62*Math.abs(b),w+s*d+b*c];
    };
    for(let i=0;i<12;i++){
      const t=i/12,r=(i+1)/12;
      for(const sign of [-1,1]){
        const cut=i%3===0?.028:.012;
        p.quad(tip(t,0),tip(r,0),tip(r-cut,sign),tip(t,sign),shade,(.52+lift*.5)*(sign===1?1.2:.8));
      }
    }
  }
}

function bed(p:Paint,x:number,y:number,z:number,size:number){
  for(let i=0;i<31;i++){
    const c=Math.cos(i*2.4),s=Math.sin(i*2.4),h=size*(.55+.38*Math.sin(i*8));
    const r=size*(.82-.5*i/31),u=x+c*r,v=y+h,w=z+s*r;
    const base:Point=[x,y,z],tip:Point=[u,v,w],m:Point=[x+c*r*.5,y+h*.64,z+s*r*.5];
    for(const side of [-.13,.13]){
      const b:Point=[m[0]+s*side*size,m[1]-.12,m[2]-c*side*size];
      p.quad(base,b,tip,m,i%2?0x40675b:0x638348,side>0?1.4:.72);
    }
    if(i%3!==0)continue;
    for(let k=0;k<5;k++){
      const a=k*2.4,f=.12*size;
      const dx=f*Math.cos(a),dy=f*Math.sin(a),dz=f*Math.sin(a*4);
      // Fold petals in alternating directions so the same sprays read
      // from both baselines without six box faces per petal.
      p.quad([u,v,w],[u+dx-dy*.51,v+dy+dx*.51,w+dz],
        [u+dx*1.45,v+dy*1.45,w+dz*1.48],[u+dx+dy*.51,v+dy-dx*.51,w+dz+.43*f],
        [0xe93171,0xf86da0,0xbe285d][k%3]);
    }
  }
}

function villa(p:Paint,slab:Concrete,skin:Paint,x:number,y:number,z:number,index:number,near:boolean){
  const tint=walls[index%5],shutter=[0x5b8278,0x5478a5,0x923e32,0xe6c59b,0x385373,0x854834][index];
  const h=y+6.4+index%3*.29;
  slab.box(x,(h+y-1.3)/2,z,8.4,h-y+1.3,6.5,tint);
  slab.box(x,y+.21,z,8.52,.42,6.62,cream);
  p.box(x,h-.17,z,8.66,.22,6.74,0xa16750);
  slab.box(x,h-.04,z,8.83,.13,6.94,cream);
  for(const sign of [-1,1]){
    const edge=z+sign*3.62;
    p.quad([x-4.55,h,edge],[x+4.55,h,edge],[x+2.6,h+1.51,z],[x-2.6,h+1.51,z],0xbe553a);
    p.quad([x+sign*4.55,h,z-3.62],[x+sign*4.55,h,z+3.62],
      [x+sign*2.6,h+1.51,z],[x+sign*2.6,h+1.51,z],0xb05b44);
    p.rod([x+sign*4.55,h,edge],[x+sign*2.6,h+1.51,z],.11,tiles[1]);
    p.rod([x-4.55,h,edge],[x+4.55,h,edge],.08,0x744338);
    for(let i=-19;i<=19;i++){
      const dx=i*.23,rise=Math.min(1,(4.55-Math.abs(dx))/1.95);
      p.rod([x+dx,h,edge],[x+dx,h+rise*1.51,edge-sign*rise*3.62],.088,tiles[(i+index+20)%4],.081,5);
    }
    if(near)for(let i=1;i<9;i++){
      const t=i/9,l=4.55-1.95*t,v=h+t*1.51;
      p.rod([x-l,v,edge-sign*t*3.62],[x+l,v,edge-sign*t*3.62],.064,0x9a4733);
    }
  }
  p.rod([x-2.64,h+1.51,z],[x+2.64,h+1.51,z],.13,tiles[3]);
  p.box(x+1.6,h+1.67,z+.43,.67,1.91,.59,cream);
  p.box(x+1.6,h+2.62,z+.43,.83,.14,.76,rust);
  for(let k=0;k<2;k++)p.post(x+1.43+.33*k,z+.43,h+2.66,h+2.97,.115,0x8f4834);
  for(const side of [-1,1]){
    const face=z+side*3.25;
    if(near||index%2===1)washing(p,x+(index%2?1:-1),y+3.6,face+side*.27,side,index,5);
    panel(skin,[x-4.2,y,face+side*.009],[x+4.2,y,face+side*.009],h-y,index%5);
    panel(skin,[x+4.21*side,y,z-3.25],[x+4.21*side,y,z+3.25],h-y,index%5);
    if(index%2){
      slab.box(x,y+3.07,face,8.5,.17,.42,cream);
      p.box(x,y+2.92,face,8.4,.12,.14,0xb2765f);
    }
    for(let i=-1;i<=1;i++)for(let j=0;j<2;j++){
      const u=x+i*2.68,v=y+1.62+j*3.04,door=i===0&&!j;
      p.box(u,v,face,1.39,2.15,.14,cream);
      p.box(u,v-(door?.31:0),face+side*.074,1.16,door?2.62:1.95,.1,door?shutter:0x263e4a);
      if(door){
        for(const dy of [.43,1.33,2.17]){
          p.box(u,y+dy,face+side*.137,.94,.69,.058,iron);
          p.box(u,y+dy,face+side*.17,.82,.57,.034,dy===2.17?0x354750:shutter);
        }
        p.box(u+.41,y+1.13,face+side*.21,.14,.06,.1,0xf2ba53);
        p.box(u,y+.08,face+side*.22,1.59,.14,.61,cream);
        continue;
      }
      p.box(u,v-1.06,face,1.54,.12,.55,cream);
      p.box(u,v,face+side*.13,.061,1.94,.04,cream);
      p.box(u,v+.35,face+side*.139,1.08,.049,.04,cream);
      if((index+i+2*j)%4===1){
        for(let k=0;k<9;k++){
          const a=u+(k-4)*.163,b=face+side*.18;
          p.quad([a-.082,v+1,b],[a+.082,v+1,b],[a+.082,v+.67,b+.78*side],
            [a-.082,v+.67,b+.78*side],k%2?shutter:cream);
          p.box(a,v+.58,b+.78*side,.163,.18,.03,k%2?shutter:cream);
        }
        bed(p,u,v-.94,face+side*.27,.43);
        continue;
      }
      for(const s of [-1,1]){
        const a=u+s*((index+i+j)%3===0?.31:.97);
        p.box(a,v,face+side*.16,.61,1.94,.07,shutter);
        if(near)for(let k=-5;k<=5;k++)p.box(a,v+k*.15,face+side*.2,.49,.034,.03,0x3c3e43);
      }
    }
    for(const s of [-1,1]){
      p.post(x+s*4.08,face+side*.1,y,h,.066,0x9e7562);
      for(let k=0;k<2;k++){
        const a=x+s*4.2,b=y+1.65+k*3.04;
        p.box(a,b,z+side*1.46,.18,2.07,1.37,cream);
        const w=z+side*1.46;
        p.box(a+s*.085,b,w,.11,1.84,1.16,0x334858);
        p.box(a+s*.16,b,w,.04,1.84,.06,cream);
        p.box(a+s*.16,b+.24,w,.04,.06,1.16,cream);
        p.box(a+s*.13,b-1,w,.38,.13,1.52,cream);
        if((index+k)%2)for(const d of [-1,1])p.box(a+s*.13,b,w+d*.92,.12,1.9,.55,shutter);
      }
    }
    if(!near)continue;
    for(let k=0;k<12;k++){
      const t=k/11,u=x+3.77-1.65*t**4;
      p.rod([u,y,face+side*.32],[u,y+4.12*t,face+side*.34],.035,0x634a2b);
      bed(p,u+Math.sin(k*2)*.23,y+t*4.1,face+side*.41,.68+.22*Math.cos(k));
    }
    if(index===3||index===4){
      slab.box(x,y+3.36,face+side*.47,6.82,.2,1.1,cream);
      for(let k=-18;k<=18;k++)p.post(x+k*.18,face+side*.94,y+3.44,y+4.47,.019,iron);
      for(const b of [3.53,4.44])p.box(x,y+b,face+side*.94,6.62,.05,.06,iron);
      for(const u of [-2.85,-1.95,2.73])bed(p,x+u,y+3.46,face+side*.71,.72);
      continue;
    }
    const line=(t:number):Point=>[x-3.4+6.8*t,y+4.37-1.98*t*(1-t),face+side*.51];
    for(let i=0;i<8;i++){
      const a=line(i/8),b=line((i+1)/8);
      p.rod(a,b,.018,iron);
      if((i+index)%4===1)continue;
      const [u,v,w]=a,towel=[0xfff3de,0x7899c4,0xf5c26a,0xe0f2fa][i%4],drop=.73+.29*Math.sin(i*5);
      p.quad(a,[u+.68,b[1],w],[u+.79,b[1]-drop,w+side*.15],[u+.12,v-drop,w+side*.22],towel);
      p.box(u+.07,v,w,.042,.14,.05,0xa8814b);
    }
  }
}

function hatchback(p:Paint,x:number,z:number,color:number){
  p.box(x,.035,z,3.48,.035,1.59,0x594d50);
  p.box(x,.59,z,3.8,.58,1.65,color);
  p.box(x-.21,.95,z,2.54,.19,1.57,color);
  p.box(x-.25,1.41,z,2.1,.09,1.45,color);
  for(const s of [-1,1]){
    const a=x-.25+s*1.06,b=x-.2+s*1.35;
    p.quad([a,1.39,z-.71],[a,1.39,z+.71],[b,.97,z+.8],[b,.97,z-.8],0x496977);
    p.quad([x-1.31,1.39,z+s*.71],[x+.81,1.39,z+s*.71],[x+1.15,.98,z+s*.8],[x-1.55,.98,z+s*.8],0x294552);
    p.box(x+s*1.92,.42,z,.14,.18,1.7,iron);
    p.box(x+s*1.91,.66,z,.07,.21,.55,cream);
    p.box(x-.28,1.2,z+s*.763,.09,.49,.09,color);
    p.box(x,.63,z+s*.83,3.71,.055,.04,iron);
    for(const t of [-1,1]){
      p.box(x+s*1.91,.75,z+t*.61,.08,.15,.36,s>0?0xfff6e7:0xc13222);
      p.rod([a,1.41,z+t*.71],[b,.96,z+t*.8],.052,color);
      const u=x+t*1.21;
      p.rod([u,.32,z+s*.69],[u,.32,z+s*.89],.32,0x282730,.32,14);
      p.rod([u,.32,z+s*.89],[u,.32,z+s*.9],.32,0x272532,.18,14);
      p.rod([u,.32,z+s*.9],[u,.32,z+s*.92],.18,0xbfb6a8,0,12);
    }
  }
}

function waterside(p:Paint,skin:Paint,slab:Concrete){
  // The road falls one storey per block. The skyline stays open over the bay.
  slab.box(0,-.054,-12.31,40,.09,3.34,0x827675);
  hatchback(p,-.64,-12.24,0xeee8da);
  hatchback(p,10.81,-12.3,0xc74934);
  for(let i=0;i<3;i++){
    const z=-14-i*10,y=-.01-2.28*i;
    slab.quad([1.83,y,z],[8.17,y,z],[8.17,y-2.28,z-10],[1.83,y-2.28,z-10],0x887977);
    for(const s of [-1,1]){
      const u=5+s*3.14;
      p.rod([u,y,z],[u,y-2.28,z-10],.12,cream);
      const x=5+s*8.5;
      const level=y-(s===1?3.25:1.1);
      slab.box(x,level-4,z-5,10.68,8,10,cream);
      villa(p,slab,skin,x,level,z-5,i+1+(s===1?2:0),false);
      const end=u+s*.08;
      slab.quad([end,y,z],[end,y-2.28,z-10],[end,-8,z-10],[end,-8,z],0xbba189);
      for(const j of [1,4,8])bed(p,x-s*4.76,level,z-j,.85);
    }
  }
  villa(p,slab,skin,-12,.02,-17.48,0,true);
  slab.box(-13.32,-4,-19,8.9,8,10,cream);
  for(const [x,z,h,l] of [[-15,-10,7.2,.89],[-6.5,-10,8.95,-.88],[15,-10,6.7,1],[-8,-22,7,1.3]])
    palm(p,x,z<-14?-2:0,z,h,l);
  for(let i=0;i<4;i++){
    const z=-11-i*10,y=7-2.24*i,x=1;
    p.post(x,z,y-7.4,y,.115,0x785040,.074);
    p.box(x,y-.37,z,1.5,.1,.11,iron);
    for(const s of [-.64,0,.64]){
      p.post(x+s,z,y-.39,y-.14,.054,cream);
      if(i===3)continue;
      const wire=(t:number):Point=>[x+s,y-.15-t*2.24-2.48*t*(1-t),z-10*t];
      for(let k=0;k<10;k++)p.rod(wire(k/10),wire((k+1)/10),.015,iron, .015,4);
    }
  }
  p.rod([1,6.7,-11],[-3,5.48,-12],.025,iron);
  p.rod([-3,5.48,-12],[-9,6.36,-14],.025,iron);
}

export function palmCove(parent:Object3D,_art:Artwork,cast:CanvasTexture){
  const map=plaster();
  for(const s of [-1,1]){
    const slab=new Concrete(cast),steps=new Concrete(cast),skin=new Paint();
    const row=fanBank(parent,'z',9*s),p=new Paint(),z=10.1*s;
    if(s<0)waterside(p,skin,slab);
    else{
      slab.box(0,-4,18,31,8,8,cream);
      for(let i=-1;i<=1;i++)villa(p,slab,skin,i*10,.02,17.8,i+3,true);
      palm(p,-10,0,12,7,-1.3);
      palm(p,8,0,12,8,.6);
    }
    for(let i=-14;i<14;i++){
      if(i===4||i===5)continue;
      slab.box(i+.5,.12,z,1,.24,.31,cream);
      p.box(i+.5,1.11,z,1,.073,.072,rust);
      p.box(i+.5,.37,z,1,.043,.043,iron);
      for(let j=0;j<5;j++)p.box(i+j/5,.65,z,j===0?.06:.026,.92,.042,j===0?rust:iron);
    }
    for(const x of [-14,-12.6,-7.4,-6,-4.9,13.6])bed(p,x,0,z,.96+.4*Math.cos(x));
    for(const [i,x] of [-10,-9.2,-3.4,-2.62,-1.77,7.31,8.2,11.7].entries())
      addFan(row,'park-crowd',(i+3+s)%10,x,0,z-s*.51,Math.atan2(-x,-z),1.69+.12*Math.cos(x),.95,i%2===0);
    const promenade=onlookers(row,p,false,s);
    promenade(9.35,-.016,[-12.04,-11.15,-8.32,-6.76,-5.88,.12,1.03,2.02,4.21,5.09,6.01,9.33,10.17,12.67],.12,.87,'front');
    promenade(10.81,-.016,[-11.52,-10.67,-9.72,-3.95,-3.03,1.62,2.48,6.74,7.62,8.47,11.08,12.02],.16,.75,'back');
    const graffiti=new Paint();
    for(const [a,b,l] of [[-13,-5,0],[-1,3,.51],[7,13,.28]]){
      slab.box((a+b)/2,.44,z,b-a,.88,.26,0xc39176);
      slab.box((a+b)/2,.9,z,b-a,.085,.31,0xd5b493);
      const f=z-s*.141;
      graffiti.skin([a,0,f],[b,0,f],[b,.87,f],[a,.87,f],l,.505,l+.47,.745);
    }
    graffiti.mount(row,'Palm Cove · spray-painted garden walls',_art.get('coast-walls')!);
    skin.mount(row,'Palm Cove \u00b7 weathered stucco',map);
    slab.mount(row,'Palm Cove concrete terraces');
    p.mount(row,'Palm Cove · terraces');
    const end=fanBank(parent,'x',14.6*s),q=new Paint();
    steps.box(18*s,-.4,0,4,.72,22,cream);
    steps.box(17.6*s,.73,0,.39,1.55,21.6,walls[1]);
    steps.box(17.6*s,1.53,0,.48,.13,21.6,cream);
    for(const a of [-1,1]){
      for(let i=0;i<3;i++)steps.box((15.75+i*.58)*s,.16+i*.32,a*5,.61,.39+i*.64,6,cream);
      palm(q,18.47*s,0,7.6*a,6.6+a,.75*s);
      for(let j=0;j<5;j++)bed(q,16.82*s,0,a*(8.36+j*.58),1.17);
      for(let i=0;i<4;i++){
        const x=15.54*s,z=a*(3.4+i*.95);
        q.post(x,z,.357,.362,.33,0x8e7769,0);
        addFan(end,'block-crowd',(i+4+3*a)%10,x,.36,z,Math.atan2(-x,-z),1.75,.96,i%2===1);
      }
    }
    const stands=onlookers(end,q,true,s);
    for(const sign of [-1,1]){
      stands(16.29,.676,[2.46,3.36,4.19,5.12,6.95,7.75].map(v=>sign*v),.05);
      stands(16.89,.996,[2.91,3.78,5.59,6.41,7.28].map(v=>sign*v),.04,.77,'shade');
    }
    if(s<0){
      // Low highway on the ridge behind the tiled roofs.
      steps.box(-25,-2,0,10,11.4,52,0xb99c76);
      steps.box(-25,3.77,0,10,.16,52,0x726c69);
      for(let i=-12;i<=12;i++){
        q.post(-20.23,i*2,3.8,4.48,.048,iron);
        if(i%3===0)bed(q,-20.86,3.87,i*2,1.66);
      }
      steps.box(-20.23,4.39,0,.13,.24,52,0xa4aaac);
      for(let i=-2;i<=2;i++){
        const z=i*10+1;
        q.box(-23,4.34,z,1.74,.79,3.9,i%2?cream:0x4a6f92);
        q.box(-23,4.95,z,1.56,.55,2.46,iron);
        q.box(-23,5.26,z,1.61,.09,2.47,cream);
      }
    }
    const finish=new Paint();
    for(let i=-3;i<=3;i++){
      const z=i*3;
      panel(finish,[17.39*s,0,z-1.5],[17.39*s,0,z+1.5],1.47,(i+4)%4);
      steps.box(17.36*s,.74,z-1.5,.22,1.52,.2,cream);
      q.box(17.36*s,1.54,z-1.5,.34,.14,.33,0xb77958);
      if(s<0)for(let j=0;j<3;j++)bed(q,-19.68,0,z+j-.8,1.45+.4*Math.sin(i+j));
    }
    if(s<0){
      panel(finish,[-19.97,0,-11],[-19.97,0,11],3.66,5);
      for(const z of [-10,-5,0,5,10])steps.box(-19.93,1.83,z,.33,3.66,.21,0xbba48b);
      for(let i=-9;i<=9;i++){
        const z=i*1.14;
        bed(q,-19.64,3.47,z,.8+.4*Math.sin(i*5));
        if(i%3===0)for(let j=1;j<5;j++)bed(q,-19.53,3.47-j*.33,z+.22*Math.sin(j),.58);
      }
    }else{
      for(const z of [-5,-2,2,5]){
        q.box(18.12,1.69,z,.17,3.43,.17,0x805033);
        for(const d of [-1,1])q.rod([18.12,2.76,z],[18.12,3.36,z+d*.64],.074,rust);
      }
      for(const x of [18.12,19.62])q.box(x,3.39,0,.18,.22,10.7,rust);
      for(let j=-16;j<=16;j++){
        const z=j*.32;
        q.box(18.83,3.56,z,2.38,.14,.13,0xb57a53);
        if(Math.abs(j)>4&&j%2)bed(q,17.96,3.53,z,.8+.32*Math.cos(j*4));
      }
      for(const z of [-5,5])for(let j=0;j<8;j++)bed(q,17.92,.46*j,z,.67);
    }
    const tags=new Paint();
    const f=17.365*s;
    for(const a of [-10.5,-1.5,7.5]){
      const l=a<0?.04:.58;
      tags.skin([f,0,a],[f,0,a+3],[f,1.48,a+3],[f,1.48,a],l,.506,l+.38,.746);
    }
    for(const d of [-1,1])for(let k=0;k<3;k++){
      const face=(15.44+k*.58)*s,low=k*.32,hi=low+.315;
      const a=2*d,b=8*d,t=.514+(2-k)*.073;
      tags.skin([face,low,a],[face,low,b],[face,hi,b],[face,hi,a],.025,t,.96,t+.072);
    }
    tags.mount(end,'Palm Cove · faded wall tags',_art.get('coast-walls')!);
    finish.mount(end,'Palm Cove \u00b7 sea glass and plaster',map);
    steps.mount(end,'Palm Cove concrete bleachers');
    q.mount(end,'Palm Cove · garden bleachers');
  }
}
