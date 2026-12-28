import { pedestrians } from './streetWalkers';
import { CanvasTexture, SRGBColorSpace, RepeatWrapping, type Object3D } from 'three';
import { scenicMap } from './scenicMap';
import { Paint, type Point } from './platformMesh';
import { fanBank, addFan, addSilhouette, type Artwork } from './arenaFans';
import { Concrete, dryConcrete } from './coastConcrete';
import { foliage, summerLeaves } from './summerLeaves';

const red=0xb92324, scarlet=0xe62c1d, brass=0xfab041, cream=0xf1d3ad;
const ink=0x262336, chrome=0xb3bac3, glass=0x2e3d56, rust=0x92543b;
function masonry(){
  const el=document.createElement('canvas');el.width=el.height=512;
  const c=el.getContext('2d')!;
  let seed=755;
  const r=()=> (seed=seed*16807%2147483647)/2147483647;
  c.fillStyle='#b98876';c.fillRect(0,0,512,512);
  for(let j=0;j<32;j++)for(let i=-1;i<13;i++){
    const x=i*42.667+(j%2)*21,y=j*16;
    c.fillStyle=['#a14130','#b95241','#963429','#aa4934','#bc5542','#9a3929'][Math.floor(r()*6)];
    c.fillRect(x,y,41.5,15);
    c.fillStyle='#53171385';c.fillRect(x,y+13,41.5,2);
    for(let k=0;k<38;k++){
      c.fillStyle=k%3?'#581f213d':'#ffd9aa50';
      c.fillRect(x+r()*39,y+r()*14,r()*4,r()*3);
    }
  }
  const map=new CanvasTexture(el);map.colorSpace=SRGBColorSpace;map.anisotropy=4;
  map.wrapS=map.wrapT=RepeatWrapping;return map;
}

function yard(root:Object3D,rand:()=>number){
  const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=1536;
  const c=canvas.getContext('2d')!;
  c.translate(1024,768);c.scale(40,40);
  const grime=(x:number,z:number,w:number,h:number,tint:string)=>{
    c.save();c.translate(x,z);c.scale(w,h);
    const wash=c.createRadialGradient(0,0,0,0,0,1);
    wash.addColorStop(0,tint);wash.addColorStop(1,'transparent');
    c.fillStyle=wash;c.fillRect(-1,-1,2,2);c.restore();
  };
  for(let i=-8;i<=8;i++){
    c.fillStyle='#48353862';c.fillRect(i*3.15,-19,.032,38);
    c.fillRect(-24,i*3.15,48,.032);c.fillStyle='#fffae490';
    c.fillRect(i*3.15+.033,-19,.027,38);c.fillRect(-24,i*3.15+.033,48,.027);
  }
  c.fillStyle='#30192851';c.beginPath();c.moveTo(-11,-16);c.lineTo(-7,-9.46);
  c.lineTo(11,-9.46);c.lineTo(15,-10.65);c.lineTo(15,-16);c.fill();
  for(const x of [-5.65,0,5.65]){
    grime(x+.27,-12.47,3.55,3.05,'#150f26f5');
    for(const d of [-1,1]){
      c.fillStyle='#ecc174c9';c.fillRect(x+2*d,-12.3,.083,3.36);
      for(let j=0;j<22;j++){
        c.fillStyle='#34283710';c.fillRect(x+1.29*d+rand()*.46-.23,-13,.094,.73+rand()*3.9);
      }
      grime(x+d*1.3,-10.84,.68,1.43,'#2e202780');
    }
    c.fillStyle='#f1d59fc2';c.fillRect(x-1.92,-9.28,3.84,.112);
  }
  for(const d of [-1,1]){
    grime(16.5*d,5.62,2.63,2.88,'#26193776');
    grime(4*d,10.51,4.6,.87,'#2619376e');
    grime(10.61*d,-10.11,4.07,1.03,'#351e2cba');
    grime(d*9.49,-9.6,.87,.61,'#261a28cd');
    for(let j=-11;j<=11;j++){
      c.fillStyle='#301f3552';c.fillRect(j+.1,12.16,.054,.94);
    }
    c.fillRect(-12,13.09,24,.075);
    for(let i=0;i<20;i++){
      c.save();c.translate(16*d,8.6);c.rotate(i*.31);
      c.fillStyle='#28182836';c.fillRect(0,0,2+rand()*3,.056);
      for(let k=0;k<14;k++){
        c.fillRect(k*.241,.05,.073,rand()*.57);c.fillRect(k*.241,-.05,.059,-rand()*.59);
      }
      c.restore();
    }
  }
  for(let j=0;j<185;j++)grime(rand()*46-23,rand()*34-17,rand()*.93+.16,rand()*.51+.12,'#51394042');
  for(let j=0;j<45000;j++){
    c.fillStyle=j%3?'#30172435':'#ffecd153';c.fillRect(rand()*48-24,rand()*38-19,.03+rand()*.084,.042);
  }
  c.clearRect(-12.06,-7.56,24.12,15.12);
  const mat=new CanvasTexture(canvas);mat.colorSpace=SRGBColorSpace;mat.anisotropy=4;
  const pad=new Paint();
  pad.skin([-25.6,.017,19.2],[25.6,.017,19.2],[25.6,.017,-19.2],[-25.6,.017,-19.2],0,0,1,1);
  pad.mount(root,'Company yard expansion joints and skid marks',mat,true);
}

function hose(p:Paint,x:number,z:number,side:number){
  const roll=(t:number):Point=>{
    const r=.24+.54*t,a=t*23.56;
    return [x+side*r*Math.cos(a),.114,z+r*Math.sin(a)];
  };
  let last=roll(0);
  for(let i=1;i<=84;i++){
    const next=roll(i/84);
    p.rod(last,next,.087,0xb1703c,.087,6);
    last=next;
  }
  for(let j=1;j<=26;j++){
    const t=j/26;
    const next:Point=[x+side*t*3.05,.109,z-.78+.46*Math.sin(6.28*t)*t];
    p.rod(last,next,.086,j>23?j===25?ink:brass:0xc3894f,j>23?.13:.086,7);
    last=next;
  }
}

function lockers(p:Paint,x:number,z:number){
  p.box(x,.18,z,3.7,.29,1.05,0x332e37);
  p.box(x,1.51,z-.45,3.69,2.65,.12,0x281f29);
  p.box(x,2.79,z,3.87,.14,1.22,red);
  for(let i=-1;i<=1;i++){
    const u=x+i*1.2;
    for(const d of [-1,1]){
      p.box(u+d*.58,1.53,z,.069,2.55,1,0x594451);
      p.box(u+d*.19,.52,z+.05,.24,.49,.31,ink);
      p.box(u+d*.19,.39,z+.19,.24,.21,.47,ink);
      p.box(u+d*.19,.65,z+.05,.256,.066,.34,brass);
      p.rod([u+d*.21,1.99,z],[u+d*.38,1.11,z+.23],.152,0xb5793b,.124);
    }
    p.box(u,1.53,z,.58,1.13,.41,0x956436);
    for(const h of [1.11,1.24,1.73]){
      p.box(u,h,z+.21,.59,.089,.042,0xd9e471);
      p.box(u,h,z+.235,.59,.038,.021,cream);
    }
    p.box(u,2.22,z,1.15,.078,1,0x705e54);
    p.post(u,z,2.29,2.35,.36,i?brass:red);
    p.post(u,z,2.35,2.57,.29,i?brass:red,.18);
    p.post(u,z,2.57,2.61,.18,i?brass:red,0);
    p.box(u,2.46,z+.24,.155,.19,.058,ink);
  }
}

// The radiator slats, inset light bezels, mirrors and bumper stand proud of the cab.
function engine(p:Paint,x:number,z:number,ladder:boolean,unit=1){
  const box=(u:number,y:number,v:number,w:number,h:number,d:number,t:number)=>p.box(x+u,y,z+v,w,h,d,t);
  box(0,.008,-3.6,3.46,.025,8.2,0x483435);
  box(0,.94,-3.9,2.94,.82,7.66,red);
  box(0,1.69,-1.43,2.93,2.34,2.86,scarlet);
  box(0,2.32,-1.41,3,1.19,2.84,glass);
  box(0,2.97,-1.45,3.14,.15,3,unit===2?red:cream);
  box(0,1.77,.078,2.99,.096,.14,chrome);
  box(0,.34,.43,3.22,.094,.094,0x565361);
  box(0,3.066,-1.86,1.65,.13,.91,unit===2?0x91322e:0xb39984);
  for(let i=0;i<7;i++)box(0,3.139,-2.2+i*.112,1.46,.023,.046,0x514759);
  for(const d of [-1,1]){
    const pane=(u:number,h:number):Point=>[x+d*(.06+u*1.31),1.86+h*.99,z+.024];
    p.quad(pane(.12,.97),pane(.5,.97),pane(.89,.04),pane(.6,.04),0x495b72);
    p.quad(pane(.55,.97),pane(.68,.97),pane(.995,.2),pane(.96,.04),0x62748c);
    box(d*.7,2.87,.018,1.41,.088,.16,ink);
    box(d*.92,2.86,.111,.32,.061,.033,brass);
    box(d*1.12,.497,.439,.86,.213,.031,0x802c2d);
    for(let i=0;i<3;i++){
      const u=x+d*(.78+i*.246);
      p.quad([u,.397,z+.46],[u+.104*d,.397,z+.46],[u+.22*d,.594,z+.46],[u+.11*d,.594,z+.46],0xffcf57);
    }
    for(let j=0;j<unit;j++)box(d*1.11+(j-(unit-1)/2)*.128,1.53,.051,.069,.24,.043,cream);
  }
  box(0,2.32,.044,.074,1.23,.08,chrome);
  box(0,1.24,-1.46,2.99,.14,2.98,cream);
  box(0,1.18,.09,1.33,1.4,.24,chrome);
  box(0,1.16,.222,1.18,1.28,.042,ink);
  for(let i=0;i<14;i++)box(0,.62+i*.083,.248,1.14,.03,.028,chrome);
  box(0,.475,.16,3.19,.35,.54,chrome);
  box(0,.475,.442,.49,.21,.04,ink);
  box(0,3.13,-.38,2.47,.16,.42,ink);
  for(let j=-4;j<=4;j++)box(j*.26,3.23,-.38,.24,.176,.39,j%3?scarlet:0xffedac);
  for(const s of [-1,1]){
    box(s*1.09,1.05,.08,.68,.52,.18,chrome);
    for(const d of [-1,1])box(s*1.09+d*.158,1.1,.19,.24,.17,.064,0xfff4d3);
    box(s*1.1,.906,.19,.49,.084,.05,brass);
    box(s*1.48,2.24,.015,.12,1.46,.1,red);
    box(s*1.61,2.32,-.35,.32,.048,.05,chrome);
    box(s*1.77,2.21,-.35,.14,.49,.25,chrome);
    box(s*1.49,2.3,-1.46,.089,1.34,.17,red);
    box(s*1.42,1.57,-5.36,.16,1.93,4.84,red);
    p.rod([x+.19*s,1.82,z+.054],[x+1.24*s,2.08,z+.054],.033,ink);
    for(let j=0;j<3;j++){
      const v=-3.79-j*1.57;
      box(s*1.52,1.93,v,.08,1.14,1.39,chrome);
      for(let i=0;i<9;i++)box(s*1.57,1.44+i*.119,v,.042,.021,1.39,0x727785);
      box(s*1.58,1.61,v,.038,.074,.37,ink);
    }
    for(const v of [-1.37,-5.48,-6.8]){
      const wheel=(a:number,b:number,r:number,t:number)=>p.rod([x+s*a,.59,z+v],[x+s*b,.59,z+v],r,t,r,16);
      wheel(1.19,1.61,.589,ink);wheel(1.61,1.65,.38,chrome);wheel(1.65,1.68,.2,0x4f5362);
      for(const [a,r,t] of [[1.61,.589,ink],[1.65,.38,chrome],[1.68,.21,0x4f5362],[1.69,.12,chrome]])
        p.rod([x+s*a,.59,z+v],[x+s*(a+.005),.59,z+v],r,t,0,16);
      for(let k=0;k<6;k++){
        const y=.59+.297*Math.cos(k*Math.PI/3),w=z+v+.297*Math.sin(k*Math.PI/3);
        p.rod([x+s*1.65,y,w],[x+s*1.68,y,w],.043,ink,0);
      }
    }
    for(let j=0;j<4;j++){
      const v=z-3.43-j*.28;
      p.rod([x+s*1.6,1.84,v],[x+s*1.65,1.84,v],.111,ink,.096,10);
      p.rod([x+s*1.65,1.84,v],[x+s*1.66,1.84,v],.091,j%2?brass:cream,0,10);
    }
    box(s*1.51,1.26,-5.29,.104,.093,4.76,cream);
    box(s*1.51,1.68,-1.55,.08,.08,2.82,cream);
    box(s*1.534,1.58,-1.11,.05,.075,.37,chrome);
    box(s*1.53,1.33,-1.38,.051,.63,.041,red);
    for(let k=0;k<3;k++)box(s*1.51,.56+.14*k,-2.58,.23,.06,.71,chrome);
    if(ladder){
      const point=(v:number,h:number):Point=>[x+s*.59,3.25+h+.069*(v+8),z+v];
      for(const h of [0,.55])p.rod(point(-8,h),point(1.8,h),.068,chrome);
      for(let i=0;i<28;i++)p.rod(point(-8+i*.35,i%2*.55),point(-7.65+i*.35,(1-i%2)*.55),.039,chrome);
    }
  }
  if(ladder){
    box(0,2.82,-5.9,1.82,1.14,2.17,red);
    for(let i=0;i<26;i++)box(0,3.27+i*.025,-8+i*.37,1.22,.063,.067,chrome);
  }
}

function arch(p:Paint,x:number,y:number,z:number,w:number,h:number){
  const at=(i:number,t:number):Point=>{
    const a=Math.PI*i/16;
    return [x+Math.cos(a)*(w+t),y+Math.sin(a)*(h+t),z];
  };
  for(let j=0;j<16;j++){
    const t=j===7||j===8?.39:.31;
    p.quad(at(j,0),at(j+1,0),at(j+1,t),at(j,t),j%3?cream:0xd7b399);
    const a=at(j,0),b=at(j+1,0);
    p.quad(a,b,[b[0],b[1],z-.57],[a[0],a[1],z-.57],0x684839);
    p.quad(at(j,t),at(j+1,t),[b[0],y+h+.49,z-.12],[a[0],y+h+.49,z-.12],0x9e4336);
  }
}

function hydrant(p:Paint,x:number,z:number){
  p.post(x,z,0,1.14,.19,scarlet);
  p.post(x,z,1.14,1.28,.22,red,.07);
  for(const h of [.1,.57,1.08])p.post(x,z,h,h+.075,.25,red);
  p.rod([x-.37,.81,z],[x+.37,.81,z],.107,red);
  for(const s of [-1,1])p.rod([x+s*.31,.81,z],[x+s*.39,.81,z],.145,scarlet);
  p.rod([x,.78,z],[x,.78,z+.26],.121,brass);
}

export function buildVenue(root:Object3D,art:Artwork){
  const finish=dryConcrete(),brick=masonry(),shopfronts=townMap(art);
  let seed=871;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const canopy=summerLeaves(rand);
  const surface=finish.image.getContext('2d')!;
  surface.fillStyle='#e8e2d9be';surface.fillRect(0,0,1024,512);
  for(let j=0;j<29000;j++){
    surface.fillStyle=j%4?'#30293832':'#fffcec8c';
    surface.fillRect(rand()*1024,rand()*512,1+rand()*3,1+rand()*3);
  }
  const apron=new Concrete(finish);
  apron.box(0,-1.06,0,48,2.08,38,0xc4a99b);
  apron.mount(root,'Firehouse forecourt');

  const block=new Paint();
  block.box(0,-.39,0,106,.32,106,0x575461);
  block.mount(root,'Street pavement beyond the apron');
  yard(root,rand);
  const equipment=new Paint();
  for(const d of [-1,1]){
    hose(equipment,d*14.18,-10.68,-d);
    for(let j=0;j<3;j++){
      const x=d*(10.07+j*1.29);
      equipment.box(x,.37,-9.71,1.18,.69,.8,j===1?0x61312d:0xa02729);
      equipment.box(x,.76,-9.71,1.23,.12,.84,0x363240);
      for(const t of [-1,1]){
        equipment.box(x+t*.39,.421,-9.71,.06,.82,.85,0x92817b);
        equipment.box(x+t*.39,.64,-9.26,.14,.18,.067,chrome);
      }
      equipment.box(x,.46,-9.29,.33,.107,.067,ink);
    }
  }
  equipment.mount(root,'Station-side reserve hose and rescue cases');
  for(const s of [-1,1]){
    const group=fanBank(root,'z',s*9.4);
    group.position.z=s*12.25;
    if(s>0)group.rotation.y=Math.PI;
    const p=new Paint(),c=new Concrete(finish),walls=new Paint(),trees=new Paint();
    const face=(x:number,y:number,w:number,h:number,z=0)=>{
      walls.skin([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],0,0,w/4,h/4);
    };
    const window=(x:number,y:number,w:number)=>{
      p.box(x,y,.11,w+.18,1.98,.21,ink);
      p.box(x,y,.23,w,1.85,.05,glass);
      for(let k=-1;k<=1;k++)p.box(x+k*w*.333,y,.28,.061,1.99,.07,ink);
      for(const h of [-.42,.47])p.box(x,y+h,.28,w,.061,.07,ink);
      p.box(x,y-.99,.23,w+.37,.16,.54,cream);
      arch(p,x,y+.97,.34,w*.52,.21);
    };
    if(s<0){
      for(const d of [-1,1]){
        const x=d*14.96;
        c.box(x,2.57,-2.4,5.12,5.14,4.12,0x824f48);
        face(x,0,5.23,5.23,-.32);
        p.box(x,5.27,-.42,5.51,.21,.98,cream);
        for(const t of [-1,1])window(x+t*1.1,3.91,1.44);
        for(let j=0;j<12;j++)foliage(trees,d*(16.98+rand()*2.91),rand()*1.33,-.17+rand(),1.18,.91,rand);
      }
      lockers(p,-10.79,.06);
      c.box(0,4.12,-9.42,18.1,8.31,.47,0x352f34);
      c.box(0,4.85,-4.58,17.8,.39,9.3,0x54413c);
      face(0,4.68,18.12,4.19);
      for(const i of [-1,0,1]){
        const x=i*5.65;
        p.box(x,2.31,-8.74,5.17,4.71,.42,0x261f29);
        for(const d of [-1,1]){
          const a=x+2.55*d;
          c.box(a,2.34,-4.54,.54,4.68,9.14,0x604442);
          face(a,0,.55,4.89,.06);
          p.box(x+2.27*d,1.89,.12,.23,3.78,.36,cream);
          p.post(x+2.11*d,.82,0,1.22,.124,0xffbc21);
          p.post(x+2.11*d,.82,.8,.91,.128,cream);
          for(let k=0;k<4;k++)p.box(a-.35*d,3.52,-1.22-k*2,.12,.12,1.27,0xffe9a7);
        }
        arch(p,x,3.71,.24,2.19,.7);
        p.post(x,.07,3.96,4.39,.04,ink);
        p.post(x,.07,3.93,4.09,.29,brass,.08);
        p.post(x,.07,3.89,3.94,.22,0xffefae);
        engine(p,x,i===0?.78:i<0?-.59:-.1,i===1,i+2);
        for(const d of [-1,1]){
          window(x+d*1.31,6.41,1.81);
          for(let k=0;k<4;k++)foliage(trees,x+d*1.31+k*.31-.47,5.56,.55,.32,.92,rand);
        }
      }
      for(const h of [4.91,8.48,8.89])p.box(0,h,0,18.57,.17,.68,cream);
      for(let k=-22;k<=22;k++)p.box(k*.4,8.29,.21,.17,.24,.31,cream);
      for(const d of [-1,1]){
        face(d*8.74,0,.76,8.99,.16);
        c.box(d*8.87,4.4,-4.46,.39,8.89,9,0xb76955);
        p.box(d*8.76,9,.12,1.19,.28,.94,cream);
        p.post(d*8.76,0,9.1,9.64,.32,brass,.04);
      }
      face(0,8.23,4.6,1.73,.36);
      arch(p,0,9.3,.49,2.21,.81);
      for(const t of [0,1])p.rod([0,9.02,.61],[0,9.02,.63+t*.09],.71-t*.13,t?red:cream,.71-t*.13,24);
      for(let i=0;i<4;i++)p.rod([0,9.02,.75],[.58*Math.cos(i*1.57),9.02+.58*Math.sin(i*1.57),.75],.085,brass,.22,6);
      // Hose tower with open bell chamber.
      face(11,0,3.14,8.18);
      c.box(11,4,-1.64,3.15,8,3.16,0xb76b4e);
      for(const d of [-1,1]){
        p.box(11+1.32*d,9.71,0,.45,3.46,.54,0xb95742);
        p.box(11+1.32*d,9.71,-2.4,.45,3.46,.54,0xb95742);
      }
      for(const y of [8.18,11.33])p.box(11,y,-1.26,3.61,.27,3.41,cream);
      p.post(11,-1.26,11.44,12.79,2.55,0xb55235,.12);
      p.post(11,-.51,9.41,11.21,.07,ink);
      p.post(11,-.51,9.29,10.38,.68,brass,.36);
      p.post(11,-.51,9.21,9.36,.82,brass);
      for(let k=0;k<3;k++)window(11,1.43+k*2.42,1.43);
    }else{
      townStreet(group,p,trees,rand,shopfronts);
      for(const d of [-1,1]){
        for(let i=0;i<6;i++){
          const guest=i%3===1?addSilhouette:addFan;
          guest(group,i%2?'park-crowd':'block-crowd',(i+3+d)%10,d*(1.2+i*.95),0,
            1.6+rand()*.62,0,1.69+rand()*.19,.85);
        }
      }
    }
    for(const d of [-1,1]){
      if(s<0 && d===1)hydrant(p,9.42,2.59);
      for(let j=0;j<5;j++){
        const x=d*(8.07+j*.83);
        addFan(group,j%2?'block-crowd':'park-crowd',(j+(d+1)*2)%10,x,0,1.44+rand()*.41,Math.atan2(-x,10),1.67+rand()*.22,.95);
      }
    }
    c.mount(group,'Firehouse apparatus bays');
    walls.mount(group,'Firehouse running bond',brick);
    p.mount(group,'Engine company and bell tower');
    trees.mount(group,'Firehouse flower boxes',canopy);
  }


  for(const s of [-1,1]){
    const end=fanBank(root,'x',s*15);
    end.position.x=s*18.96;
    end.rotation.y=-s*Math.PI/2;
    const p=new Paint(),trees=new Paint();
    for(const d of [-1,1]){
      for(let k=0;k<9;k++)foliage(trees,d*(6.61+rand()*4),1.24*rand(),-.15+rand()*.73,1,.97,rand);

      for(let k=0;k<4;k++){
        const x=d*(5.97+k*.82);
        const guest=k%3===0?addSilhouette:addFan;
        guest(end,k%2?'block-crowd':'park-crowd',(k+4+2*d)%10,x,0,2.76+rand()*.34,Math.atan2(-x,16),1.61+rand()*.23,.84);
      }
    }
    townStreet(end,p,trees,rand,shopfronts);
    p.mount(end,'Station gates and neighborhood street');
    trees.mount(end,'Plane trees and hedge',canopy);
  }
}

function townStreet(bank:Object3D,p:Paint,trees:Paint,rand:()=>number,map:CanvasTexture){
  const face=new TownFaces(p);
  face.tile(0,1536,2048,330,true).box(0,-.18,-7.74,62,.22,5.64,0x474656);
  face.tile(0,1866,2048,180,true).box(0,-.108,-12.26,62,.18,3.52,0xada093);
  pedestrians(p,-4.47,-.016,-11.32,3,1,5);
  pedestrians(p,3.37,-.016,-11.07,2,-1,2);
  pedestrians(p,-2.9,.026,-4.1,2,1,7);
  for(let i=-10;i<=10;i++){
    p.box(i*2.8,-.053,-7.8,1.46,.008,.084,0xffda81);
    p.box(i*2.8,-.022,-5,2.76,.06,.29,0xd0bdb2);
  }
  for(let j=0;j<9;j++)p.box(4.1,-.052,-5.4-j*.59,2.31,.013,.31,0xe3d8c1);
  for(let i=-4;i<=4;i++){
    const x=i*6.4,h=9+Math.floor(rand()*4)*3;
    const paint=[0xab6148,0xd7a778,0xb47a62,0xd5b498,0xa1594b][(i+5)%5];
    const u=((i+4)%4)*512;
    face.tile(u,0,512,912).box(x,h*.5,-16.6,6.39,h,7,paint);
    for(const y of [3.29,h-.45,h])p.box(x,y,-13.05,6.47,.19,.52,cream);
    for(let row=0;row<(h-3)/3;row++)for(const sign of [-1,0,1]){
      const u=x+sign*1.92,y=4.89+row*3;
      p.box(u,y,-13.04,1.36,2.1,.19,cream);
      face.tile(((i+row+sign+8)%4)*512+68,90,105,151).box(u,y,-12.93,1.17,1.91,.08,rand()>.6?0x626676:glass);
      p.box(u,y+.23,-12.86,1.18,.064,.051,cream);
      p.box(u,y-.98,-12.81,1.55,.11,.34,cream);
      if(rand()<.52)p.box(u,y+.72,-12.84,1.19,.44,.05,0xb5aaa0);
    }
    const awning=[0x305651,0x8c3031,0x3f4d73,0x9b5c27][(i+4)%4];
    for(let j=-2;j<=2;j++){
      const u=x+j*1.13;
      p.box(u,1.38,-12.97,1.12,2.76,.29,ink);
      face.tile(((i+4)%4)*512+40+(j+2)*86,919,86,200).box(u,1.54,-12.79,.98,1.97,.05,0x475163);
      p.box(u,1.88,-12.73,1,.048,.04,chrome);
      p.box(u,.49,-12.77,1.04,.49,.09,awning);
      for(let k=0;k<3;k++)p.box(u-.32+k*.31,.91,-12.72,.25,.23+.26*rand(),.07,rand()<.5?rust:0xcba67f);
    }
    for(let j=-7;j<=7;j++){
      const a=x+j*.384,col=j%2||i%2===0?awning:cream;
      face.panels.skin([a-.192,2.41,-11.53],[a+.192,2.41,-11.53],[a+.192,3,-12.92],[a-.192,3,-12.92],
        (u+(j+7)*34)/2048,1180/2048,(u+(j+8)*34)/2048,1534/2048);
      face.tile(u+(j+7)*34,1120,34,58).box(a,2.31,-11.53,.384,.21,.05,col);
    }
  }
  for(const sign of [-1,1]){
    for(const j of [0,1]){
      const x=sign*(j?9.18:5.6),z=j?-10.9:-2.47;
      p.post(x,z,-.04,4.7,.186,0x674438,.106);
      for(let k=0;k<3;k++)p.rod([x,2.19,z],[x+k-1,4.4,z+.44],.098,0x654337,.046);
      for(let k=0;k<24;k++)foliage(trees,x+rand()*3.1-1.55,3.7+rand()*2.8,z+rand()*3-1.5,1.65,.92,rand);
      p.box(x,.14,z,2,.32,1.41,0x827575);
      for(let k=0;k<7;k++)foliage(trees,x+rand()*1.52-.76,.46,z+rand()-.5,.56,.91,rand);
    }
    for(let j=0;j<5;j++){
      const x=sign*(3.48+j*1.11);
      p.post(x,-.24,0,.99,.054,ink);
      p.box(x,.53,-.24,1.1,.047,.056,ink);
      p.box(x,.93,-.24,1.1,.055,.059,ink);
    }
    p.post(sign*3.07,-.24,0,1.15,.11,red);
    p.post(sign*3.07,-.24,.8,1.01,.114,cream);
  }
  face.panels.mount(bank,'Painted neighborhood shops and paving',map);
}

// Route the visible face of each existing box to the atlas. The other
// five faces retain their original shaded colors and dimensions.
class TownFaces extends Paint {
  readonly panels=new Paint();
  private rect=[0,0,1,1];
  private top=false;
  private solid:Paint;
  constructor(solid:Paint){super();this.solid=solid;}
  tile(x:number,y:number,w:number,h:number,top=false){
    this.rect=[x+1,y+1,x+w-1,y+h-1].map(k=>k/2048);
    this.top=top;
    return this;
  }
  override quad(a:Point,b:Point,c:Point,d:Point,color:number,light=1){
    const [l,t,r,u]=this.rect;
    if(this.top && a[1]===b[1] && a[0]===b[0])this.panels.skin(b,c,d,a,l,t,r,u);
    else if(!this.top && a[1]<c[1] && a[2]===b[2] && a[0]<b[0])this.panels.skin(a,b,c,d,l,t,r,u);
    else this.solid.quad(a,b,c,d,color,light);
  }
}

function townMap(art:Artwork){
  const source=art.get('brick-row')!.image as HTMLImageElement;
  let seed=341;
  const roll=()=> (seed=seed*16807%2147483647)/2147483647;
  return scenicMap(2048,2048,c=>{
    for(let j=0;j<4;j++){
      const x=j*512;
      c.fillStyle=['#a36b53','#ddc7a1','#cf9478','#b66c4a'][j];
      c.fillRect(x,0,512,918);
      for(let k=0;k<76;k++)for(let i=-1;i<19;i++){
        c.fillStyle=roll()>.5?'#51232724':'#ffeba82e';
        c.fillRect(x+28*i+k%2*14,k*12,27,11);
      }
      for(let i=0;i<64;i++){
        c.fillStyle='#49213614';c.fillRect(x+roll()*510,roll()*700,2+roll()*6,roll()*200);
      }
      // Sample the existing neighborhood artwork for window reflections and shop interiors.
      const w=source.width/4,h=source.height;
      c.drawImage(source,j*w+w*.14,h*.144,w*.2,h*.143,x+65,87,111,157);
      c.drawImage(source,j*w+w*.059,h*.794,w*.88,h*.202,x,916,512,205);
      const fabric=['#205e51','#ad4636','#304c70','#98602f'][j];
      c.fillStyle=fabric;c.fillRect(x,1120,512,416);
      for(let k=0;k<15;k++){
        c.fillStyle=j%2&&k%2?'#ffe4b8':'#ffffff0c';
        c.fillRect(x+k*34,1180,34,356);
        c.fillStyle='#16112244';c.fillRect(x+k*34,1180,3,356);
      }
      const shade=c.createLinearGradient(0,1180,0,1536);
      shade.addColorStop(0,'#1e122987');shade.addColorStop(1,'#fff0c924');
      c.fillStyle=shade;c.fillRect(x,1180,512,356);
      c.fillStyle='#ffedc9';c.font='bold 42px Georgia';c.textAlign='center';
      c.fillText(['LAUREL MARKET','PANETTERIA','WEST BOOKS','CAFE LUNA'][j],x+255,1163,456);
    }
    c.fillStyle='#494854';c.fillRect(0,1536,2048,330);
    c.fillStyle='#b6a696';c.fillRect(0,1866,2048,182);
    for(let j=0;j<2048;j+=44){
      c.fillStyle='#50424788';c.fillRect(j,1866,1.7,182);
      c.fillStyle='#fffad758';c.fillRect(j+2,1866,2,182);
    }
    for(const y of [1536,1820,1866]){
      const shade=c.createLinearGradient(0,y,0,y+46);
      shade.addColorStop(0,'#24192c85');shade.addColorStop(1,'#26173100');
      c.fillStyle=shade;c.fillRect(0,y,2048,46);
    }
    for(let k=0;k<94000;k++){
      c.fillStyle=k%2?'#26122b26':'#fff9cd26';
      c.fillRect(roll()*2048,roll()*2048,1+roll()*4,1+roll()*2);
    }
  });
}
