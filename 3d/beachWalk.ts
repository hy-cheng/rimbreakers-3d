import { RepeatWrapping, type CanvasTexture, type Object3D } from 'three';
import { addFan, addSilhouette, fanBank, type Artwork } from './arenaFans';
import { beachRandom, Contact, surface } from './beachDetail';
import { Concrete } from './coastConcrete';
import { Paint, type Point } from './platformMesh';
import { scenicMap } from './scenicMap';
import type { BeachPeople } from './beachPeople';
import { Ground } from './beachSun';

const chalk=0xf4e5ce,glass=0x354459,iron=0x26313e;
const fascia=[0xc96141,0x69b8ae,0xe2a440,0xd05634,0x30597a,0xf3b441,0x5c9f9a,0xb04638,0xdb8d48];

function paving(root:Object3D) {
  const p=new Ground(),rand=beachRandom(671);
  surface(p,-235,-174,235,19.06,-.046,29.375,12.066);
  const paving=scenicMap(1024,1024,c=>{
    c.fillStyle='#c5b5a1';c.fillRect(0,0,1024,1024);
    for(let i=0;i<6;i++)for(let j=0;j<6;j++){
      const x=i*1024/6,y=j*1024/6;
      c.fillStyle=['#ccc1af','#c8bba9','#c1b5a6','#d0c3b0'][Math.floor(rand()*4)];
      c.fillRect(x,y,171,171);
      c.fillStyle='#5941347c';c.fillRect(x,y,1.65,171);c.fillRect(x,y,171,1.65);
      c.fillStyle='#fff8eaab';c.fillRect(x+1.7,y,1.3,171);c.fillRect(x,y+1.7,171,1);
      if(rand()<.75)continue;
      c.beginPath();c.moveTo(x,y);
      for(let k=0;k<11;k++)c.lineTo(x+k*11+rand()*19,y+k*6+rand()*13);
      c.strokeStyle='#392d344b';c.lineWidth=1.5;c.stroke();
    }
    for(let i=0;i<2200;i++){
      const x=rand()*1024,y=rand()*1024,s=rand()**4*71;
      c.fillStyle=i%3?'#58463809':'#fff9e614';
      for(let k=0;k<11;k++)c.fillRect(x+rand()*s,y+rand()*s,rand()*s*.5,rand()*s*.4);
    }
    for(let i=0;i<46000;i++){
      c.fillStyle=i%2?'#352e2b20':'#fffbe73c';
      c.fillRect(rand()*1024,rand()*1024,rand()*3,.4+rand()*1.67);
    }
  });
  paving.wrapS=paving.wrapT=RepeatWrapping;
  p.mount(root,'Continuous Ocean Walk paving',paving);
  const tile=new Paint();
  for(const z of [-21.12,-17.08,18.61,14.91]){
    tile.box(0,-.041,z,264,.012,.36,0xb78463);
    tile.box(0,-.04,z-.24,264,.014,.072,0x735950);
    for(let i=-72;i<72;i++)tile.box(i,-.033,z,.056,.009,.37,0xffefce);
  }
  for(const s of [-1,1]){
    for(const x of [14.78,19.54]){
      tile.box(x*s,-.037,.63,.25,.015,35.23,0xb28d74);
      tile.box((x+.19)*s,-.037,.63,.09,.015,35.23,0x897163);
    }
  }
  tile.mount(root,'Promenade inlays');
}

// Each painted shop has a sign, jambs, a recessed interior and an actual
// canopy. Keep those planes distinct at the grazing angle down the strand.
function shop(p:Paint,skin:Paint,walls:Concrete,x:number,z:number,w:number,k:number,storeys:number) {
  const col=fascia[k],u=k%3,v=Math.floor(k/3),depth=7.6;
  const h=4.42+storeys*3.1,wall=[0xf0d6ae,0xeac498,0xb4d6c8,0xd7996b][k%4];
  walls.box(x,h/2-.05,z-depth/2-.09,w,h+.09,depth,wall);
  const skinPart=(a:number,b:number,lo:number,hi:number,t:number,y:number,f:number,light=1)=>{
    const x0=x+w*(a-.5),x1=x+w*(b-.5);
    skin.skin([x0,lo,z+f],[x1,lo,z+f],[x1,hi,z+f],[x0,hi,z+f],
      (u+a)/3,(v+t)/3,(u+b)/3,(v+y)/3,light);
  };
  const sign=k<3?.297:.276;
  skinPart(.008,.992,-.022,3.09,sign,.987,.005,.76);
  skinPart(.01,.99,3.1,4.32,.014,sign,.287,1.08);
  p.box(x,3.734,z+.082,w-.08,1.35,.39,col);
  p.box(x,4.368,z+.123,w+.09,.123,.51,chalk);
  p.box(x,.013,z+.36,w,.119,.74,0xae9681);
  for(const s of [-1,1]){
    p.box(x+s*w*.477,1.54,z+.079,w*.037,3.12,.297,wall);
    p.box(x+s*w*.314,1.55,z+.034,w*.014,3.09,.2,0x834f34);
    p.box(x+s*w*.47,.33,z+.125,w*.065,.61,.29,col);
  }
  if(k===1||k===3||k===8){
    p.box(x,.59,z+.17,w*.615,1.14,.471,col);
    p.box(x,1.196,z+.28,w*.65,.119,.776,chalk);
    for(let i=-2;i<=2;i++){
      p.post(x+.81*i,z+.95,-.048,.766,.054,iron);
      p.post(x+.81*i,z+.95,.76,.873,.244,col);
      p.post(x+.81*i,z+.95,.87,.88,.244,0xffce8b,0);
    }
  }
  const count=k%2?15:13;
  const awning=k===2||k===4||k===7?.64:1.61;
  for(let i=0;i<count;i++){
    const a=x+(i/count-.48)*w*.955,b=a+w*.955/count;
    const shade=i%2&&awning>1?chalk:col;
    p.quad([a,3.116,z+.24],[b,3.116,z+.24],[b,2.72,z+awning],[a,2.72,z+awning],shade,1.18);
    p.box((a+b)/2,2.625,z+awning,b-a,.2,.048,shade);
  }
  for(let floor=0;floor<storeys;floor++){
    const cy=6.02+floor*3.1;
    for(let i=-1;i<=1;i++){
      const a=x+w*.306*i;
      p.box(a,cy,z-.012,w*.23,1.95,.159,chalk);
      p.box(a,cy,z+.077,w*.204,1.751,.065,glass);
      p.box(a,cy+.477,z+.114,w*.203,.639,.03,0x7198a4);
      p.box(a,cy,z+.154,.058,1.737,.061,chalk);
      p.box(a,cy-.952,z+.119,w*.249,.143,.411,wall);
    }
    for(const s of [-1,1])for(let j=0;j<3;j++){
      p.box(x+s*w*.5,cy,z-1.48-2.31*j,.091,1.742,1.22,glass);
      p.box(x+s*w*.506,cy-.88,z-1.48-2.31*j,.187,.135,1.36,chalk);
    }
    if(k%2){
      p.box(x,cy-1.131,z+.417,w,.2,1.136,wall);
      for(let i=0;i<24;i++)p.box(x+w*(i/23-.5),cy-.59,z+.917,.04,.92,.046,iron);
      p.box(x,cy-.105,z+.917,w+.07,.071,.08,iron);
    }
  }
  p.box(x,h+.141,z-3.93,w+.123,.341,7.97,wall);
  p.box(x,h+.31,z-.13,w+.19,.09,.411,col);
  p.box(x+.54,h+.674,z-1.84,1.8,.825,1.28,0xb5b9ad);
  for(let i=0;i<4;i++)p.box(x+.54,h+.47+i*.12,z-1.19,1.56,.062,.042,glass);
  p.post(x-w*.34,z-1,h+.12,h+1.35,.118,0x93917f);
  p.post(x-w*.34,z-1,h+1.35,h+1.45,.2,0x736859);
}

// One uninterrupted street behind the exercise pen, then a few much taller
// apartments well inland. Distant windows are grouped in sun and sky colours.
function district(root:Object3D) {
  const p=new Paint(),r=beachRandom(737);
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      let x=j?1:38;
      while(x<132){
        const w=5.5+9*r(),z=-22.4-j*18-r()*4,d=9+4*r();
        const floors=1+Math.floor(r()*(j===2?6:3)),h=1+3.2*floors;
        const a=s*(x+w*.5);
        const wall=[0xe0c4a4,0xacc8cc,0xd7d4cd,0xc49d86,0xdcb981,0xa6b1b7][Math.floor(6*r())];
        const pane=j===2?0x859aa8:0x526c7c;
        p.box(a,h*.5-.16,z-d/2,w,h+.22,d,wall);
        p.box(a,h+.062,z-d/2,w+.41,.27,d+.29,0xd9d0c5);
        if(r()<.69)p.box(a,h+.65,z-d*.4,2+r()*2,1.23,2,0x9faeb4);
        for(let i=0;i<floors;i++){
          const y=i*3.2+2.1;
          for(let b=1;b<w-1;b+=2.04){
            const u=a+s*(b-w/2);
            p.quad([u-.63,y-.92,z+.035],[u+.63,y-.92,z+.035],[u+.63,y+.84,z+.035],[u-.63,y+.84,z+.035],pane,r()+.63);
          }
          const face=a-s*(w/2+.047);
          for(let k=1;k<d-1;k+=2.54)p.quad([face,y-.8,z-k],[face,y-.8,z-k-1.6],[face,y+.8,z-k-1.6],[face,y+.8,z-k],pane,.88+r()*.57);
        }
        if(!j){
          p.box(a,3.61,z+.53,w,.792,1.22,fascia[Math.floor(9*r())]);
          p.box(a,1.5,z+.101,w-.7,2.97,.18,glass);
        }
        x+=w+.09+(r()<.19?5:0);
      }
    }
  }
  p.mount(root,'Beach town apartments');
}

function bike(p:Paint,x:number,z:number,color:number) {
  const wheel=(i:number,a:number):Point=>[a+.318*Math.cos(i*Math.PI/7),.29+.318*Math.sin(i*Math.PI/7),z];
  for(const s of [-1,1]){
    const a=x+s*.585;
    for(let i=0;i<14;i++){
      p.rod(wheel(i,a),wheel(i+1,a),.033,iron,.033,4);
      if(i%2===0)p.rod(wheel(i,a),[a,.29,z],.009,0xd2d5d1,.009,3);
    }
    p.rod([a,.29,z],[x+s*.365,.861,z],.024,color);
    p.rod([x+s*.365,.861,z],[x,.311,z],.026,color);
  }
  p.rod([x-.6,.29,z],[x,.311,z],.028,color);
  p.rod([x-.344,.808,z],[x+.369,.808,z],.03,color);
  p.rod([x+.365,.86,z],[x+.326,1.067,z],.026,iron);
  p.rod([x+.326,1.067,z-.272],[x+.326,1.067,z+.272],.031,iron);
  p.box(x-.365,.904,z,.259,.096,.145,iron);
}

function boards(p:Paint,x:number,z:number) {
  for(const s of [-1,1])p.box(x+1.19*s,.597,z,.087,1.23,.153,iron);
  for(let i=-2;i<=2;i++){
    const a=x+.488*i,d=1.82+(i+2)%3*.28;
    const col=[0xfac345,0xc43f2b,0x46acb0,0xf8e5be,0x2377a5][i+2];
    p.rod([a,-.02,z+.22],[a,.37,z+.13],.094,col,.209,8);
    p.rod([a,.37,z+.13],[a,d-.36,z-.136],.209,col,.205,8);
    p.rod([a,d-.36,z-.136],[a,d,z-.23],.206,col,.032,8);
    p.rod([a,.34,z+.33],[a,d-.36,z+.073],.017,chalk);
  }
  p.box(x,.75,z+.282,2.47,.12,.088,iron);
}

export function oceanWalk(scene:Object3D,art:Artwork,finish:CanvasTexture,people:BeachPeople) {
  paving(scene);
  const root=fanBank(scene,'z',-20.5);
  root.name='Ocean Walk storefronts';
  district(root);
  const p=new Paint(),faces=new Paint(),walls=new Concrete(finish),shade=new Contact();
  const r=beachRandom(167);
  let start=-37.95;
  for(const [i,k] of [2,1,6,3,7,8,0,4,5].entries()){
    const w=[9.5,6.7,8.2,7.7,9.6,7.2,8.1,9,7.4][i];
    const x=start+w*.5,z=-22.8-r()*.92;
    shop(p,faces,walls,x,z,w,k,[1,0,2,0,1,0,1,2,0][i]);
    if(k===4||k===6||k===5)boards(p,x+1.84,z+1.17);
    if(k===2||k===0)for(let j=0;j<3;j++)bike(p,x+j*.66-2.83,z+.93+j*.46,fascia[k+j]);
    shade.spot(x,z+.09,w,.94);
    shade.spot(x,z+1,w*.77,2.51);
    start+=w+.063;
  }
  p.mount(root,'Shop roofs, awnings and rentals');
  faces.mount(root,'Ocean Walk shop windows',art.get('musclebeach-walk'));
  walls.mount(root,'Stucco storefronts');
  for(let i=0;i<93;i++){
    const x=(r()-.5)*111,z=-17.47-r()*3.19,y=1.54+r()*.36;
    if(i%3!==1)people.add(root,(i+Math.floor(i/2))%5,x,z,y,i%2===0,-.035,.74);
    else {
      const person=Math.abs(x)<32&&i%2===1?addFan:addSilhouette;
      person(root,i%2?'park-crowd':'block-crowd',(i*7)%10,x,-.035,z,.7*Math.sin(i),y,.75,i%3===0,0xe5dacb);
    }
    shade.spot(x+.1,z,.68,.37);
  }
  shade.finish(root);
}
