import { RepeatWrapping, type CanvasTexture, type Object3D } from 'three';
import { addFan, addSilhouette, fanBank } from './arenaFans';
import { palm } from './palmCove';
import { Concrete } from './coastConcrete';
import { Paint, type Point } from './platformMesh';
import { beachRandom, Contact } from './beachDetail';
import { scenicMap } from './scenicMap';
import type { BeachPeople } from './beachPeople';
import { Ground } from './beachSun';

const cream=0xf3e3c2,steel=0x394859,teal=0x266572;

function lawnMap() {
  const r=beachRandom(916);
  const map=scenicMap(384,384,c=>{
    c.fillStyle='#87934d';c.fillRect(0,0,384,384);
    for(let i=0;i<430;i++){
      const x=r()*384,z=r()*384;
      c.fillStyle=i%3?'#3e672619':'#e7ba5924';
      for(let j=0;j<19;j++)c.fillRect(x+r()*26,z+r()*26,r()*14,r()*6);
    }
    for(let i=0;i<29000;i++){
      c.fillStyle=['#3b602c84','#ebd27a83','#e9e28a55','#46622962'][i%4];
      c.fillRect(r()*384,r()*384,.5+r()*2,1+r()*3);
    }
  });
  map.wrapS=map.wrapT=RepeatWrapping;
  return map;
}

class Turf extends Ground {
  wedge(a:Point,b:Point,c:Point) {
    this.quad(a,b,c,c,0xffffff);
    for(const [x,,z] of [a,b,c,c])this.uv.push(x/5,z/5);
  }
}

function agave(p:Paint,x:number,z:number,y:number,size:number) {
  for(let i=0;i<16;i++){
    const u=Math.cos(i*2.41+x),v=Math.sin(i*2.41+x),h=(.35+.034*i)*size;
    const middle:Point=[x+u*size*.37,y+h*.71,z+v*size*.37];
    const tip:Point=[x+u*(size-h*.38),y+h,z+v*(size-h*.38)];
    for(const s of [-1,1]){
      const a=.151*s*size;
      p.quad([x,y,z],[middle[0]+a*v,y+h*.55,middle[2]-a*u],tip,middle,
        [0x386657,0x759550,0x416c4c,0x96ac5f][i%4],s>0?1.08:.59);
    }
  }
}

// Rounded concrete seat walls step up around the grass. Their curved edges
// keep the crossing paths legible in the foreshortened baseline view.
function island(wall:Concrete,grass:Turf,p:Paint,x:number,z:number,rx:number,rz:number,h:number) {
  const ring=(i:number,k:number,y:number):Point=>{
    const a=i*Math.PI/14;
    const curve=(n:number)=>Math.sign(n)*Math.abs(n)**.68;
    return [x+(rx+k)*curve(Math.cos(a)),y,z+(rz+k)*curve(Math.sin(a))];
  };
  for(let i=0;i<28;i++){
    const step=(radius:number,y:number,r:number,b:number,color:number)=>{
      wall.quad(ring(i,radius,y),ring(i+1,radius,y),ring(i+1,r,b),ring(i,r,b),color,
        b===y?1.22:.88-.21*Math.cos(i*Math.PI/14));
    };
    step(0,-.056,0,h-.142,0xb0a18f);
    step(-.02,h-.142,-.02,h-.104,0x564d4c);
    step(.041,h-.104,.041,h,0xcdbfa7);
    step(.041,h,-.3,h,0xdac9ae);
    const a=ring(i,-.296,h),b=ring(i+1,-.296,h);
    grass.wedge(a,b,[x,h,z]);
    if(i%4===0)p.rod(ring(i,.034,h+.003),ring(i,-.29,h+.003),.011,0x796c61,.011,4);
  }
}

function lantern(p:Paint,x:number,z:number) {
  const cast=0x365058;
  p.post(x,z,-.045,.31,.227,cast,.192);
  p.post(x,z,.31,.55,.186,cast,.107);
  p.post(x,z,.54,4.55,.097,cast,.06);
  for(const y of [.47,1.12,3.82,4.31])p.post(x,z,y,y+.084,.113,0x8b9581);
  for(const s of [-1,1]){
    const arm=(i:number):Point=>[x+s*(.45-.45*Math.cos(i*Math.PI/8)),4.13+.6*Math.sin(i*Math.PI/8),z];
    for(let i=0;i<8;i++)p.rod(arm(i),arm(i+1),.037,cast);
    const u=x+.9*s;
    p.post(u,z,3.844,4.15,.238,cast,.065);
    p.post(u,z,3.816,3.862,.322,0x839586);
    p.post(u,z,3.66,3.824,.079,0xffefc9,.194);
    p.post(u,z,3.608,3.67,0,0xffffdb,.083);
  }
  p.post(x,z,4.52,4.81,.076,cast,0);
}

function bin(p:Paint,x:number,z:number) {
  p.post(x,z,-.044,1.038,.311,teal,.354);
  for(const h of [.08,.78,.982])p.post(x,z,h,h+.042,.357,steel);
  p.post(x,z,1.025,1.07,.382,steel,.192);
  p.post(x,z,1.068,1.074,.192,0x1d2134,0);
  p.box(x,.58,z+.334,.352,.231,.02,cream);
}

// Use simpler crowns beyond the active courts. Multiple trunk and frond
// profiles keep the tree line uneven when looking down the promenade.
function fanPalm(p:Paint,x:number,z:number,h:number,lean:number) {
  const u=x+lean;
  p.rod([x,-.08,z],[u,h,z],.211,0x805f50,.131,6);
  p.post(u,z,h-.48,h+.13,.4,0x726448,.22);
  for(let i=0;i<13;i++){
    const a=i*2.4+x,c=Math.cos(a),s=Math.sin(a),k=i/13;
    const f=(t:number,o:number):Point=>[u+3.5*t*c+o*s,h+(2.9-2.24*k)*t-2.1*t*t,z+3.5*t*s-o*c];
    p.quad(f(0,0),f(.52,.47),f(1,0),f(.5,-.41),[0x376054,0x64804e,0x60754d,0x849954][i%4]);
  }
}

function endFans(root:Object3D,s:number,finish:CanvasTexture,turf:CanvasTexture,people:BeachPeople) {
  const bank=fanBank(root,'x',14.74*s);
  bank.name=s<0?'Recreation centre terraces':'Pickup terraces';
  const p=new Paint(),wall=new Concrete(finish),grass=new Turf(),shade=new Contact();
  const seats=(z:number,len:number,rx:number,n:number,offset:number)=>{
    const x=s*(15.32+rx);
    island(wall,grass,p,x,z,rx,len,.491);
    shade.spot(x+.31,z,rx*1.4,len*1.26);
    for(let j=0;j<n;j++){
      const a=z+(j-.5*(n-1))*.784;
      const u=15.21+rx*(1-Math.max(0,1-Math.abs((a-z)/len)**2.94)**.34);
      const k=offset+j,standing=(k+1)%4===0;
      const face=standing?'park-crowd':'stoop-seats';
      const cx=s*(u+(standing?.96:0));
      if(!standing&&j%4===1)people.add(bank,(j===1)===(s<0)?7:6,cx,a,1.24,s>0);
      else addFan(bank,face,(k*7+(s+1)*2)%10,cx,standing?.49:-.025,a,-s*Math.PI/2,
        (standing?1.733:1.226)+.072*Math.cos(k),.84,k%3===0);
      shade.spot(cx,a,.6,.54,standing?.51:-.023);
    }
  };
  seats(-2.795,1.74,1.13,3,s<0?1:4);
  seats(5.58,4.28,1.52,s<0?7:8,s<0?4:1);
  const treeZ=s<0?6.92:4.94;
  palm(p,17.49*s,.49,treeZ,s<0?9.3:7.35,s*.73);
  for(const [i,z] of [-3.37,-2.4,2.23,7.81,8.44].entries())
    agave(p,16.96*s,z,.49,.68+(i%3)*.143);
  lantern(p,18.54*s,-3.66);
  bin(p,18.68*s,2.66);
  for(const [j,z] of [-3.46,-2.8,-2.14,1.56,2.22,4.01,4.73,7.15,8.12].entries()){
    const face=j%3===2?addSilhouette:addFan;
    if(j%3===1)people.add(bank,j%4,s*19.82,z,1.77,s<0);
    else face(bank,j%2?'block-crowd':'park-crowd',(j*7+4+s)%10,(19.04+.46*Math.sin(j))*s,-.038,
      z,-s*Math.PI/2,1.72+.1*Math.sin(j),.82,j%2===0);
    shade.spot(19.13*s,z,.78,.41);
  }
  p.mount(bank,'End palms, lamps and waste bins');
  wall.mount(bank,'Curved end seat walls');
  grass.mount(bank,'Raised end lawns',turf);
  shade.finish(bank);
}

function seaside(root:Object3D,finish:CanvasTexture,turf:CanvasTexture,people:BeachPeople) {
  const bank=fanBank(root,'z',9.3);
  bank.name='Beach seating';
  const p=new Paint(),wall=new Concrete(finish),grass=new Turf(),shade=new Contact();
  for(const s of [-1,1]){
    island(wall,grass,p,s*8.61,11.93,6.09,2.26,.46);
    shade.spot(s*8.61,11.93,7.96,3.03);
    for(let i=0;i<11;i++){
      if((i+s)%5===0)continue;
      const x=s*(4.47+i*.831),z=9.61+.28*Math.abs(i/5-1)**3;
      if(i===1||i===8)people.add(bank,i===8?6:7,x,z,1.24,s>0);
      else addFan(bank,'stoop-seats',(i*3+1+s)%10,x,-.026,z,Math.PI,1.223+.093*Math.sin(i),.91,i%3===0);
      shade.spot(x,z,.53,.54);
    }
    for(const [j,a] of [3.91,4.73,5.31,7.13,7.89,10.12,10.94,11.81,13.25].entries()){
      addFan(bank,j%2?'block-crowd':'park-crowd',(j*7+3+s)%10,s*a,.464,10.94+.26*Math.cos(j),Math.PI,1.69+.142*Math.sin(j),.82,j%2===0);
      shade.spot(a*s,10.94,.73,.51,.47);
    }
    for(const [i,x] of [5.35,11.64,13.03].entries()){
      palm(p,s*x,.45,12.74-.25*i,[9.7,6.51,10.25][i]+s*.63,s*(i===1?-1.3:.92));
      agave(p,s*(x-.53),12.12,.46,.94);
      agave(p,s*(x+.55),12.47,.46,.69);
      shade.spot(x*s,12.63,1.92,1.46,.478);
    }
    lantern(p,s*2.35,13.23);
    bin(p,s*14.64,10.15);
  }
  for(let i=0;i<37;i++){
    const x=Math.sin(.47+i*1.42)*40,z=15.08+3.24*Math.abs(Math.sin(i*13));
    if(i%4===1)addFan(bank,'park-crowd',i%10,x,-.035,z,Math.PI,1.65+.16*Math.cos(i),.85);
    else people.add(bank,[0,1,2,3,5][i%5],x,z,1.76+.112*Math.cos(i),i%2===0);
    shade.spot(x+.21,z,.72,.51);
  }
  p.mount(bank,'Palm grove and bell lights');
  wall.mount(bank,'Beach steps');
  grass.mount(bank,'Beach seating lawns',turf);
  shade.finish(bank);
}

function gardens(root:Object3D,finish:CanvasTexture,turf:CanvasTexture) {
  const p=new Paint(),wall=new Concrete(finish),grass=new Turf(),shade=new Contact();
  const r=beachRandom(8315);
  // Break up the central vanishing point. A crosswalk opens onto another
  // pick-up game at one end, and a shaded recreation lawn at the other.
  const beds=[
    [27.96,-6.36,5.54,3.22],[41,-7.74,6.38,4.51],[-44,8.03,6.98,6.26],
    [76,2,7.2,10.43],[87,-4,2.6,9],[-95,2,8,11],
  ];
  for(const [j,[x,z,rx,rz]] of beds.entries()){
    island(wall,grass,p,x,z,rx,rz,.492);
    shade.spot(x,z,rx+2.3,rz+1.45);
    for(let i=0;i<8;i++){
      const a=x+rx*(r()-.5)*1.5,b=z+rz*(r()-.5);
      agave(p,a,b,.491,.72+.81*r());
      shade.spot(a+.22,b,1.5,.97,.501);
    }
    for(let i=-1;i<=1;i++){
      const a=x+i*.71*rx,b=z+(r()-.5)*rz;
      if(j<3&&i)palm(p,a,.49,b,6.8+r()*4.8,(r()-.5)*2.91);
      else fanPalm(p,a,b,7.5+r()*6.32,(r()-.5)*3.8);
      shade.spot(a,b,2.56,1.44,.508);
    }
    if(j<2)for(let i=0;i<8;i++){
      const a=x-3.41+i*.95,b=z+rz+.09;
      addFan(root,'stoop-seats',(i*3+j)%10,a,-.026,b,0,1.23,.76,i%2===0);
    }
  }
  for(const s of [-1,1]){
    for(let i=0;i<19;i++){
      const x=s*(24+i*6.41+3*r()),z=13.97+r()*1.46;
      if(i>3||s<0)fanPalm(p,x,z,7+r()*7.7,(r()-.5)*2.95);
      fanPalm(p,x,-15.67+r(),7.8+r()*6.96,(r()-.5)*3.24);
      if(i%2===0&&i<10)lantern(p,x,-16.83);
    }
    for(let i=0;i<13;i++){
      const x=s*(83+r()*46),z=r()*31-13;
      fanPalm(p,x,z,5.6+r()*7.1,(r()-.5)*4.4);
    }
    for(let i=0;i<11;i++){
      const x=i*7.8-39;
      if(Math.abs(x)<19)continue;
      lantern(p,x,s*18.28);
    }
  }
  wall.mount(root,'Garden seat walls');
  grass.mount(root,'Recreation lawns',turf);
  p.mount(root,'Promenade gardens and palms');
  shade.finish(root);
}

export function park(root:Object3D,finish:CanvasTexture,people:BeachPeople) {
  const turf=lawnMap();
  for(const s of [-1,1])endFans(root,s,finish,turf,people);
  seaside(root,finish,turf,people);
  gardens(root,finish,turf);
}
