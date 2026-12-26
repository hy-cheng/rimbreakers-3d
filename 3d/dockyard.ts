import {
  BackSide, CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, Object3D,
  PlaneGeometry, RepeatWrapping, SphereGeometry, SRGBColorSpace,
} from 'three';
import { addFan, fanBank } from './arenaFans';
import { Scenery } from './outdoorDetail';

const ink = 0x232036, red = 0xc73d32, blue = 0x315396, orange = 0xf58029;
const gold = 0xfdd102, light = 0xffefd0, steel = 0x68617b, rust = 0x8d3835;
const tau = 2 * Math.PI;
type Random = () => number;

function sheet(w:number, h:number, draw:(ctx:CanvasRenderingContext2D)=>void) {
  const canvas = document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  draw(canvas.getContext('2d')!);
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

// The horizon faces the transfer berth. Broken horizontal brush marks carry
// the same light down to water level even under the high sideline camera.
function seascape(root:Object3D, random:Random) {
  const sky=sheet(4096,2048,c=>{
    const wash=c.createLinearGradient(0,620,0,1040);
    ['#503978','#9a5489','#de6991','#ff947a','#ffbe69'].forEach((color,i)=>wash.addColorStop(i/4,color));
    c.fillStyle=wash; c.fillRect(0,0,4096,2048);
    const glow=c.createRadialGradient(1055,1002,15,1055,1002,350);
    glow.addColorStop(0,'#fff2b7'); glow.addColorStop(.23,'#ffae57'); glow.addColorStop(1,'#ff805500');
    c.fillStyle=glow; c.fillRect(690,640,720,720);
    for(let i=0;i<490;i++){
      const x=random()*4096,y=560+random()*448,r=3+random()*(1024-y)*.105;
      for(let j=0;j<15;j++){
        const u=x+j*r*.67,v=y+Math.sin(j*.5)*r*.25,a=r*(.2+random());
        for(const k of [1,0]){
          c.fillStyle=k?'#ffb074aa':y<800?'#87508a':'#d36a85';
          c.beginPath(); c.ellipse(u,v+k*a*.21,a*1.7,a*.62,0,0,tau); c.fill();
        }
      }
    }
    c.fillStyle='#fff9cc'; c.beginPath(); c.arc(1055,995,21,0,tau); c.fill();
    for(const k of [0,1]){
      c.fillStyle=k?'#70476d':'#b76376'; c.beginPath(); c.moveTo(0,1100);
      for(let x=0;x<=4140;x+=22)c.lineTo(x,1017+k*9-12*Math.sin(x*.025)-random()*10);
      c.lineTo(4140,1100); c.fill();
    }
  });
  const dome=new Mesh(new SphereGeometry(162,96,48),new MeshBasicMaterial({map:sky,side:BackSide}));
  dome.rotation.y=Math.PI;
  root.add(dome);
  const sea=sheet(2048,2048,c=>{
    const g=c.createLinearGradient(0,0,0,2048);
    ['#ff9779','#ab6683','#484577','#453662'].forEach((t,i)=>g.addColorStop(i/3,t));
    c.fillStyle=g; c.fillRect(0,0,2048,2048);
    for(let i=0;i<37000;i++){
      const x=random()*2048,y=random()*2048;
      const sparkle=Math.abs(x-1055)<random()**2*(48+y*.1) && y<950;
      c.fillStyle=sparkle?(i%2?'#fff8cb':'#ffb159'):['#ed879976','#342f6166','#fbbe9e85','#46376a99'][i%4];
      c.fillRect(x,y,2+random()*32,1+random()*3);
    }
  });
  const water=new Mesh(new PlaneGeometry(246,246),new MeshBasicMaterial({map:sea}));
  water.rotation.x=-Math.PI/2; water.position.y=-1.15; root.add(water);
}

function yard(group:Group) {
  return new Scenery(group,{value:0},0xf09281,`
    if (lit < .5) {
      float rim = max(dot(n,normalize(vec3(.85,.45,-.44))),0.);
      surface *= vec3(1.06,.88,.94);
      surface += vec3(.23,.068,.018)*rim*rim;
      surface *= .68+.32*smoothstep(0.,1.2,p.y);
    }
  `);
}

function freight(s:Scenery,x:number,y:number,z:number,color:number,door=false) {
  // z is the court-facing lip. Short ends have two locking bars per door.
  const w=door?2.44:6.08,d=door?6.08:2.44;
  const body=y+1.29,back=z-d;
  s.put(x,body,z-d/2,w,2.56,d,color);
  for(const sign of [-1,1]){
    const u=x+sign*(w/2-.065);
    s.put(u,body,z,.14,2.55,.13,color);
    for(const v of [y+.084,y+2.5]){
      s.put(u,v,z+.033,.17,.15,.13,ink);
      s.put(u,v,z+.102,.071,.053,.01,steel);
    }
    if(door){
      const e=x+sign*.59;
      for(let i=0;i<5;i++)s.put(e,y+.38+i*.46,z+.02,1.02,.33,.065,color);
      for(const a of [-.31,.31]){
        s.put(e+a,body,z+.093,.041,2.29,.056,0xa49a98);
        for(const v of [.27,.76,1.76,2.29])s.put(e+a,y+v,z+.13,.092,.07,.055,ink);
        s.put(e+a-sign*.1,y+.69,z+.14,.24,.045,.04,steel);
      }
      for(let i=0;i<23;i++)s.put(x+sign*w/2,body,back+.17+i*.26,.09,2.34,.117,color);
    } else {
      for(let i=0;i<4;i++)s.put(u+sign*.09,body,z-.42-i*.54,.052,2.29,.047,steel);
    }
  }
  if(!door)for(let i=0;i<23;i++){
    const a=x-2.85+i*.258;
    s.put(a,body,z+.026,.127,2.34,.093,color);
    s.put(a+.06,body,z+.075,.014,2.29,.008,0xffaf79);
    s.put(a,y+2.57,z-1.21,.132,.048,2.32,color);
    const h=s.random()**4*.55;
    if(h>.06)s.put(a-.053,y+2.44-h/2,z+.078,.022,h,.011,rust);
  }
  for(const v of [y+.075,y+2.49]){
    s.put(x,v,z+.04,w-.28,.13,.12,color);
    s.put(x,v+.064,z+.102,w-.32,.022,.01,0xffae70);
    s.put(x,v-.075,z+.089,w-.32,.034,.02,ink);
  }
  const label=x+w/2-(door?.54:.68);
  for(let j=0;j<4;j++)s.put(label,y+2.16-.071*j,z+.111,j===0?.34:.19,.029,.01,light);
  s.put(label,y+1.36,z+.11,.22,.16,.02,gold);
  s.put(label,y+1.36,z+.13,.17,.039,.01,ink);
}

function tier(group:Group,s:Scenery,x:number,z:number,colors:number[],seats:number,door=false){
  colors.forEach((c,i)=>freight(s,x,i*2.58,z,c,door));
  const top=colors.length*2.58;
  for(let i=0;i<seats;i++){
    const u=x+(i-(seats-1)/2)*.81;
    s.put(u,top+.023,z-.17,.63,.035,.43,ink);
    addFan(group,i%2?'stoop-seats':'curbside',Math.floor(s.random()*10),
      u,top-.49,z+.126,0,1.39+s.random()*.08,.98,i%3===0,0xffe4d9);
  }
}

function gantry(s:Scenery) {
  // The entire hoist travels on the separate quay, beyond the public rail.
  const z=-21.7, beam=11.25;
  for(const side of [-1,1]){
    const x=side*11.6+3;
    for(const t of [-1,1]){
      const a=z+t*1.78;
      s.put(x,.47,a,1.75,.9,1.42,rust);
      s.put(x,.97,a,1.48,.18,1.25,orange);
      s.beam(x,1,a,x-side*.87,beam,z+t*.51,.77,red);
      s.beam(x-.36*side,1,a+.37,x-side*1.23,beam,z+t*.51+.37,.067,orange);
      for(const v of [-.54,.54])s.put(x+v,.23,a,.48,.55,1.54,ink);
    }
    s.put(x,1.24,z,.94,.56,4.74,rust);
    s.put(x-.88*side,beam,z,1.45,1.68,2.44,red);
    s.beam(x-.55*side,7.55,z,x-side*3.94,beam,z,.35,rust);
  }
  s.put(3,beam,z,25.5,1.37,1.66,red);
  for(const t of [-1,1]){
    s.put(3,beam+t*.69,z,25.8,.14,1.96,rust);
    s.put(3,beam+t*.64,z+.985,25.7,.06,.045,orange);
    for(let j=0;j<2;j++)s.put(3,beam+1.18+.37*j,z+t*.88,25.7,.045,.044,ink);
    for(let j=0;j<=26;j++){
      const x=3+(j-13)*.98;
      s.put(x,beam+1.15,z+t*.88,.046,.87,.046,ink);
      s.put(x,beam,z+t*.86,.078,1.23,.12,rust);
      if(j%5===2){
        s.put(x,beam-.41,z+t*.99,.49,.36,.28,ink);
        s.put(x,beam-.47,z+t*1.14,.35,.17,.055,light);
      }
    }
  }
  for(let j=0;j<4;j++){
    const y=1.7+j*2.15,a=j%2?13.3:10.97,b=j%2?10.97:13.3;
    s.put(a,y,z,1.15,.11,1.25,ink);
    s.beam(a,y,z,b,y+2.15,z,.19,rust);
    s.beam(a,y+.78,z+.42,b,y+2.93,z+.42,.047,ink);
    for(let k=0;k<10;k++)s.put(a+(b-a)*k/10,y+.215*k,z,.31,.061,.89,steel);
  }
  s.put(9.7,9.62,z,2,1.88,1.87,orange);
  s.put(9.7,9.82,z+.95,1.77,1.13,.06,0x383855);
  for(let i=-1;i<=1;i++)s.put(9.7+i*.5,9.82,z+1,.054,1.13,.06,steel);
  s.put(9.7,8.65,z,2.33,.14,2.13,ink);
  const x=4.5;
  s.put(x,10.37,z,3.58,.54,2.13,ink);
  for(const t of [-1,1])for(const k of [-1,1]){
    s.put(x+t*1.29,9.89,z+k*.75,.055,1.17,.055,ink);
    s.beam(x+t*1.29,9.34,z+k*.75,x+t*2.74,8.87,z+k, .08,ink);
  }
  s.put(x,8.81,z,6.18,.24,2.53,orange);
  for(let i=0;i<19;i++)s.beam(x-3+i*.32,8.7,z+1.28,x-2.85+i*.32,8.91,z+1.28,.096,ink);
  freight(s,x,6.09,z+1.22,blue);
}

// A stepped superstructure, raked bow, pilot house, radar and antennae.
function vessel(s:Scenery,x:number,z:number,tug:boolean){
  const k=tug?.38:1;
  const box=(u:number,v:number,w:number,h:number,d:number,c:number,offset=0)=>
    s.put(x+k*u,-1.13+k*v,z+k*offset,w*k,h*k,d*k,c);
  for(let i=0;i<6;i++)box(-i*.26,.32+i*.61,29+i*.79,.65,7+i*.18,i===0?red:ink);
  box(-1.52,3.65,33,.16,8.12,light);
  const bridge=tug?-4:8;
  if(!tug)for(let i=0;i<5;i++)for(let j=0;j<(i===1?2:3);j++){
    box(-15+i*4.37,4.38+j*1.44,4.3,1.36,6.9,[red,blue,orange,rust][(i*3+j)%4]);
    for(let r=0;r<9;r++)box(-16.85+i*4.37+r*.46,4.38+j*1.44,.1,1.32,.08,ink,3.46);
  }
  box(bridge,6.39,5,5.57,5.4,0xffceb1);
  box(bridge,9.6,6.3,1.71,6.55,light);
  box(bridge,10.53,6.67,.2,6.82,ink);
  for(let i=-3;i<=3;i++){
    box(bridge+i*.83,9.75,.65,.89,6.64,ink);
    if(i%2===0)box(bridge+i*.61,7.51,.43,.53,5.5,ink);
  }
  box(bridge,12.35,.18,4,.18,ink);
  box(bridge,12.6,3.24,.16,.16,ink);
  box(bridge,14.38,.25,.25,.25,light);
  box(bridge+4,6.5,1.85,5.7,2.55,rust);
  box(bridge+4,9.39,1.92,.76,2.65,ink);
  for(let i=0;i<13;i++)box(-15+i*2.28,2.94,.41,.28,.15,i%3?steel:light,3.99);
  for(let i=0;i<24;i++)box(15+s.random()*9,.15,1+s.random()*6,.06,.23,light,s.random()*7-3.5);
}

function port(s:Scenery) {
  gantry(s);
  vessel(s,28,-59,false);
  vessel(s,9,-33,true);
  for(const sign of [-1,1]){
    s.put(sign*11.6+3,.009,-21, .18,.046,5.8,steel);
    s.put(sign*46,0,-65,54,1.7,8,steel);
    for(let i=0;i<4;i++){
      const x=sign*(24+i*12),z=-64-i%2*2;
      for(const a of [-1,1]){
        s.put(x+a*2.2,6,z,.58,12,.71,steel);
        s.beam(x+a*2.2,3,z,x-a*2.2,9,z,.23,steel);
        s.beam(x+a*1.7,12,z,x-sign*3.4,20,z,.14,ink);
      }
      s.put(x,11,z,10,1.53,3.2,steel);
      s.beam(x,11,z,x-sign*8,18,z,.43,steel);
      s.beam(x-sign*3.4,20,z,x-sign*8,18,z,.13,ink);
      s.put(x-sign*8,13,z,.07,10,.07,ink);
    }
  }
}

function lights(s:Scenery,x:number,z:number) {
  s.put(x,3.53,z,.15,7.1,.15,ink,'round');
  s.put(x,.41,z,.38,.82,.38,steel);
  s.put(x,6.78,z,1.64,.17,.27,steel);
  for(const i of [-1,0,1])for(const j of [0,1]){
    const a=x+i*.47,y=7.07+j*.43;
    s.put(a,y,z,.45,.41,.35,ink);
    s.put(a,y,z+.19,.38,.34,.07,orange);
    s.put(a,y,z+.24,.319,.277,.04,0xfff9df);
  }
}

function perimeter(group:Group,s:Scenery,half:number,random:Random) {
  const count=Math.round(half/1.11);
  const wire=sheet(128,128,c=>{
    c.strokeStyle='#211c34bf'; c.lineWidth=5;
    c.beginPath(); c.moveTo(0,0); c.lineTo(128,128); c.moveTo(0,128); c.lineTo(128,0); c.stroke();
  });
  wire.wrapS=wire.wrapT=RepeatWrapping;
  wire.repeat.set(half*10,11);
  const mesh=new Mesh(new PlaneGeometry(2*half,2.1),
    new MeshBasicMaterial({map:wire,transparent:true,depthWrite:false,side:DoubleSide}));
  mesh.position.y=1.1;
  group.add(mesh);
  for(let i=0;i<=count;i++){
    const x=half*(2*i/count-1);
    s.put(x,1.104,0,.087,2.21,.087,ink);
    s.put(x,2.19,0,.118,.086,.118,steel);
    s.put(x,2.23,0,.083,.027,.083,light);
    s.put(x,.11,0,.199,.222,.2,ink);
  }
  for(const y of [.068,2.139]){
    s.put(0,y,0,2*half,.082,.08,ink);
    s.put(0,y+.047,0,2*half,.012,.081,0xffb584);
  }
  for(let row=0;row<2;row++){
    const n=Math.floor(half*2/(row?.81:.68));
    for(let i=0;i<n;i++){
      const x=(2*(i+.5)/n-1)*(half-.26)+(random()-.5)*.15;
      const id=(i*3+row*7)%10;
      const cheering=(i+row)%3!==0;
      const h=(cheering&&[0,4,6,8].includes(id)?2.01:1.69)+random()*.18;
      addFan(group,cheering?'block-crowd':'park-crowd',id,x,0,-.43-row*.62-random()*.15,
        0,h,row?.65:.91,random()>.5,0xffe6db);
    }
  }
  s.put(0,-.013,-.87,half*2,.006,1.72,0x352c44);
  for(let i=-Math.floor(half);i<=half;i++)s.put(i,-.007,-1.81,.55,.009,.12,gold);
}

export function buildVenue(root:Object3D):void {
  let seed=4309;
  const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  seascape(root,random);
  const dock=new Group();
  root.add(dock);
  const ground=yard(dock);
  ground.put(0,-.63,-1,48,1.22,46,0x796373);
  for(let x=-22;x<=22;x+=4)ground.put(x,-.019,-1,.031,.005,46,ink);
  for(let z=-23;z<22;z+=4)ground.put(0,-.019,z,48,.005,.031,ink);
  ground.finish();

  const berth=fanBank(root,'z',-18);
  const portWorks=yard(berth);
  port(portWorks);
  portWorks.finish();
  for(const sign of [-1,1]){
    for(const end of [false,true]){
      const distance=end?14.6:9.05;
      const group=fanBank(root,end?'x':'z',sign*distance);
      group.position.set(end?sign*distance:0,0,end?0:sign*distance);
      group.rotation.y=end?-sign*Math.PI/2:sign>0?Math.PI:0;
      const s=yard(group);
      perimeter(group,s,end?9.05:14.6,random);
      if(end){
        for(const k of [-1,1]){
          tier(group,s,k*6.15,-2.64,k===sign?[blue,orange,red]:[red,blue],4);
          tier(group,s,k*7.45,-5.13,[red,blue,orange,blue],0);
          tier(group,s,k*4.29,-5.17,[blue,red,orange],2,true);
          lights(s,k*8.34,-2.14);
        }
        tier(group,s,-1.51,-3.42,[sign===1?orange:blue],3,true);
        const tug=new Group();
        tug.position.set(0,0,-21);
        tug.rotation.y=sign*.27;
        group.add(tug);
        const boat=yard(tug);
        vessel(boat,0,0,true);
        vessel(boat,sign*12,-32,false);
        boat.finish();
      }else{
        tier(group,s,-11.35,-2.58,[blue,orange],4);
        tier(group,s,-11.37,-5.1,[orange,red,blue],0);
        tier(group,s,-7,-2.61,[red,blue],2,true);
        tier(group,s,-2.66,-2.63,[red],4);
        tier(group,s,12.91,-2.62,[orange,blue],2,true);
        tier(group,s,9.79,-5.44,[red],3,true);
        if(sign>0){
          tier(group,s,5.42,-2.57,[blue,red],5);
          tier(group,s,1.53,-5.21,[orange,blue,red],0);
          tier(group,s,-4.65,-5.21,[blue,red],0);
        }
        for(const k of [-1,1])lights(s,k*13.43,-1.93);
      }
      s.put(0,.57,-8.99,2*(end?9:14.5),.073,.084,ink);
      for(let i=end?-9:-14;i<=(end?9:14);i+=2){
        s.put(i,.34,-8.99,.17,.69,.18,ink);
        s.put(i,.66,-8.99,.19,.12,.2,orange);
      }
      s.finish();
    }
  }
}
