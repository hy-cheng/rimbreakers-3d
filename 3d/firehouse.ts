import { CanvasTexture, SRGBColorSpace, RepeatWrapping, type Object3D } from 'three';
import { Paint, type Point } from './platformMesh';
import { fanBank, addFan, addSilhouette, type Artwork } from './arenaFans';
import { Concrete, dryConcrete } from './coastConcrete';
import { harbourWater } from './coastWater';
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

// The radiator slats, inset light bezels, mirrors and bumper stand proud of the cab.
function engine(p:Paint,x:number,z:number,ladder:boolean){
  const box=(u:number,y:number,v:number,w:number,h:number,d:number,t:number)=>p.box(x+u,y,z+v,w,h,d,t);
  box(0,.008,-3.6,3.46,.025,8.2,0x483435);
  box(0,.94,-3.9,2.94,.82,7.66,red);
  box(0,1.69,-1.43,2.93,2.34,2.86,scarlet);
  box(0,2.32,-1.41,3,1.19,2.84,glass);
  box(0,2.97,-1.45,3.14,.15,3,cream);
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

export function buildVenue(root:Object3D,_art:Artwork){
  const finish=dryConcrete(),brick=masonry();
  let seed=871;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const canopy=summerLeaves(rand);
  const surface=finish.image.getContext('2d')!;
  surface.fillStyle='#e8e2d9be';surface.fillRect(0,0,1024,512);
  for(let j=0;j<29000;j++){
    surface.fillStyle=j%4?'#30293832':'#fffcec8c';
    surface.fillRect(rand()*1024,rand()*512,1+rand()*3,1+rand()*3);
  }
  const apron=new Concrete(finish), stripes=new Paint();
  apron.box(0,-1.06,0,48,2.08,38,0xc4a99b);
  apron.mount(root,'Firehouse forecourt');
  harbourWater(root,-2);
  for(const s of [-1,1]){
    for(const end of [false,true]){
      const n=end?15:24;
      const edge=(a:number,b:number,y:number):Point=>end?[s*(12.1+b),y,a]:[a,y,s*(7.58+b)];
      stripes.quad(edge(-n/2-.1,0,.001),edge(n/2+.1,0,.001),edge(n/2+.44,.35,.001),edge(-n/2-.1,.35,.001),ink);
      for(let j=-n/2;j<n/2;j++)
        stripes.quad(edge(j,0,.003),edge(j+.48,0,.003),edge(j+.82,.35,.003),edge(j+.34,.35,.003),0xf2be39);
    }
  }
  stripes.mount(root,'Firehouse hazard stripe');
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
        engine(p,x,i===0?.78:-.3,false);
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
      for(let i=-17;i<=17;i++){
        p.post(i,.15,0,1.11,.04,ink);
        for(const h of [.35,1.05])p.box(i,h,.15,1.03,.061,.06,ink);
      }
      for(const x of [-8,8]){
        engine(p,x,-1.1,true);
      }
    }
    for(const d of [-1,1]){
      hydrant(p,9.42*d,2.59);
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
    const truck=fanBank(root,'x',s*15);
    truck.position.set(s*18.43,0,s*3.97);
    truck.rotation.y=s<0?Math.PI:0;
    const ladder=new Paint();engine(ladder,0,0,true);
    ladder.mount(truck,'Ladder company at the gate');
    for(const d of [-1,1]){
      palm(p,d*7.18,0,.22,7.62+d,.67*d);
      palm(p,d*10.1,0,-2.83,10,-d*.63);
      for(let k=0;k<9;k++)foliage(trees,d*(6.61+rand()*4),1.24*rand(),-.15+rand()*.73,1,.97,rand);
      hydrant(p,5.21*d,3.07);
      for(let k=0;k<4;k++){
        const x=d*(5.97+k*.82);
        const guest=k%3===0?addSilhouette:addFan;
        guest(end,k%2?'block-crowd':'park-crowd',(k+4+2*d)%10,x,0,2.76+rand()*.34,Math.atan2(-x,16),1.61+rand()*.23,.84);
      }
    }
    for(let i=-8;i<=8;i++){
      const x=i*4.9,h=1+2.8*(1+Math.sin(i*.35+s));
      p.post(x,-55,-3,h+3,10,0x738c8a,.7);
      const depth=-38+Math.sin(i*.47)*4;
      p.box(x,-1.35,depth,5.1,1.56,8,0x807d75);
      p.box(x,-.58,depth+4,5.1,.18,.44,0xcab79a);
      for(let j=0;j<3;j++){
        const u=x+j*1.73-1.68,y=rand()*2+.37,v=depth+1.5-rand()*3;
        p.box(u,y*.5-.24,v,1.66,y+1,2,[0xe5c097,0xd99a77,0xc2b598][j]);
        p.box(u,y+.31,v,1.85,.24,2.3,0xba684a);
        for(const d of [-1,1])p.box(u+d*.41,y-.18,v+1.02,.27,.43,.04,0x50464a);
        foliage(trees,u,.2+rand(),depth+2.94,.55+rand()*.75,.84,rand);
      }
    }
    for(let j=-10;j<=10;j++){
      p.post(j,-4.7,0,1.11,.04,ink);
      for(const h of [.44,1.04])p.box(j,h,-4.7,1.03,.067,.069,ink);
    }
    p.mount(end,'Firehouse harbor palms and headland');
    trees.mount(end,'Firehouse hedge',canopy);
  }
}
function palm(p:Paint,x:number,y:number,z:number,h:number,lean:number){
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
