import type { CanvasTexture, Object3D } from 'three';
import { Paint, type Point } from './platformMesh';
import { addFan, addSilhouette, fanBank } from './arenaFans';
import { Concrete } from './coastConcrete';
import { beachRandom, Contact, fence, occlusion, surface } from './beachDetail';
import { scenicMap } from './scenicMap';
import type { BeachPeople } from './beachPeople';
import { Ground } from './beachSun';

const iron=0x25283a, steel=0x8996a3, bright=0xe3e4db, gold=0xf5a51a, blue=0x206c96;
const bumpers=[0x2762aa,0xb33532,0x18836b,0xe6a82b];

// A bar is seen end-on from Action and lengthwise from Broadcast. Give each
// plate a rolled rim, recessed face and bright collar on the outer sleeve.
function plate(p:Paint,x:number,y:number,z:number,r:number,s:number,col:number) {
  const at=(d:number):Point=>[x+s*d,y,z];
  p.rod(at(-.05),at(.042),r,col,r,12);
  p.rod(at(.042),at(.052),r,col,r*.87,12);
  p.rod(at(.052),at(.056),r*.87,iron,.036,12);
  p.rod(at(.056),at(.062),r*.65,col,r*.27,10);
  p.rod(at(.062),at(.079),r*.27,bright,.015);
  p.rod(at(-.05),at(-.051),r,iron,.016,10);
}

function bar(p:Paint,x:number,y:number,z:number,k:number,heavy=true) {
  p.rod([x-1.13,y,z],[x+1.13,y,z],.029,bright);
  for(const s of [-1,1]){
    p.rod([x+s*.68,y,z],[x+1.13*s,y,z],.048,steel);
    p.rod([x+s*.24,y,z],[x+s*.42,y,z],.032,iron);
    plate(p,x+s*.77,y,z,.264,s,bumpers[k%4]);
    if(heavy)plate(p,x+s*.9,y,z,.238,s,k%2?iron:bumpers[(k+1)%4]);
  }
}

function powerRack(p:Paint,x:number,z:number,k:number,bench=false) {
  const tint=[gold,steel,iron,blue][k%4],h=bench?1.3:2.52;
  for(const s of [-1,1]){
    const a=x+s*.62;
    p.box(a,.125,z,.133,.12,1.56,iron);
    p.box(a,h/2+.09,z,.104,h,.121,tint);
    p.box(a,h+.09,z,.11,.074,.13,iron);
    p.rod([a,.17,z-.56],[a,.71,z],.058,tint);
    for(let i=0;i<(bench?6:12);i++)
      p.box(a,.43+i*.139,z+.062,.033,.045,.014,0x252633);
    p.box(a,bench?.99:1.4,z+.094,.097,.078,.24,iron);
    p.box(a,bench?1.03:1.44,z+.19,.097,.131,.04,iron);
    if(!bench){
      p.box(a,.82,z+.41,.1,.098,.84,tint);
      p.box(a,.87,z+.41,.09,.032,.84,iron);
      p.box(a,1.3,z-.65,.09,2.38,.092,iron);
      p.box(a,2.43,z-.32,.11,.13,.72,tint);
      p.rod([a,.57,z-.65],[a+s*.44,.57,z-.65],.044,bright);
      plate(p,a+s*.27,.57,z-.65,.21,s,bumpers[(k+2)%4]);
    }
  }
  p.box(x,.126,z-.62,1.28,.11,.115,steel);
  if(!bench)p.rod([x-.68,2.43,z],[x+.68,2.43,z],.053,iron);
  bar(p,x,bench?1.063:1.47,z+.122,k,!bench);
  if(bench)pad(p,x,z+.61);
}

function pad(p:Paint,x:number,z:number) {
  for(const s of [-1,1]){
    p.box(x,.112,z+s*.64,.68,.082,.13,iron);
    p.box(x,.293,z+s*.64,.102,.36,.115,steel);
  }
  p.box(x,.436,z,.27,.09,1.73,steel);
  p.box(x,.522,z-.22,.46,.132,1.4,0x252334);
  p.box(x,.507,z+.7,.46,.132,.36,0x252334);
  for(const s of [-1,1])p.box(x+s*.23,.53,z-.22,.012,.02,1.39,0xcf5a38);
}

function dumbbells(p:Paint,x:number,z:number) {
  for(const s of [-1,1]){
    p.box(x+s*1.36,.12,z,.14,.1,1.05,iron);
    p.rod([x+s*1.36,.14,z+.34],[x+s*1.36,1.35,z-.41],.073,steel);
    p.rod([x+s*1.36,.14,z-.43],[x+s*1.36,1.35,z-.41],.06,steel);
  }
  for(let j=0;j<3;j++){
    const y=.32+j*.384,v=z+.33-j*.33;
    p.box(x,y,v,2.93,.083,.4,iron);
    p.box(x,y,v+.21,2.96,.092,.04,steel);
    for(let i=0;i<7+j;i++){
      const r=.144-j*.016,a=x+(i-3-j*.5)*2.41/(6+j);
      p.rod([a,y+r,v-.23],[a,y+r,v+.23],.031,bright);
      for(const s of [-1,1]){
        p.rod([a,y+r,v+s*.13],[a,y+r,v+s*.27],r,iron,r,8);
        p.rod([a,y+r,v+s*.27],[a,y+r,v+s*.28],r,0x34384a,r*.2,8);
      }
      p.rod([a,y+r,v+.28],[a,y+r,v+.29],r*.28,j===2?gold:bright,0);
    }
  }
}

function rings(p:Paint,x:number,z:number) {
  for(const s of [-1,1]){
    p.post(x+1.42*s,z,.07,2.82,.077,gold);
    p.post(x+1.42*s,z,.06,.28,.125,iron);
    p.rod([x+1.42*s,2.32,z],[x+.98*s,2.75,z],.043,steel);
    const a=x+s*.36;
    p.box(a,2.262,z,.061,1.02,.034,iron);
    p.box(a,2.52,z,.077,.1,.057,bright);
    const point=(i:number):Point=>[a+.163*Math.cos(i*Math.PI/6),1.59+.163*Math.sin(i*Math.PI/6),z];
    for(let i=0;i<12;i++)p.rod(point(i),point(i+1),.025,0xeeb677,.025,5);
  }
  p.rod([x-1.54,2.76,z],[x+1.54,2.76,z],.062,iron);
}

function tree(p:Paint,x:number,z:number,k:number) {
  p.box(x,.112,z,1.47,.12,.23,iron);
  p.box(x,.112,z,.32,.12,.84,iron);
  p.box(x,.773,z,.13,1.39,.14,steel);
  for(const y of [.46,1.07]){
    p.rod([x-.57,y,z],[x+.57,y,z],.038,bright);
    for(const s of [-1,1]){
      plate(p,x+s*.21,y,z,.273,s,iron);
      plate(p,x+s*.34,y,z,.25,s,bumpers[(y<1?k:k+1)%4]);
    }
  }
}

function entry(group:Object3D,concrete:Concrete,p:Paint) {
  const z=-9.97,y=2.39;
  // The gateway doubles as an oversized barbell. Its plate faces read on
  // either approach, with the long sign below the Broadcast score strip.
  for(const s of [-1,1]){
    const x=s*2.34;
    concrete.box(x,1.134,z,.52,2.24,.65,0xe2cead);
    p.box(x,.28,z,.562,.43,.683,blue);
    p.box(x,1.99,z,.583,.135,.704,blue);
    plate(p,s*2.85,y,z,.769,s,0x1c334d);
    plate(p,s*3.035,y,z,.545,s,blue);
    p.rod([s*3.06,y,z],[s*3.39,y,z],.18,steel,.167,12);
    p.rod([s*3.39,y,z],[s*3.4,y,z],.167,iron,0,12);
  }
  concrete.box(0,y,z,5.58,1.094,.63,0xf3e1b8);
  p.box(0,y,z+.323,5.44,1.006,.057,0x183349);
  const lettering=new Paint();
  lettering.skin([-2.7,y-.47,z+.356],[2.7,y-.47,z+.356],[2.7,y+.47,z+.356],[-2.7,y+.47,z+.356],0,0,1,1);
  lettering.mount(group,'Iron Tide weight yard sign',scenicMap(1024,176,c=>{
    c.fillStyle='#173b52';c.fillRect(0,0,1024,176);
    for(const [i,col] of ['#fbad31','#ef6438','#5fbab5'].entries()){
      c.fillStyle=col;
      for(const s of [-1,1]){
        c.save();c.translate(512,88);c.scale(s,1);
        c.beginPath();
        c.moveTo(410+i*16,-38+i*28);c.lineTo(512,-38+i*28);
        c.lineTo(512,-18+i*28);c.lineTo(421+i*16,-18+i*28);
        c.fill();c.restore();
      }
    }
    c.textAlign='center';c.font='italic 1000 144px Arial Black, sans-serif';
    c.fillStyle='#0e1b2d';c.fillText('IRON TIDE',519,148,764);
    c.fillStyle='#ffe5a3';c.fillText('IRON TIDE',512,140,764);
    const rand=beachRandom(781);
    for(let i=0;i<2200;i++){
      c.fillStyle=i%2?'#21192646':'#ebd6ae2f';
      c.fillRect(rand()*1024,rand()*176,rand()*7,rand()*2);
    }
  }));
}

function courtsideFans(group:Object3D) {
  const shade=new Contact();
  function watch(sheet:'park-crowd'|'block-crowd',index:number,x:number,z:number,h:number) {
    const y=z < -9.24 ? .068 : 0;
    addFan(group,sheet,index,x,y,z,Math.atan2(-x,15),h,y ? .70 : .94,x<0);
    shade.spot(x+.12,z-.06,.55,.31,y+.003);
  }
  // Let the group spill through the gate. The back row stands on the
  // raised rubber deck, in the shade cast by the barbell sign.
  for(const x of [-1.73,1.59]){
    addSilhouette(group,'block-crowd',0,x,.068,-9.68,0,1.61,.82,x<0);
    shade.spot(x,-9.68,.52,.3,.071);
  }
  watch('park-crowd',9,-1.05,-9.58,1.66);
  watch('block-crowd',5,.55,-9.68,1.72);
  watch('park-crowd',3,-2.14,-8.88,1.81);
  watch('block-crowd',1,-1.39,-8.61,1.69);
  watch('park-crowd',4,-.68,-8.84,1.55);
  watch('block-crowd',8,.04,-8.56,1.86);
  watch('park-crowd',6,.89,-8.9,1.68);
  watch('park-crowd',5,1.59,-8.62,1.78);
  watch('block-crowd',9,2.34,-8.85,1.71);

  // Leave gaps for the lifters and keep the ends clear behind the rims.
  watch('block-crowd',4,-11.78,-8.79,1.91);
  watch('block-crowd',6,-10.99,-8.64,1.73);
  watch('park-crowd',2,-6.71,-8.87,1.88);
  watch('park-crowd',8,-5.8,-8.65,1.67);
  watch('block-crowd',7,4.67,-8.85,1.81);
  watch('block-crowd',2,5.57,-8.62,1.76);
  watch('block-crowd',0,10.84,-8.83,1.91);
  watch('park-crowd',7,11.68,-8.6,1.78);
  shade.finish(group);
}

function deck(root:Object3D) {
  const floor=new Ground();
  surface(floor,-14.5,-16.7,14.5,-9.24,.066);
  floor.mount(root,'Rubber and maple lifting platforms',scenicMap(2048,512,c=>{
    const rand=beachRandom(41);
    c.scale(2048/29,512/7.46);
    c.translate(14.5,16.7);
    c.fillStyle='#807574';c.fillRect(-14.5,-16.7,29,7.46);
    for(let j=0;j<8;j++)for(let i=-15;i<15;i++){
      c.fillStyle=i===-1||i===0?'#b9a596':['#4b4751','#45404b','#4c4953'][Math.floor(3*rand())];
      c.fillRect(i,-16.7+j,.987,.985);
    }
    for(const x of [-11.45,-8.1,-4.53,4.49,8.12,11.83]){
      c.fillStyle='#242331';c.fillRect(x-1.45,-13.4,2.9,3.43);
      for(let k=0;k<9;k++){
        c.fillStyle=k%2?'#c48f60':'#cb9865';
        c.fillRect(x-.75+k/6,-13.37,.162,3.36);
      }
      c.fillStyle='#dba146';c.fillRect(x-1.46,-10.01,2.92,.046);
      for(const s of [-1,1]){
        occlusion(c,x+s*.61,-11.56,.58,1.49);
        occlusion(c,x+s*.61,-12.63,.58,1.22);
      }
    }
    for(let i=0;i<24000;i++){
      c.fillStyle=i%2?'#fff4da21':'#0d0b2226';
      c.fillRect(rand()*29-14.5,rand()*7.46-16.7,rand()*.055,.024);
    }
    for(const x of [-11.7,-8.4,-4.5,4.5,8,11.6]){
      occlusion(c,x,-14.72,2.22,1.32,.78);
      occlusion(c,x,-11.6,1.75,.73);
    }
    c.fillStyle='#17163258';
    for(let i=-1;i<=1;i+=2){
      occlusion(c,i*2.36,-9.97,.87,.7,.85);
      c.fillRect(i*2.35-.35,-9.98,.7,.74);
    }
    c.fillRect(-14.5,-16.7,29,.34);
    c.fillRect(-14.5,-9.6,29,.36);
  }));
}

export function weightYard(root:Object3D,finish:CanvasTexture,links:CanvasTexture,people:BeachPeople,lifters:BeachPeople) {
  const group=fanBank(root,'z',-9.22);
  const p=new Paint(),wire=new Paint(),slab=new Concrete(finish);
  group.name='Beach weight pen';
  deck(root);
  slab.box(0,.002,-12.97,29,.117,7.49,0xd3c2ad);
  entry(group,slab,p);
  courtsideFans(group);
  for(const s of [-1,1]){
    slab.box(8.32*s,.137,-9.34,12.36,.165,.23,0xcaba9c);
    fence(p,wire,2.42*s,-9.35,14.36*s,-9.35,.19,1.095);
    fence(p,wire,1.41*s,-16.55,14.36*s,-16.55,.07,1.82);
    fence(p,wire,14.36*s,-16.55,14.36*s,-9.35,.07,1.6);
    p.box(s*8.32,.258,-9.24,12.36,.055,.034,blue);
    p.box(s*1.36,1.18,-16.54,.116,2.26,.11,blue);
  }

  powerRack(p,-11.45,-11.64,2,true);
  lifters.add(group,0,-8.1,-11.34,2.61,false,.068,1);
  powerRack(p,-4.53,-11.84,0);
  lifters.add(group,3,-4.53,-10.51,1.46,false,.068,1);
  powerRack(p,4.49,-11.84,1,true);
  tree(p,6.28,-10.51,2);
  lifters.add(group,1,8.12,-11.36,1.61,false,.068,1);
  rings(p,11.83,-11.78);
  rings(p,-11.8,-14.65);
  dumbbells(p,-8.18,-14.66);
  tree(p,-5.83,-14.46,3);
  powerRack(p,-3.34,-14.87,1);
  powerRack(p,3.73,-14.85,3);
  dumbbells(p,7.06,-14.7);
  powerRack(p,10.65,-14.75,2);
  tree(p,13.06,-14.65,1);
  bar(p,11.71,.343,-10.28,0);
  tree(p,-6.42,-10.46,0);
  people.add(group,4,3.18,-10.13,1.89,true,.07);
  people.add(group,5,-2.86,-9.93,1.79,false,.07);
  for(const [i,x] of [-13.59,-12.98,-9.83,9.52,10.17,13.62].entries()){
    addFan(group,i%3?'park-crowd':'block-crowd',(i*7+3)%10,x,.068,
      -9.93-(i%3)*.15,-.04*x,1.67+i%4*.044,.91,!!(i%2));
  }
  p.mount(group,'Squat racks, iron and rings');
  wire.mount(group,'Pen chain link',links);
  slab.mount(group,'Weight pen concrete');

  // Short returns face each opposing basket. The apron and exit path remain
  // continuous behind the basket supports as the camera crosses each end.
  for(const s of [-1,1]){
    const wing=fanBank(root,'x',14.77*s);
    wing.position.set(16.46*s,0,-7.51);
    wing.rotation.y=-s*Math.PI/2;
    const row=new Paint(),net=new Paint(),base=new Concrete(finish);
    base.box(0,-.008,0,5.66,.146,3.27,0x827b7e);
    row.box(0,.067,0,5.47,.017,3.04,0x3e3d48);
    fence(row,net,-2.78,1.53,2.78,1.53,.065,1.095);
    fence(row,net,s*2.78,1.53,s*2.78,-1.51,.065,1.095);
    if(s>0){
      dumbbells(row,-1.11,-.035);
      lifters.add(wing,2,1.43,.12,1.76,true,.078,1);
    } else {
      powerRack(row,-1.12,-.19,0);
      people.add(wing,4,1.39,0,1.91,false,.078,.96);
    }
    row.mount(wing,'Baseline lifting stations');
    net.mount(wing,'Sideline return mesh',links);
    base.mount(wing,'Return footings');
  }
}
