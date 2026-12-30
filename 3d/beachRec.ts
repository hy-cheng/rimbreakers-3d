import { Group, type CanvasTexture, type Object3D } from 'three';
import { addBystander } from './arenaFans';
import { beachRandom, Contact, fence, occlusion, surface } from './beachDetail';
import { Paint, type Point } from './platformMesh';
import { scenicMap } from './scenicMap';
import { Concrete } from './coastConcrete';
import { Ground } from './beachSun';

const frame=0x324251,paint=0xe8dfca;

function asphalt(tennis=false) {
  return scenicMap(1024,576,c=>{
    const r=beachRandom(94);
    c.fillStyle=tennis?'#699285':'#534f50';c.fillRect(0,0,1024,576);
    c.fillStyle=tennis?'#47789a':'#444653';c.fillRect(56,32,912,512);
    for(let k=0;k<920;k++){
      const x=r()*1024,y=r()*576,w=r()**2*64;
      c.fillStyle=k%3?'#21172407':'#e0c29c0b';
      for(let m=0;m<11;m++)c.fillRect(x+r()*w,y+r()*w,r()*w*.53,r()*w*.18);
    }
    c.lineWidth=3.25;c.strokeStyle='#e5dbc4';
    c.strokeRect(56,32,912,512);
    c.strokeRect(512,32,.6,512);
    for(const s of [-1,1]){
      c.save();
      c.translate(512+s*456,288);c.scale(-s,1);
      if(tennis){
        for(const y of [-191,191])c.strokeRect(0,y,456,1);
        c.strokeRect(204,-191,252,382);c.strokeRect(204,0,252,1);
      } else {
        c.fillStyle='#986051';c.fillRect(0,-81,201,162);c.strokeRect(0,-81,201,162);
        c.beginPath();c.arc(201,0,64,0,Math.PI*2);c.stroke();
        c.beginPath();c.moveTo(0,-215);c.lineTo(125,-215);
        c.arc(60,0,225,-1.278,1.278);c.lineTo(0,215);c.stroke();
        c.beginPath();c.arc(456,0,63,Math.PI/2,Math.PI*1.5);c.stroke();
        occlusion(c,13,0,38,33);
        c.fillStyle='#23203569';c.fillRect(10,-7,81,13);c.fillRect(88,-33,21,63);
      }
      c.restore();
    }
    for(let i=0;i<26000;i++){
      c.fillStyle=i%2?'#efdcb623':'#0b142932';
      c.fillRect(r()*1024,r()*576,r()*3,1);
    }
    const g=c.createLinearGradient(0,0,0,576);
    g.addColorStop(0,'#20223754');g.addColorStop(.15,'#20223700');
    g.addColorStop(.85,'#20223700');g.addColorStop(1,'#20223754');
    c.fillStyle=g;c.fillRect(0,0,1024,576);
  });
}

function goal(p:Paint,x:number,z:number,s:number) {
  const a=x+1.49*s;
  p.box(x,1.631,z,.182,3.34,.182,frame);
  p.box(x,.157,z,.36,.34,.41,0x747783);
  p.box(x+s*.75,3.29,z,1.52,.168,.184,frame);
  p.rod([x,2.3,z],[x+s*1.12,3.28,z],.066,frame);
  p.box(a,3.465,z,.082,1.124,1.906,0xe2daca);
  for(const d of [-1,1]){
    p.box(a,3.465,z+d*.964,.097,1.22,.059,frame);
    p.box(a,3.465+d*.583,z,.098,.061,1.996,frame);
    for(const b of [-1,1]){
      p.box(a+.046*b,3.323,z+d*.315,.02,.486,.043,0xa33c2d);
      p.box(a+.046*b,3.323+d*.242,z,.02,.045,.663,0xa33c2d);
    }
  }
  const rim=(i:number,net=false):Point=>{
    const r=net?.149:.253;
    return [a+s*.329+r*Math.sin(i*Math.PI/6),net?2.654:3.064,z+r*Math.cos(i*Math.PI/6)];
  };
  for(let i=0;i<12;i++){
    p.rod(rim(i),rim(i+1),.031,0xe64b22,.031,5);
    if(i%2===0)p.rod(rim(i),rim(i+1,true),.019,paint,.019,3);
  }
}

function pickup(root:Object3D,deck:CanvasTexture,x:number,z:number,across:boolean) {
  const group=new Group(),p=new Paint(),ground=new Ground(),shade=new Contact();
  group.position.set(x,0,z);
  if(across)group.rotation.y=Math.PI/2;
  root.add(group);
  surface(ground,-13.5,-7.6,13.5,7.6,-.025);
  ground.mount(group,'Pickup court',deck);
  for(const s of [-1,1]){
    goal(p,s*11.99,0,-s);
    for(let i=0;i<4;i++)p.box(s*(7.9+i*1.13),.155,7.46,.927,.395,.47,0xb8ada0);
  }
  p.mount(group,'Pickup goals');
  const r=beachRandom(Math.abs(Math.round(x*376)));
  // Small conversations at the edges leave the lanes and centre circle clear.
  function cluster(a:number,b:number,count:number) {
    const start=.65+r()*.5;
    for(let i=0;i<count;i++){
      const angle=start+i*2*Math.PI/count, radius=.54+r()*.16;
      const u=a+Math.sin(angle)*radius,v=b+Math.cos(angle)*radius;
      addBystander(group,u,Math.abs(v)<7.6?-.023:-.035,v,angle+Math.PI+r()*.6-.3,
        1.62+r()*.28,.68+r()*.28,r()<.5);
      shade.spot(u+.19,v,.85,.38,-.015);
    }
  }
  // Keep the space seen through the main backboards clear in both Action views.
  if(across){
    for(const side of [-1,1]){
      cluster(-10+r(),side*8.4,2);
      cluster(7.8+1.8*r(),side*8.4,3);
      cluster(side*(5.9+r()*1.9),side*(4+r()),side<0?3:2);
    }
  }else{
    cluster(-1.68,-8.92,2);
    cluster(-9.7,8.44,2);
    cluster(.28,8.27,3);
    cluster(8.6,8.45,2);
    cluster(-4.3,-2.15,3);
    cluster(6.6,4.8,2);
  }
  shade.finish(group);
}

function racquet(root:Object3D,links:CanvasTexture) {
  const p=new Paint(),court=new Ground(),wire=new Paint();
  for(const x of [-61.42,-77.22]){
    surface(court,x-7.78,-13.5,x+7.78,13.5,-.029);
    p.box(x,.537,0,12.21,.064,.054,frame);
    fence(p,wire,x-6.1,0,x+6.1,0,.017,.93);
    for(const s of [-1,1])fence(p,wire,x-7.9,13.6*s,x+7.9,13.6*s,.017,3.25);
  }
  for(const x of [-53.52,-69.32,-85.12])fence(p,wire,x,-13.6,x,13.6,.017,3.25);
  p.mount(root,'Tennis court posts');
  wire.mount(root,'Tennis enclosure',links);
  // Rotate the doubles markings. The service lines run parallel to the net.
  const deck=asphalt(true);
  deck.center.set(.5,.5);deck.rotation=Math.PI/2;
  court.mount(root,'Blue racquet courts',deck);
}

function recCenter(root:Object3D,finish:CanvasTexture) {
  const p=new Paint(),walls=new Concrete(finish),sign=new Paint();
  const x=-38.75,z=-7.1;
  walls.box(x-6.2,1.865,z,12.4,3.82,15.6,0xf1d7a8);
  p.box(x+.06,.53,z,.154,1.18,15.6,0x328995);
  for(let i=-4;i<=4;i++){
    const a=z+i*1.66;
    p.box(x+.106,2.1,a,.18,2.08,1.54,0x32485b);
    p.box(x+.2,2.61,a,.027,.929,1.47,0x6e9dac);
    p.box(x+.23,2.14,a,.073,.057,1.53,paint);
    if(i%2===0)p.post(x+1.81,a,-.05,3.42,.104,paint);
  }
  p.box(x+.92,3.43,z,2.29,.229,15.96,0x298194);
  p.box(x+1.98,3.38,z,.184,.147,15.94,0xffb452);
  // Vaulted corrugated roof above the shaded concourse.
  function roof(t:number,a:number):Point {
    return [a,3.77+3.56*Math.sin(t*Math.PI/26),z+8.04*Math.cos(t*Math.PI/26)];
  }
  for(let i=0;i<26;i++){
    p.quad(roof(i,x-12.6),roof(i+1,x-12.6),roof(i+1,x+.39),roof(i,x+.39),
      i%2?0xb2bac0:0xced3ce,.7+.4*Math.sin(i*Math.PI/26));
    p.quad(roof(i,x),roof(i+1,x),[x,3.73,roof(i+1,x)[2]],[x,3.73,roof(i,x)[2]],0x286884);
    p.rod(roof(i,x+.4),roof(i+1,x+.4),.137,paint);
  }
  sign.skin([x+.11,3.98,z+4.9],[x+.11,3.98,z-4.9],[x+.11,5.99,z-4.9],[x+.11,5.99,z+4.9],0,0,1,1,.8);
  sign.mount(root,'Rec hall lettering',scenicMap(1024,210,c=>{
    c.fillStyle='#ffdf95';c.textAlign='center';
    c.font='italic 900 119px Arial Black, sans-serif';c.fillText('WESTHAVEN',512,106,896);
    c.fillStyle='#fff5da';c.font='bold 70px sans-serif';c.fillText('R E C R E A T I O N',512,188,940);
  }));
  for(let i=0;i<3;i++)walls.box(-37.44+i*.64,.192+i*.13,z+2.74,.704,.467+i*.26,4,0xbba48e);
  p.mount(root,'Vaulted recreation pavilion');
  walls.mount(root,'Westhaven recreation centre');
}

export function recreation(root:Object3D,finish:CanvasTexture,links:CanvasTexture) {
  const deck=asphalt();
  // Leave a clear channel behind the actual shot clock. Both goals on the
  // parallel court are offset toward the sand, even on the baseline close-up.
  pickup(root,deck,35.49,5.88,false);
  pickup(root,deck,58.33,-1.42,true);
  pickup(root,deck,-29.25,.99,true);
  recCenter(root,finish);
  racquet(root,links);
}
