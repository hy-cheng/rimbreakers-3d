import type { Object3D } from 'three';
import { fanBank } from './arenaFans';
import { Brush, type Point, stall } from './coastArt';

const pi=Math.PI;
const cream=0xffefd4, tomato=0xd63d44, lagoon=0x1a959a, blue=0x2861ac;
const indigo=0x353252, teak=0x92563e;

// The striped canopies are domed, with little low points on the seams.
function parasol(p:Brush, x:number,z:number, color:number, r:number) {
  p.shade(x+.23,z-.22,1.29*r,r,.55);
  p.shade(x,z,.54,.4,.75);
  p.box(x,.097,z,.49,.162,.49,indigo);
  p.rod([x,.16,z],[x,2.91,z],.044,teak);
  p.rod([x,2.9,z],[x,3.01,z],.08,cream,.012);
  const ring=(i:number,reach:number,y:number):Point=>
    [x+Math.cos(i*pi/6)*r*reach,y,z+Math.sin(i*pi/6)*r*reach];
  for(let i=0;i<12;i++) {
    const dye=i%2?color:cream;
    const light=.91+.22*Math.cos(i*pi/6+.79);
    p.quad([x,2.91,z],ring(i,.55,2.77),ring(i+1,.55,2.77),[x,2.91,z],dye,light*1.12);
    p.quad(ring(i,.55,2.77),ring(i,1,2.37),ring(i+1,1,2.37),ring(i+1,.55,2.77),dye,light);
    p.quad(ring(i,1,2.37),ring(i,1,2.28),ring(i+.5,.97,2.16),ring(i+1,1,2.28),dye,light*.78);
    p.quad(ring(i,1,2.37),ring(i+1,1,2.28),ring(i+1,1,2.37),ring(i,1,2.37),dye,light*.8);
    if(i%2===0) p.rod([x,2.05,z],ring(i,.82,2.49),.018,teak);
  }
}

// Three longboards propped against the rail. A dark outer rail outlines
// the hand-coloured panels and the three bands across the nose.
function boards(p:Brush,x:number,z:number) {
  p.shade(x,z,1.25,.55,.75);
  for(const s of [-1,1]) p.box(x+s*.84,.59,z-.1,.075,1.18,.075,teak);
  p.box(x,1.02,z-.16,1.75,.13,.09,teak);
  p.box(x,.072,z+.14,1.71,.12,.36,teak);
  for(const i of [-1,0,1]){
    const y0=2.12-i*.235;
    const point=(t:number,s:number):Point=>[x+i*.536+(t-.3)*i*.14+s*(.255-.075*Math.abs(i))
      *Math.sqrt(Math.max(0,1-Math.pow(Math.abs(2*t-1),2.24))),.145+t*y0,z+.22-.23*t];
    for(let j=0;j<16;j++) {
      const t=j/16,u=(j+1)/16;
      const fill=[tomato,cream,lagoon][i+1];
      const stripe=i===0?blue:cream;
      for(const [from,to] of [[-1,-.9],[-.9,-.05],[-.05,.05],[.05,.9],[.9,1]]){
        const col=Math.abs(from+to)>1?indigo:from+to===0||j===11||j===13?stripe:fill;
        p.quad(point(t,from),point(t,to),point(u,to),point(u,from),col);
      }
    }
  }
}

function cooler(p:Brush,x:number,z:number,color:number) {
  p.shade(x,z,.77,.47,.73);
  p.box(x,.211,z,.72,.396,.411,color);
  p.box(x,.422,z,.757,.091,.437,cream);
  p.box(x,.305,z+.212,.194,.087,.027,indigo);
  for(const s of [-1,1]) p.box(x+s*.37,.307,z,.054,.069,.234,cream);
  p.rod([x-.16,.477,z],[x-.16,.691,z],.085,cream,.097);
  p.rod([x-.16,.688,z],[x-.16,.72,z],.101,tomato);
}

function corner(stage:Object3D, side:number) {
  const group=fanBank(stage,'x',side*14.4);
  const p=new Brush(group);
  p.at(side*15.26, side===1?8.39:-5.92,-side*pi/2);
  stall(p,side===1?tomato:lagoon,cream,false);
  p.fan('park-crowd',side===1?8:3,-.044,.51,1.759,.87,false,0xffedde);
  // Each end has a distinct silhouette and set of beach accessories.
  boards(p,side===1?2.71:-2.71,.38);
  cooler(p,-1.13,1.171,blue);
  p.fan('park-crowd',side===1?2:5,1.07,1.38,1.77,.91,true,0xffeeda);
  p.at(side*15.33,side===1?-5.34:7.74,-side*pi/2);
  parasol(p,.13,-.27,side===1?lagoon:tomato,1.48);
  cooler(p,.14,.51,side===1?tomato:lagoon);
  for(const s of [-1,1]){
    p.fan('park-crowd',side===1?6+s:1+s,s*.79,.45,1.83,.74,s<0,0xffeddc);
    p.fan('block-crowd',side===1?5+s:3+s,s*1.59,.67,1.95,.92,s>0,0xfff0e6);
  }
  p.finish('Pier · surf shack');
}

// Small islands of spectators leave room for the aisles, lamp standards
// and the passing view of the water on either side of the deck.
export function detailPromenade(stage:Object3D, lights:number[]) {
  for(const s of [-1,1]) corner(stage,s);
  const p=new Brush(fanBank(stage,'z',-9.73));
  let n=0;
  for(const x of [-7,0,7]) {
    p.shade(x,-10.68,2.11,.63,.57);
    for(const dx of [-1.08,.006,1.086]){
      p.fan('bleachers',[1,5,9,0,6,8,4,3,2][n],x+dx,-9.936,1.402+(n%3)*.046,
        .92,n%3===0,0xffefe2);
      n++;
    }
  }
  for(const x of [-12.88,-12.14,-11.35,-10.41,-9.68,-9.01,-4.51,-3.76,-2.94,-2.23,
    2.26,3.07,3.81,4.52,9.11,9.86,10.66,11.41,12.18,12.94]){
    const cheer=n%2===1;
    p.fan(cheer?'block-crowd':'park-crowd',Math.floor(n/2)*7%10,x,-10.09+.18*Math.sin(3*n),
      (cheer?1.94:1.71)+.1*Math.cos(n*4),.87+.08*Math.sin(5*n),n%3===1,0xffefe4);
    n++;
  }
  for(const s of [-1,1]) {
    parasol(p,s*3.47,-11.22,s===1?blue:tomato,1.41);
    cooler(p,s*8.68,-9.52,s===1?lagoon:tomato);
    cooler(p,s*1.93,-9.42,s===1?blue:lagoon);
  }
  // Lamps hung just under the original standards on the rear boardwalk.
  const poles=[-14,-5,5,14];
  for(let k=1;k<poles.length;k++){
    const point=(t:number):Point=>[poles[k-1]*(1-t)+poles[k]*t,4.49-3.62*t*(1-t),-10.97];
    for(let j=0;j<12;j++){
      p.rod(point(j/12),point((j+1)/12),.015,indigo,.015,5);
      const [x,y,z]=point((j+.5)/12);
      p.box(x,y-.066,z,.061,.135,.061,indigo);
      p.rod([x,y-.13,z],[x,y-.242,z],.056,0xffe1a2,.072,6);
      p.rod([x,y-.242,z],[x,y-.293,z],.072,0xfff6da,.019,6);
      lights.push(x,y-.21,z);
    }
  }
  p.finish('Pier · benches');
  // The seaward row sits low enough to keep its far corner visible
  // during a turn. The near plane takes the foreground, without a pop.
  const near=new Brush(fanBank(stage,'z',16.25)).at(0,10.12,pi);
  for(let j=0;j<32;j++){
    const x=(j-15.5)*.787+.062*Math.sin(j*13);
    if(j%12===5)cooler(near,x,.11,j<12?lagoon:tomato);
    else if(j%8===4)continue;
    else near.fan(j%2?'park-crowd':'block-crowd',Math.floor(j/2)*3%10,x,.09+.29*Math.cos(j*7),
      (j%2?1.74:1.97)+.087*Math.sin(j*5),.89+.11*Math.sin(j),j%3!==0,0xffe9d9);
  }
  near.finish('Pier · rail');
}
