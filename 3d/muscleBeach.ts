import type { Object3D } from 'three';
import { Paint, type Point, type Paper } from './platformMesh';
import { scenicMap } from './cinemaSquare';
import { addFan, fanBank, type Artwork } from './arenaFans';
import { palm } from './palmCove';

const steel=0x75829b, chrome=0xe0e2db, rubber=0x252636, shade=0x403c4d;
const plates=[0x1763bc,0xe7b233,0xcb3933,0x319472];

function bar(p:Paint,x:number,y:number,z:number,index:number,small=false){
  const size=small?.32:1;
  p.rod([x-size*1.27,y,z],[x+size*1.27,y,z],.032,chrome);
  for(const sign of [-1,1]){
    for(let i=0;i<(small?2:3);i++){
      const u=x+sign*(.75+.118*i)*size, v=u+sign*.105*size;
      const disk=(a:number,b:number,r:number,col:number,tip=r)=>p.rod([a,y,z],[b,y,z],r*size,col,tip*size,14);
      const color=small?rubber:plates[(i+index)%4];
      disk(u,v,.34,color);
      disk(v,v+sign*.014,.34,color,0);
      disk(u,u-sign*.014,.34,color,0);
      disk(v+sign*.015,v+sign*.02,.21,small?shade:color,0);
      disk(v+sign*.021,v+sign*.024,.095,steel,0);
    }
  }
}

function station(p:Paint,x:number,z:number,index:number){
  for(const s of [-1,1]){
    const u=x+s*.68;
    p.box(u,.12,z,.17,.15,2.5,steel);
    for(const w of [z-.76,z+.23]){
      p.box(u,1.44,w,.12,2.8,.12,index%2?0xd69831:steel);
      p.box(u,2.83,w,.13,.06,.13,rubber);
      p.box(u,.21,w,.17,.29,.18,rubber);
      for(let j=0;j<15;j++)p.box(u,.55+.14*j,w+.062,.032,.038,.009,rubber);
    }
    p.box(u,2.72,z-.26,.12,.15,1.14,rubber);
    p.box(u,1.37,z+.36,.15,.09,.3,rubber);
    p.rod([u,.16,z-1.17],[u,1.05,z-.76],.052,chrome);
    p.box(x,.29,z+.65*s,.12,.49,.12,steel);
    p.box(x,.12,z+.65*s,.7,.09,.13,rubber);
  }
  p.box(x,.56,z,.54,.16,1.85,rubber);
  p.box(x,.65,z,.48,.025,1.8,shade);
  p.rod([x-.7,2.72,z+.23],[x+.7,2.72,z+.23],.044,chrome);
  bar(p,x,1.5,z+.39,index);
}

function shadow(c:Paper,x:number,z:number,w:number,h:number,opacity=.58){
  c.save();c.translate(x,z);c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,'rgba(22,19,42,'+opacity+')');g.addColorStop(1,'rgba(22,19,42,0)');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}

// World-space sand and tidal shelf, with independent wave crests on each side.
function foreshore(root:Object3D){
  let seed=81;
  const r=()=> (seed=seed*16807%2147483647)/2147483647;
  const map=scenicMap(2048,2048,c=>{
    c.translate(1024,1024);c.scale(20.48,20.48);
    c.fillStyle='#eed09c';c.fillRect(-50,-50,100,100);
    for(let i=0;i<63000;i++){
      const x=r()*54-27,z=r()*48-24;
      c.fillStyle=i%3?'#88533726':'#fff4cd88';
      c.fillRect(x,z,.025+r()**3*.32,.02+r()*.06);
    }
    for(let i=0;i<4;i++){
      c.save();c.rotate(-i*Math.PI/2);
      const d=i%2?14.7:9.18, width=i%2?9:14.6;
      for(let j=-30;j<=30;j++){
        const x=j*.36,z=-d-6.86+Math.sin(.14*j)*.28+(j%2)*.12;
        c.fillStyle='#90684266';
        c.beginPath();c.ellipse(x,z,.12,.06,.12*Math.cos(j*.21),0,6.29);c.fill();
      }
      for(const s of [-1,1]){
        const x=s*(width+1.4),z=-d-6;
        shadow(c,x,z,1.48,.97,.8);shadow(c,x,z,.61,.5,.9);
        shadow(c,s*(width-.78),-d-3,1.34,1.14);
      }
      for(const x of [-width*.72,width*.68]){
        shadow(c,x+.26,-d-7.35,2.1,1.5,.78);
        shadow(c,x+1.18,-d-7.17,.65,1.15,.66);
      }
      c.restore();
    }
    for(const i of [0,1,3]){
      c.save();c.rotate(-i*Math.PI/2);
      const d=i?23.6:18.07;
      for(let j=-1024;j<1024;j++){
        const x=j/20.48;
        const depth=d+.29*Math.sin(.8*x+i)+.14*Math.sin(1.73*x)+r()*.09-.003*x*x;
        const surf=depth+Math.sin(x*.52)*.19+.12*r();
        for(const [dist,color] of [[depth-.55,'#d7af78'],[depth-.27,'#c9a16c'],[depth,'#e3f7e7'],[depth+.18+r()*.21,'#75ddd1'],[surf+1.18,'#4dcacb'],[surf+2,'#37bacb'],[surf+3.1,'#17a8cb'],[surf+5,'#118abb']] as const){
          c.fillStyle=color;c.fillRect(x,-50,1/20.48,50-dist);
        }
        c.fillStyle='#e6ffffb5';c.fillRect(x,-surf-1.15,r()*.25,.057+r()*.13);
      }
      for(let k=0;k<13000;k++){
        const x=r()*94-47;
        c.fillStyle=k%3?'#d8ffff61':'#006f9e4c';
        c.fillRect(x,-d-.71-r()*27,.13+r()**3*.97,.047+r()*.049);
      }
      c.restore();
    }
  });
  const ground=new Paint();
  ground.skin([-50,-.07,50],[50,-.07,50],[50,-.07,-50],[-50,-.07,-50],0,0,1,1);
  ground.mount(root,'Footprints and rippling tidal shallows',map);
}

function trainingDeck(root:Object3D,width:number,d:number,ends:boolean){
  const w=width*2;
  const map=scenicMap(1024,256,c=>{
    c.scale(1024/w,256/6.62);c.translate(width,6.51);
    c.fillStyle='#978882';c.fillRect(-width,-6.51,w,6.62);
    c.fillStyle='#60576466';
    for(let i=-width;i<width;i+=1.32)c.fillRect(i,-6.51,.017,6.62);
    for(let i=-6.51;i<0;i+=1.32)c.fillRect(-width,i,w,.022);
    const cast=(x:number,z:number,w:number,h:number,dx:number,dz:number)=>{
      c.fillStyle='#18182c59';c.beginPath();c.moveTo(x,z);c.lineTo(x+w,z+h);
      c.lineTo(x+w+dx,z+h+dz);c.lineTo(x+dx,z+dz);c.fill();
    };
    for(const x of [0,4]){
      shadow(c,x,-2.53,2.4,2.7);
      c.fillStyle='#3b384c';c.fillRect(x-1.72,-4.38,3.44,3.7);
      c.fillStyle='#c69870';c.fillRect(x-.78,-4.3,1.56,3.54);
      c.fillStyle='#88554791';
      for(let j=-3;j<=3;j++)c.fillRect(x+j*.2,-4.3,.013,3.54);
      shadow(c,x,-2.53,.69,1.76,.92);
      cast(x-.26,-3.46,.54,0,.27,2.06);
      for(const s of [-1,1]){
        shadow(c,x+s*.68,-2.53,.34,1.69,.96);
        for(const z of [-3.29,-2.3])cast(x+s*.68,z,.15,0,1.23,.77);
        shadow(c,x+s*.91+.57,-1.76,.52,.38,.62);
      }
      cast(x-.68+1.23,-1.53,1.36,0,.04,.09);
      cast(x-.61,-1.78,2.45,0,.03,.075);
    }
    for(const x of ends?[-4]:[-4,-7.6]){
      shadow(c,x,-1.93,2.35,1.03,.91);
      cast(x-1.55,-2.24,3.18,0,.65,1.06);
      for(const s of [-1,1])shadow(c,x+s*1.42,-1.93,.34,.84,.91);
    }
    if(!ends){
      for(const x of [6.4,8.6,10.8]){
        shadow(c,x,-3.3,.53,.53,.89);cast(x,-3.3,.18,0,1.48,.94);
      }
      cast(7.88,-2.36,4.4,0,0,.11);
      shadow(c,7.56,-1.43,1.82,.5);
    }
    for(const s of [-1,1]){
      const x=s*(width-.78);
      shadow(c,x,-3,1.54,1.23,.82);shadow(c,x,-3,.61,.62,.95);
      cast(x-.21,-3,.42,0,2.6,1.55);
      for(let j=0;j<3;j++)shadow(c,s*(width-1.3-j*.84),-.75-.22*Math.cos(j),.63,.34);
    }
    for(const x of [-2.23,2.08,ends?-5.5:5.87])shadow(c,x,-1.59,.59,.36);
    for(let x=-width;x<width;x+=1.8)cast(x,0,.1,0,.44,-.26);
  });
  const deck=new Paint();
  deck.skin([-width,0,-d+.11],[width,0,-d+.11],[width,0,-d-6.51],[-width,0,-d-6.51],0,0,1,1);
  deck.mount(root,'Sunlit rubber and oak platforms',map);
}

function parasol(p:Paint,x:number,z:number,color:number){
  p.post(x,z,-.09,2.53,.039,chrome);
  const edge=(i:number,r:number,y:number):Point=>[x+r*Math.cos(i*Math.PI/6),y,z+r*Math.sin(i*Math.PI/6)];
  for(let i=0;i<12;i++){
    const tint=i%2?0xfff2cb:color;
    p.quad(edge(i,0,2.48),edge(i+1,0,2.48),edge(i+1,1.4,1.92),edge(i,1.4,1.92),tint,1-.19*Math.sin(i*.52));
    p.quad(edge(i,1.4,1.92),edge(i+1,1.4,1.92),edge(i+1,1.4,1.76),edge(i,1.4,1.76),tint,.8);
  }
  for(const s of [-1,1]){
    const u=x+1.18+s*.33;
    p.rod([u,-.07,z-.48],[u,.42,z+.29],.035,chrome);
    p.rod([u,-.07,z+.37],[u,1,z-.54],.035,chrome);
  }
  for(let i=0;i<6;i++){
    const a=x+.85+.11*i;
    p.quad([a,1,z-.54],[a+.11,1,z-.54],[a+.11,.31,z+.07],[a,.31,z+.07],i%2?color:chrome);
  }
}

function rack(p:Paint,x:number,z:number){
  for(const s of [-1,1]){
    const u=x+s*1.42;
    p.rod([u,.05,z+.52],[u,1.57,z-.38],.086,steel);
    p.rod([u,.05,z-.45],[u,1.57,z-.38],.077,steel);
    p.box(u,.07,z,.2,.11,1.19,rubber);
  }
  for(let i=0;i<3;i++){
    const y=.36+.48*i,w=z+.34-i*.29;
    p.box(x,y,w,3.26,.1,.38,steel);
    for(let j=-1;j<=1;j++)bar(p,x+j*.96,y+.16,w,0,true);
  }
}

export function buildVenue(root:Object3D,art:Artwork){
  const sky=new Paint();
  // Only the distant pier and sky are painted.
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2, point=(x:number,y:number):Point=>
      [Math.cos(a)*x-Math.sin(a)*49,y,-49*Math.cos(a)-Math.sin(a)*x];
    // Keep the tower and painted palms outside the ocean horizon.
    for(const [l,r,u,v] of [[-49,-30,.535,.343],[-30,14,.343,.786],[14,24,.811,.912],[24,49,.585,.343]]){
      sky.skin(point(l,-.6),point(r,-.6),point(r,13),point(l,13),u,.005,v,.253);
    }
  }
  sky.mount(root,'Pacific and pleasure pier',art.get('musclebeach-backdrop'));
  foreshore(root);
  for(let i=0;i<4;i++){
    const ends=i%2===1, d=ends?14.7:9.18, width=ends?9:14.6;
    const bank=fanBank(root,ends?'x':'z',i<2?-d:d);
    bank.rotation.y=i*Math.PI/2;
    const p=new Paint();
    trainingDeck(bank,width,d,ends);
    parasol(p,-width*.72,-d-7.35,i%2?0x2888a6:0xe96043);
    parasol(p,width*.68,-d-7.35,i%2?0xea9142:0x317aaa);
    p.box(0,-.065,-d-3.2,width*2,.12,6.62,0x887d79);
    for(let x=-width;x<width;x+=1.8){
      p.post(x,-d,0,1.02,.048,steel);
      p.post(x,-d,.98,1.06,.06,chrome);
      p.box(x,.049,-d,.23,.076,.21,shade);
    }
    for(const y of [.14,.52,.95])p.rod([-width,y,-d],[width,y,-d],.029,chrome);
    for(let x=-width;x<width-.4;x+=.19){
      for(const s of [-1,1])p.rod([x,.14,-d],[x+s*.39,.95,-d],.006,steel,.006,3);
    }
    for(const s of [-1,1]){
      palm(p,s*(width-.78),-.07,-d-3,6.6+i*.56,-s*1.13);
      palm(p,s*(width+1.4),-.07,-d-6,9.1,s*.74);
      for(let j=0;j<3;j++){
        const x=s*(width-1.3-j*.84);
        addFan(bank,j===1?'park-crowd':'block-crowd',(3*i+j+(s>0?4:0))%10,x,0,-d-.75-.22*Math.cos(j),0,1.8+.08*j,.86,j===2);
      }
    }
    const z=-d-2.53;
    station(p,0,z,i);
    rack(p,-4,z+.6);
    station(p,4,z,i+1);
    if(!ends){
      rack(p,-7.6,z+.6);
      bar(p,7.5,.35,z+1,i+2);
      for(const x of [6.4,8.6,10.8]){
        p.post(x,z-.77,0,3.38,.093,0xf1a518);
        p.box(x,.1,z-.77,.34,.2,.34,rubber);
        if(x>7){
          p.rod([x,3.2,z-.77],[x-2.2,3.2,z-.77],.063,0xf8c431);
          for(const u of [x-.81,x-1.39]){
            p.post(u,z-.77,2.24,3.21,.026,rubber);
            const ring=(j:number):Point=>[u+.148*Math.cos(j*Math.PI/8),2.1+.148*Math.sin(j*Math.PI/8),z-.77];
            for(let j=0;j<16;j++)p.rod(ring(j),ring(j+1),.023,0xeab478);
          }
        }
      }
    }
    for(const x of [-2.23,2.08,ends?-5.5:5.87])addFan(bank,'park-crowd',(i+(x<0?2:6))%10,x,0,z+.94,0,1.92,.92,x<0);
    p.mount(bank,'Iron yard, rubber mats and chainlink');
  }
}
