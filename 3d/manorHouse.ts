import { RepeatWrapping, type Object3D, type Texture } from 'three';
import { Paint, type Point, type Rand } from './platformMesh';
import { scenicMap } from './scenicMap';
import { Garden, cap, iron, slate, stone } from './manorGarden';

const wood=0x392d44, lilac=0x797496, trim=0xada1b7, porch=0x514860;
const entry=-1.65, deck=.51, front=-20.85;

function shingles(rand:Rand) {
  const map=scenicMap(256,256,c=>{
    c.fillStyle='#1e213e';c.fillRect(0,0,256,256);
    for(let row=-1;row<=12;row++) for(let j=-1;j<=10;j++){
      const x=(j+(row%2)*.5)*25.6,y=row*256/12;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+25.6,y);
      c.lineTo(x+25.6,y+16);c.quadraticCurveTo(x+12.8,y+35,x,y+16);c.closePath();
      c.fillStyle=['#263054','#333864','#333558','#283354','#39436c'][Math.floor(rand()*5)];
      c.fill();c.strokeStyle='#101733';c.lineWidth=1.7;c.stroke();
      c.fillStyle='#889dd957';c.fillRect(x+4,y+10,3,7);
    }
  });
  map.wrapS=map.wrapT=RepeatWrapping;
  return map;
}

// Only individual panes and the two door leaves sample the original
// illustration. Every reveal, post, projecting bay, eave and roof casts its
// own silhouette as the camera passes the corner.
export function manorHouse(bank:Object3D,garden:Garden,art:Texture,rand:Rand){
  const p=new Paint(),glass=new Paint(),roof=new Paint();
  const beam=(a:Point,b:Point,r:number,color:number)=>p.rod(a,b,r,color,r,5);
  const molding=(x:number,y:number,z:number,w:number,h:number,d:number)=>{
    p.box(x,y,z,w,h,d,porch);
    p.box(x,y+h*.44,z,w+.082,.052,d+.064,lilac);
    p.box(x,y-h*.47,z,w+.031,.035,d+.02,iron);
  };

  function window(x:number,y:number,z:number,w:number,h:number,light:number,curtain:boolean) {
    p.box(x,y+h*.5,z,w+.22,h+.27,.22,iron);
    const l=x-w/2,r=x+w/2,t=y+h,b=z+.127;
    const uv=curtain?[.269,.354,.292,.486]:[.343,.408,.359,.49];
    glass.skin([l,y,b],[r,y,b],[r,t,b],[l,t,b],uv[0],uv[1],uv[2],uv[3],light);
    for(const u of [l-.054,r+.054]){
      p.box(u,y+h*.5,z+.133,.086,h+.105,.14,lilac);
      p.box(u,y+h*.5,z+.212,.026,h,.028,trim);
      beam([u,t-.16,b],[x,t+.43,b],.065,stone);
    }
    p.box(x,y+h*.41,b+.02,.036,h*.84,.04,wood);
    p.box(x,t-.33,b+.026,w,.043,.052,wood);
    molding(x,y-.09,z+.092,w+.43,.12,.43);
  }

  function gable(x:number,y:number,z:number,w:number,h:number,back:number){
    const peak:Point=[x,y+h,z];
    p.quad([x-w,y,z],[x+w,y,z],peak,peak,0x302e4b);
    for(const s of [-1,1]){
      const u=x+s*w;
      roof.skin([u,y,z+.17],[u,y,back],[x,y+h,back],[x,y+h,z+.17],
        0,0,(z-back)/3,Math.hypot(w,h)/3,s===1?.65:1.37);
      for(const [overhang,k,col] of [[.21,.116,lilac],[.066,.084,porch],[.285,.035,trim]]){
        beam([u,y+overhang,z+.23],[x,y+h+overhang,z+.23],k,col);
      }
      for(let i=1;i<=7;i++){
        const t=i/8,a=x+s*w*t,b=y+h*(1-t);
        beam([a,b,z+.16],[a,b-.27,z+.16],.04,stone);
        beam([a,b-.27,z+.16],[a+s*w/8,b-h/8,z+.16],.032,lilac);
      }
      beam([x,y+h*.64,z+.12],[x+s*w*.56,y+h*.23,z+.12],.059,stone);
    }
    p.post(x,z+.21,y+h-.31,y+h+.82,.078,trim,.013);
  }

  // A twelve-sided oriel projects past both levels of the veranda. Keep a
  // dark return on its back faces and reveal the lit curtains on the turn.
  function turret(x:number,z:number,r:number,top:number){
    const point=(i:number,y:number,radius:number):Point=>{
      const a=(i+.5)*Math.PI/6;
      return [x+radius*Math.sin(a),y,z+radius*Math.cos(a)];
    };
    p.rod([x,-.72,z],[x,4.78,z],r*.94,0x383348,r*.94,12);
    p.rod([x,4.78,z],[x,top,z],r*.8,0x383348,r*.8,12);
    for(const [y,k,b] of [[.23,1.04,.33],[.72,1.065,.12],[4.52,1.07,.23],
      [4.74,1.11,.18],[5.94,.92,.23],[top-.33,.92,.19],[top,.976,.21]]){
      p.rod([x,y-b,z],[x,y,z],r*k,stone,r*k+.052,12);
      p.rod([x,y,z],[x,y+.046,z],r*k+.084,trim,r*k+.08,12);
    }
    for(let i=-6;i<6;i++){
      for(const [low,high,a,b] of [[4.75,5.94,1.12,.84],[top,top+r*2.34,1.03,.02]]){
        roof.skin(point(i,low,r*a),point(i+1,low,r*a),point(i+1,high,r*b),point(i,high,r*b),
          0,0,.46,(high-low)/2.8,1+.48*Math.cos(i*.53));
      }
      if(i < -4 || i>2)continue;
      for(const [low,high,k] of [[.83,4.38,1],[6.15,top-.48,.86]]){
        const t=r*k;
        const [u,v]=i===-1?[.269,.292]:i<0?[.248,.264]:[.296,.311];
        glass.skin(point(i,low,t),point(i+1,low,t),point(i+1,high,t),point(i,high,t),
          u,.354,v,.485,Math.abs(i+1)>2?.35:.69+rand()*.47);
        beam(point(i,low-.15,t+.04),point(i,high+.13,t+.04),.098,lilac);
        beam(point(i,low,t+.119),point(i,high,t+.119),.031,trim);
        for(const v of [low+.94,high-.69])beam(point(i,v,t+.054),point(i+1,v,t+.054),.032,wood);
      }
    }
    p.post(x,z,top+r*2.22,top+r*2.34+.85,.112,iron,.008);
  }

  // Recessed wings, high continuous ridge, cross gables and chimneys.
  p.box(-1,4.15,-25.5,22,9.62,9.23,0x36334c);
  for(let i=0;i<31;i++)p.box(-1,.73+i*.255,front,22,.034,.095,0x554965);
  for(const y of [deck,4.73,5.18,8.67]) molding(-1,y,-25.46,22.4,.26,9.84);
  for(const s of [-1,1]){
    const z=-25.52+s*5.17;
    roof.skin([-12.54,8.73,z],[10.54,8.73,z],[10.54,13.31,-25.52],[-12.54,13.31,-25.52],
      0,0,7.7,2.3,s===1?1.2:.54);
    p.box(-1+s*7.34,11.72,-25.85,.91,4.33,1.12,0x4c435a);
    molding(-1+s*7.34,13.9,-25.85,1.2,.31,1.33);
    for(const dz of [-.31,.31])p.post(-1+s*7.34,-25.85+dz,14.04,14.61,.186,slate);
  }
  for(const x of [-10.2,-6.9,-4.36,1.13,3.64,6.04,8.61]){
    window(x,.97,front,1.24,3.05,.52+rand()*.59,x>2);
    window(x,5.75,front,1.29,2.26,.19+rand()*.66,x<0);
  }
  for(const [x,w,h] of [[-8.16,2.3,3.23],[entry,3.19,4.73],[5.73,2.18,3.16]]){
    gable(x,8.48,-19.92,w,h,-25.52);
    window(x,8.66,-19.91,1.18,h*.53,.63,true);
  }

  // Deep deck and carved brackets, stepped out towards the court.
  p.box(-.58,-.14,-19.23,23.58,1.08,5.41,0x28283f);
  for(let row=0;row<3;row++)for(let i=0;i<30;i++){
    const x=-11.97+i*.765+row%2*.38;
    if(Math.abs(x-entry)<2.11)continue;
    p.box(x,-.24+row*.218,-16.5,.748,.2,.089,[0x36364e,0x414058,0x35344f][(i*7+row)%3]);
  }
  molding(-.58,.39,-19.22,23.83,.21,5.56);
  garden.path(-.58,-19.16,23.54,5.41,deck,deck,.55);
  roof.skin([-12.73,4.59,-15.96],[11.63,4.59,-15.96],[10.61,5.69,-21.08],[-12.55,5.69,-21.08],
    0,0,8.12,1.75,.87);
  molding(-.55,4.49,-16.06,24.45,.23,.35);
  const columns=[-12.04,-10.12,-5.5,-3.79,.49,2.88,5.26,7.73,10.77];
  for(const x of columns) {
    const z=-16.71;
    p.post(x,z,deck,4.49,.14,lilac,.088);
    for(const [y,k] of [[.7,.34],[.98,.2],[1.46,.135],[3.78,.112],[4.24,.18],[4.41,.32]]){
      molding(x,y,z,k+.16,.135,k+.16);
    }
    for(const s of [-1,1]){
      beam([x,3.58,z],[x+s*.79,4.43,z],.063,lilac);
      beam([x,3.94,z],[x+s*.8,4.43,z],.046,trim);
    }
    if(x===-5.5||x===5.26||x===10.77)for(let j=0;j<12;j++){
      garden.foliage.spray(x+.2*Math.cos(j),.8+j*.34,z+.19,.35+rand()*.29,.43,rand(),.14,1.13);
    }
  }
  for(let i=1;i<columns.length;i++){
    const u=columns[i-1],v=columns[i],w=v-u;
    if(w>3.3)continue;
    for(const y of [.68,1.49])molding((u+v)/2,y,-16.7,w,.096,.15);
    for(let j=1;j<w/.24;j++)p.post(u+j*.24,-16.7,.7,1.48,.047,stone,.058);
  }
  turret(-7.78,-18.63,2.36,9.4);
  // The return bay is shallower and has no spire.
  p.box(6.68,2.43,-20.05,3.32,3.96,1.68,wood);
  for(const x of [5.71,6.68,7.65])window(x,.94,-19.178,.72,3.12,x===6.68?.87:.52,x===6.68);
  molding(6.68,4.37,-19.9,3.72,.16,2.04);

  // Keep the passage behind the porch open. The door sits almost four
  // metres back from the first post and the deck meets a real flight of steps.
  const gate=-19.77;
  p.box(entry,2.64,gate-.61,3.81,4.31,1.22,0x282039);
  gable(entry,4.39,-15.9,2.52,2.75,-21.12);
  for(const s of [-1,1]){
    const edge=entry+s*1.28;
    glass.skin([entry,deck,gate+.056],[edge,deck,gate+.03],[edge,4.26,gate+.03],[entry,4.26,gate+.056],
      .423,.392,.423+s*.027,.514,1.2);
    const leaf=entry+s*.495;
    p.box(leaf,deck+.42,gate+.063,.78,.68,.067,0x352536);
    p.box(leaf,deck+.42,gate+.101,.59,.53,.022,0x523747);
    p.box(entry+s*.116,deck+1.17,gate+.1,.046,.32,.071,0xd8a75f);
    const x=entry+s*1.39;
    p.post(x,gate+.14,deck,3.31,.128,stone);
    beam([x,3.26,gate+.14],[entry,4.48,gate+.14],.124,stone);
    garden.lamp(entry+s*1.74,deck,gate+.81,1.39,false,false);
  }
  for(let i=0;i<6;i++){
    const z=-13.67-i*.502,h=deck-(5-i)*.151;
    p.box(entry,h-.54,z,4.19,1.03,.512,slate);
    p.box(entry,h-.032,z,4.26,.064,.511,stone);
    garden.path(entry,z,4.24,.496,h+.008,h+.008,1.49);
    p.box(entry,h-.02,z+.247,4.26,.036,.03,cap);
    p.box(entry,h-.076,z+.262,4.25,.035,.024,iron);
  }
  for(const s of [-1,1]){
    const x=entry+2.17*s;
    beam([x,.54,-13.5],[x,1.45,-16.51],.092,cap);
    beam([x,-.15,-13.5],[x,.76,-16.51],.068,stone);
    for(let j=0;j<10;j++){
      const y=j*.092,z=-13.52-j*.304;
      p.post(x,z,-.35+y,.54+y,.043,stone);
      p.post(x,z,.27+y,.41+y,.088,lilac,.04);
    }
    garden.lamp(x,-.37,-13.54,.98,true,false);
  }
  garden.pool(entry,deck,-18.8,3.81,2.84,.63);
  for(const x of [-4.48,1.14,3.67,6.68,8.97]){
    garden.pool(x,deck,-19.04,1.69,2.91,.43);
    garden.pool(x,-.37,-16.31,1.98,2.65,.41);
  }
  garden.pool(-7.72,-.37,-15.75,4.34,3.46,.74);
  garden.shadow(entry,deck,-19.69,6.6,.59);
  p.mount(bank,'Moonveil Manor veranda and carved gables');
  glass.mount(bank,'Moonveil door and oriel glass',art);
  roof.mount(bank,'Moonveil slate roofs',shingles(rand));
}
