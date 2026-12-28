import { CanvasTexture, SRGBColorSpace, type Mesh, type MeshBasicMaterial, type Object3D } from 'three';
import { fanBank, addFan, type Artwork } from './arenaFans';
import { Paint } from './platformMesh';

const iron=0x202431,chrome=0xbac3cc,ruby=0xb42733,skin=0xd5ac94,mat=0x49424a;
const plates=[0xe63b35,0x3974ad,0xf7bb34,0x202433];
function lettering(){
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=256;
  const c=canvas.getContext('2d')!;
  const fill=c.createLinearGradient(0,0,0,256);
  fill.addColorStop(0,'#a98274');fill.addColorStop(.32,'#e1bcab');fill.addColorStop(1,'#c6a494');
  c.fillStyle=fill;c.fillRect(0,0,2048,256);
  c.fillStyle='#332633';c.font='900 128px Arial';c.textAlign='center';
  c.fillText('WESTHAVEN COMMUNITY CENTER',1024,174,1930);
  c.fillStyle='#fff3bb33';
  for(let i=0;i<3;i++){
    const x=80+i*126;
    c.beginPath();c.moveTo(x,0);c.lineTo(x+94,0);c.lineTo(x+354,256);c.lineTo(x+260,256);c.fill();
  }
  const m=new CanvasTexture(canvas);m.colorSpace=SRGBColorSpace;m.anisotropy=4;
  return m;
}

function disk(p:Paint,x:number,y:number,z:number,r:number,c:number){
  p.rod([x-.058,y,z],[x+.058,y,z],r,c,r,12);
  for(const sign of [-1,1]){
    p.rod([x+sign*.059,y,z],[x+sign*.071,y,z],r*.73,c,r*.79,10);
    p.rod([x+sign*.071,y,z],[x+sign*.08,y,z],r*.28,chrome,r*.28,8);
  }
}

function bench(p:Paint,x:number,z:number){
  for(const s of [-1,1]){
    p.box(x+s*.59,.08,z,.082,.129,.78,chrome);
    p.box(x+s*.59,.26,z,.087,.36,.095,chrome);
  }
  p.box(x,.45,z,1.62,.134,.52,iron);
  p.box(x,.53,z,1.59,.045,.49,ruby);
}

function squat(p:Paint,x:number,z:number,index:number){
  p.box(x,.016,z,3.62,.04,2.44,0x262734);
  p.box(x,.042,z,2.09,.026,2.33,0x9b6744);
  for(const s of [-1,1]){
    const a=x+s*1.09;
    p.box(a,.095,z,.16,.19,2.02,iron);
    for(const f of [-1,1]){
      const b=z+f*.75;
      p.box(a,1.33,b,.093,2.64,.109,iron);
      p.box(a-.05,1.38,b,.019,2.49,.094,ruby);
      for(let j=0;j<12;j++)p.box(a,.45+j*.163,b+.06,.036,.036,.01,chrome);
      p.box(a,2.55,b,.137,.19,.145,ruby);
    }
    p.box(a,2.58,z,.14,.107,1.62,ruby);
    p.box(a,1.14,z,.11,.11,1.62,iron);
    for(let j=0;j<3;j++){
      const y=.46+j*.55;
      disk(p,a+s*.13,y,z-.75,.239,plates[(index+j+1)%4]);
      disk(p,a+s*.27,y,z-.75,.222,plates[(index+j+1)%4]);
    }
  }
  p.box(x,2.59,z-.75,2.23,.14,.139,ruby);
  p.rod([x-1.1,2.58,z+.75],[x+1.1,2.58,z+.75],.038,iron);
  const y=index%2?1.27:1.57;
  p.rod([x-1.74,y,z+.83],[x+1.74,y,z+.83],.036,chrome);
  for(const s of [-1,1])for(let j=0;j<3;j++)
    disk(p,x+s*(1.28+j*.14),y,z+.83,.293,j===2?iron:plates[index%4]);
}

function dumbbells(p:Paint,x:number,z:number){
  for(const s of [-1,1])p.rod([x+s*1.37,0,z+.46],[x+s*1.37,1.23,z-.38],.07,chrome);
  for(let j=0;j<3;j++){
    const y=.28+j*.39,b=z+.27-j*.24;
    p.box(x,y,b,3,.079,.35,chrome);
    for(let k=0;k<6;k++){
      const a=x+(k-2.5)*.47;
      p.rod([a-.17,y+.14,b],[a+.17,y+.14,b],.034,chrome);
      for(const sign of [-1,1])p.rod([a+.09*sign,y+.14,b],[a+.19*sign,y+.14,b],.128,iron,.128,8);
    }
  }
}

function pulley(p:Paint,x:number,z:number){
  for(const s of [-1,1]){
    p.box(x+s*.64,1.33,z,.15,2.66,.19,chrome);
    p.box(x+s*.64,.08,z+.42,.18,.16,1.33,iron);
    p.post(x+s*.3,z,0,2.63,.028,chrome);
  }
  p.box(x,2.61,z,1.53,.21,.34,chrome);
  for(let i=0;i<12;i++)p.box(x,.15+i*.072,z,.77,.059,.39,iron);
  p.box(x,.47,z+.21,.085,.039,.084,0xf8cb44);
  p.rod([x,2.58,z],[x,2.56,z+.97],.072,iron);
  p.rod([x,2.54,z+.97],[x,1.9,z+.97],.014,iron);
  p.rod([x-.55,1.9,z+.97],[x+.55,1.9,z+.97],.042,chrome);
  p.box(x,.62,z+.92,.57,.145,.66,iron);
  p.post(x,z+.92,0,.62,.086,chrome);
}

export function buildVenue(root:Object3D,_art:Artwork){
  const sign=lettering(), floor=new Paint();
  floor.box(0,-.14,0,33,.22,27,0xbc8158);
  for(let i=-75;i<=75;i++)floor.box(0,-.027,i*.18,33,.003,.009,0x84504a);
  floor.mount(root,'Westhaven hardwood runoff');
  for(const end of [false,true])for(const s of [-1,1]){
    const d=end?16:9.55, w=end?9.55:16;
    const bank=fanBank(root,end?'x':'z',s*d);
    bank.rotation.y=end?-s*Math.PI/2:s>0?Math.PI:0;
    const p=new Paint(),label=new Paint(),glass=new Paint();
    const z=-d;
    if(!end && s>0){
      // The near sideline is a solid gym wall with full-height impact pads.
      p.box(0,4.56,z-.13,w*2,9.2,.26,skin);
      p.box(0,1.17,z+.035,w*2,2.34,.069,iron);
      const panel=w/18;
      for(let j=0;j<36;j++){
        const x=-w+(j+.5)*panel;
        const vinyl=[0x74313c,0x783440,0x75323e,0x773440][j%4];
        p.box(x,1.2,z+.12,panel-.016,2.21,.15,vinyl);
        p.box(x,1.2,z+.199,panel-.057,2.155,.021,vinyl);
        p.box(x,2.266,z+.212,panel-.072,.017,.009,0xab6364);
        p.box(x-panel*.5+.037,1.2,z+.211,.013,2.12,.009,0x944e56);
        p.box(x,.131,z+.211,panel-.063,.028,.01,0x572633);
      }
      p.box(0,2.46,z+.016,w*2,.079,.033,ruby);
    }else if(!end){
      p.box(0,-.12,z-3.7,w*2,.2,7.4,mat);
      p.box(0,2.5,z-7.42,w*2,5,.18,0x353541);
      p.box(0,4.17,z-3.7,w*2,.25,7.4,iron);
      for(let i=-8;i<=8;i++){
        const x=i*1.9;
        p.box(x,-.017,z-3.7,.023,.005,7.4,iron);
        p.box(x,1.73,z-7.23,.065,3.48,.08,chrome);
        if(i%2===0){
          for(const b of [z-2,z-6]){
            p.box(x,4,b,1.88,.08,.56,chrome);
            p.box(x,3.948,b,1.75,.064,.46,0xffefc8);
          }
          if(i!==0)p.box(x,2,z-4,.18,4,.23,0x8c8581);
        }
      }
      for(let i=-3;i<=3;i++){
        const x=i*4.3;
        if(i%2===0)squat(p,x,z-2.52,i+4);
        else if(i===-1||i===3)dumbbells(p,x,z-1.77);
        else {
          pulley(p,x+.53,z-2.35);
          bench(p,x-.71,z-.99);
        }
        if(i%2) squat(p,x+.21,z-5.36,Math.abs(i));
        else dumbbells(p,x,z-5.52);
        for(let j=0;j<2;j++){
          const a=x+(j?1.78:-1.48),b=z-(j?1.02:3.9);
          addFan(bank,j?'block-crowd':'park-crowd',(3*i+j+13)%10,a,0,b,.47*i,1.75+.11*Math.sin(x),.74,i%2===0);
          p.post(a,b,-.019,-.015,.38,iron,0);
        }
      }
      for(const x of [-16,16])p.box(x,2,z-3.65,.24,4,7.4,0x776261);
      for(let i=-8;i<8;i++){
        const x=i*2;
        p.box(x,1.56,z,.049,3.12,.078,steelColor);
        p.box(x+.024,1.56,z+.047,.018,3.12,.012,chrome);
        glass.quad([x,.07,z],[x+2,.07,z],[x+2,3.12,z],[x,3.12,z],0x618eb1);
        if(i%3===0)glass.quad([x,.08,z+.016],[x+.27,.08,z+.016],[x+1.9,3.12,z+.016],[x+1.58,3.12,z+.016],0xffe0bc);
      }
      glass.mount(bank,'Westhaven training room glazing',undefined,true);
      ((bank.children.at(-1)! as Mesh).material as MeshBasicMaterial).opacity=.17;
      for(const y of [.045,3.12])p.box(0,y,z,w*2,.126,.13,iron);
      p.box(0,6.2,z-.12,w*2,6.16,.23,skin);
    }else{
      p.box(0,4.56,z-.13,w*2,9.2,.26,skin);
      p.box(0,2.74,z+.04,w*2,.162,.083,ruby);
      p.box(0,.091,z+.04,w*2,.182,.084,iron);
      for(let i=-4;i<=4;i++){
        const x=i*2;
        p.box(x,5.7,z+.05,1.94,1.53,.092,0xffcb83);
        for(const dx of [-.86,0,.86])p.box(x+dx,5.7,z+.12,.044,1.54,.05,0x875340);
        p.box(x,5.7,z+.14,1.94,.058,.044,0x875340);
      }
      for(let i=-5;i<=5;i++){
        p.box(i*.93,1,z+.118,.904,1.82,.201,0x71616a);
        p.box(i*.93,1.88,z+.226,.85,.038,.026,0x948489);
      }
      for(const side of [-1,1]){
        const x=side*7.17;
        p.box(x,1.42,z+.06,2.18,2.78,.13,iron);
        for(const a of [x-.51,x+.51]){
          p.box(a,1.38,z+.15,.977,2.62,.065,0x825c52);
          p.box(a,1.85,z+.2,.65,.89,.046,0x574859);
          p.box(a,1.1,z+.244,.87,.074,.06,chrome);
        }
        p.box(x,2.97,z+.12,.69,.25,.14,0x299c74);
        for(let i=0;i<4;i++)addFan(bank,i%2?'park-crowd':'block-crowd',(i+6+side)%10,
          side*(5.37+.89*i),0,z+.72+.09*i,0,1.72+.08*i,.89);
      }
    }
    const y=end?2.95:3.18,l=end?7.21:9.6,h=end?1.21:.94;
    if(end||s<0){
      label.skin([-l,y,z+.085],[l,y,z+.085],[l,y+h,z+.085],[-l,y+h,z+.085],0,0,1,1);
      label.mount(bank,'WESTHAVEN COMMUNITY CENTER',sign);
    }else{
      p.box(0,3.29,z+.06,w*2,.136,.12,ruby);
      for(let i=-4;i<=4;i++){
        const x=i*3.47;
        p.box(x,4.05,z+.07,2.92,1.06,.1,iron);
        for(const offset of [-.92,0,.92])p.box(x+offset,4.05,z+.13,.866,.96,.053,0xfad297);
        p.box(x,4.19,z+.16,2.91,.053,.045,iron);
      }
    }
    p.rod([-w,5.03,z+.36],[w,5.03,z+.36],.198,steelColor);
    for(let i=-w;i<w;i+=1.4){
      p.rod([i,5.03,z+.36],[i+.049,5.03,z+.36],.214,chrome);
      p.box(i,7.24,z+1.5,.13,.18,3.2,0x775748);
      if(Math.round(i)%3===0)p.box(i,7,z+1.5,.93,.099,.64,0xffeddc);
    }
    p.mount(bank,'Westhaven strength floor and suspended services');
  }
}

const steelColor=0x716975;
