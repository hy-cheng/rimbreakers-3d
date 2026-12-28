import { Group, Mesh, PlaneGeometry, type Object3D } from 'three';
import { Paint, type Point, type Rand } from './platformMesh';
import { addFan, fanBank, type Artwork } from './arenaFans';
import { foliage, summerLeaves } from './summerLeaves';
import { chainLink } from './chainLink';
import { scenicMap } from './scenicMap';
import { Concrete, dryConcrete } from './coastConcrete';

const blue=0x283345, ivory=0xffebc2, rail=0x736861, gold=0xffad20;

function bay(root:Object3D,roll:Rand){
  const mural=scenicMap(4096,768,c=>{
    const sky=c.createLinearGradient(0,0,0,768);
    const colors=['#618bca','#ebc6ad','#ffdfa2','#d5c4b5','#7186a6'];
    [0,.55,.735,.74,1].forEach((n,i)=>sky.addColorStop(n,colors[i]));
    c.fillStyle=sky;c.fillRect(0,0,4096,768);
    for(let i=0;i<200;i++){
      const x=roll()*4096,y=roll()*465+30;
      for(let j=0;j<30;j++){
        c.fillStyle='#fff2d637';
        c.beginPath();c.ellipse(x+roll()*140,y+roll()*18,roll()*41,roll()*11,0,0,6.29);c.fill();
      }
    }
    for(let x=0;x<4096;x++){
      const h=(.5+.5*Math.cos(x*Math.PI/512))*(81+26*Math.cos(.009*x)+9*Math.cos(.057*x)+roll()*9);
      c.fillStyle='#968693'; c.fillRect(x,568-h,1,h);
      for(let i=0;i<3;i++){
        const y=565-roll()*h*.85;
        c.fillStyle='#e8b894';c.fillRect(x,y,7,6);
        c.fillStyle='#a86852';c.fillRect(x,y,7,2);
      }
    }
  });
  const p=new Paint(),water=new Paint();
  const rim=(i:number,y:number):Point=>[98*Math.sin(i*Math.PI/64),y,-98*Math.cos(i*Math.PI/64)];
  for(let j=0;j<128;j++)p.skin(rim(j,-29),rim(j+1,-29),rim(j+1,76),rim(j,76),j/128,0,(j+1)/128,1);
  p.mount(root,'Westhaven bay skyline',mural);
  const sea=scenicMap(1024,1024,c=>{
    c.fillStyle='#7093a8';c.fillRect(0,0,1024,1024);
    for(let i=0;i<19000;i++){
      const x=roll()*1024,y=roll()*1024;
      c.fillStyle=i%2?'#c1dcf32b':'#19214639';c.fillRect(x,y,1+roll()*19,.5+roll()*1.5);
    }
    for(let i=0;i<36;i++){
      const x=roll()*1024;
      for(let j=0;j<110;j++){
        c.fillStyle='#ffd09063';c.fillRect(x+roll()*10,roll()*1024,roll()*9,roll()*4);
      }
    }
  });
  const y=-2;
  water.skin([-99,y,99],[99,y,99],[99,y,-99],[-99,y,-99],0,0,1,1);
  water.mount(root,'Wind on the bay',sea);
}

function campus(root:Object3D,r:Rand){
  const p=new Paint(), masonry=new Paint();
  const face=scenicMap(512,512,c=>{
    c.fillStyle='#bf8769';c.fillRect(0,0,512,512);
    for(let i=0;i<32;i++)for(let j=-1;j<16;j++){
      c.fillStyle=['#a35338','#923d29','#b7603b','#964936'][Math.floor(r()*4)];
      c.fillRect(j*32+i%2*16,i*16,31,15);
    }
  });
  p.box(0,3.69,-3.11,18,7.42,6,0x995438);
  for(let j=-3;j<=3;j++){
    const x=j*2.56;
    masonry.skin([x-1.28,0,-.091],[x+1.28,0,-.091],[x+1.28,7.42,-.091],[x-1.28,7.42,-.091],0,0,.48,1);
    for(let row=0;row<2;row++){
      const y=row*3.63;
      p.box(x,y+1.75,.015,2.22,2.12,.16,blue);
      p.box(x,y+.69,.08,2.36,.13,.2,0xc7aa83);
      for(let i=-1;i<=1;i++){
        const u=x+i*.71;
        p.box(u,y+1.76,.11,.65,1.92,.047,r()>.56?0x86634b:0x424656);
        p.box(u,y+2.42,.14,.62,.51,.035,r()>.5?0xefbd74:0x8f8784);
        p.box(u,y+2.15,.16,.69,.053,.055,ivory);
        p.box(u,y+1.41,.16,.69,.04,.045,0x9d9484);
      }
    }
  }
  for(const h of [3.59,7.34]){
    p.box(0,h,.87,18.42,.26,2.73,0xceaf8d);
    p.box(0,h+.17,2.12,18.46,.12,.25,ivory);
    for(let i=-2;i<=2;i++)p.box(4*i,h-.159,1.11,1.19,.073,.31,0xffcd86);
  }
  for(let i=-3;i<=3;i++)p.box(i*2.86,3.68,2.02,.24,7.38,.29,0xe6cda7);
  p.box(0,1.49,.23,3.61,3,.45,blue);
  for(const s of [-1,1]){
    p.box(s*.74,1.54,.48,1.42,2.44,.081,0x654733);
    p.box(s*.74,1.88,.53,1.19,1.42,.05,0xd39c56);
    p.box(s*.18,1.44,.58,.068,.61,.059,ivory);
  }
  for(let i=-49;i<=49;i++)p.box(i*.18,4.27,2,.036,1.18,.036,rail);
  p.box(0,4.88,2,17.87,.089,.11,rail);
  for(let i=0;i<5;i++)addFan(root,i%2?'park-crowd':'block-crowd',i+2,-5.16+i*.84,3.72,1.49,.08,1.77,.81);
  p.mount(root,'Classrooms and open corridors');
  masonry.mount(root,'School brick',face);
}

function bus(root:Object3D){
  const p=new Paint();
  p.box(0,1.67,0,7.88,2.56,2.42,gold);
  p.box(4.54,1.08,0,1.31,1.22,2.34,gold);
  p.box(0,2.99,0,7.93,.18,2.41,0xffcf57);
  for(const s of [-1,1]){
    for(const y of [.71,1.16,1.53])p.box(0,y,s*1.22,7.89,.105,.07,blue);
    for(let j=0;j<10;j++){
      const x=-3.51+j*.77;
      p.box(x,2.18,s*1.22,.71,.97,.061,blue);
      p.box(x,2.18,s*1.26,.59,.81,.021,0x434450);
      p.box(x,2.25,s*1.28,.61,.045,.026,0x756957);
    }
    for(const x of [-2.6,3.89]){
      p.rod([x,.53,s*.94],[x,.53,s*1.32],.54,0x1f2029,.54,12);
      p.rod([x,.53,s*1.32],[x,.53,s*1.37],.29,0x918375,.29,12);
    }
    p.box(s*3.96,2.17,0,.08,1,2.19,blue);
    for(const a of [-1,1]){
      p.box(s*3.96,2.81,a*.91,.09,.15,.24,0xc03022);
      p.box(s<0?-3.99:5.21,1.22,a*.91,.12,.27,.36,s<0?0xb93221:ivory);
    }
    p.box(s<0?-4.01:5.27,.46,0,.13,.29,2.53,blue);
  }
  p.box(5.23,1.07,0,.08,.93,1.24,blue);
  p.box(3.13,1.57,1.295,1.04,2.27,.076,blue);
  for(const x of [2.9,3.36]){
    p.box(x,1.87,1.342,.38,1.43,.041,0x5d6871);
    p.box(x,1.12,1.37,.38,.06,.036,gold);
  }
  for(const s of [-1,1]){
    p.rod([4.16,1.72,s*1.14],[4.44,2.2,s*1.52],.039,blue);
    p.box(4.44,2.21,s*1.52,.13,.44,.26,blue);
    for(const x of [-2.6,3.89])for(let i=0;i<6;i++){
      p.rod([x+.19*Math.cos(i*1.047),.53+.19*Math.sin(i*1.047),s*1.36],
        [x+.19*Math.cos(i*1.047),.53+.19*Math.sin(i*1.047),s*1.4],.039,blue);
    }
  }
  for(let i=0;i<6;i++)p.box(5.29,.76+i*.12,0,.06,.041,1.2,rail);
  p.mount(root,'Yellow school bus');
}

function oval(root:Object3D,r:Rand){
  const p=new Paint(),turf=new Paint();
  p.box(0,-3.16,0,110,6.12,74,0x8c7c59);
  const grass=scenicMap(1024,512,c=>{
    for(let i=0;i<24;i++){
      c.fillStyle=i%2?'#788439':'#858e40';c.fillRect(i*43,0,43,512);
      c.fillStyle='#ede2b480';c.fillRect(i*43,0,1,512);
    }
    c.strokeStyle='#f6eabcbd';c.lineWidth=1.6;
    c.strokeRect(286,168,452,176);c.strokeRect(512,168,0,176);
    c.beginPath();c.ellipse(512,256,38,29,0,0,6.29);c.stroke();
    for(const side of [-1,1]){
      c.strokeRect(512+side*226,200,-side*63,112);
      c.strokeRect(512+side*226,231,-side*22,50);
    }
    for(let j=0;j<35000;j++){
      c.fillStyle=j%2?'#4c492522':'#ffdf7447'; c.fillRect(r()*1024,r()*512,1+r()*5,1);
    }
  });
  turf.skin([-55,-.093,37],[55,-.093,37],[55,-.093,-37],[-55,-.093,-37],0,0,1,1);
  turf.mount(root,'Striped infield',grass);
  const track=(i:number,d:number,h:number):Point=>{
    const a=i*Math.PI/72;
    return [Math.cos(a)*(37+d),h,Math.sin(a)*(19+d)];
  };
  const surface=new Paint(),rubber=scenicMap(2048,192,c=>{
    for(let i=0;i<6;i++){
      c.fillStyle=i%2?'#ba5841':'#b14f3c';c.fillRect(0,32*i,2048,32);
      c.fillStyle='#f5dfb9';c.font='bold 23px Arial';
      for(let k=0;k<4;k++){
        c.fillText(String(6-i),k*512+157,32*i+24);
        c.fillRect(k*512+179,32*i,2,32);
        c.fillRect(k*512+223+i*8,32*i,2,18);
      }
    }
    for(let i=0;i<56000;i++){
      c.fillStyle=i%2?'#5028223e':'#ffdcaa42';c.fillRect(r()*2048,r()*192,1+r()*2,1.5);
    }
  });
  for(let i=0;i<144;i++){
    surface.skin(track(i,0,0),track(i+1,0,0),track(i+1,6,0),track(i,6,0),i/144,0,(i+1)/144,1);
    for(let j=0;j<=6;j++)p.quad(track(i,j,.012),track(i+1,j,.012),track(i+1,j+.06,.012),track(i,j+.06,.012),ivory);
  }
  surface.mount(root,'Cinder lanes and staggered starts',rubber);
  for(const s of [-1,1]){
    const x=s*24.2;
    for(const z of [-3.5,3.5]){
      p.post(x,z,-.12,2.28,.07,ivory);
      p.rod([x,2.28,z],[x+s*1.7,0,z],.044,ivory);
    }
    p.box(x,2.28,0,.13,.13,7.1,ivory);
    for(let j=-10;j<=10;j++)p.rod([x,2.28,j*.35],[x+s*1.7,0,j*.35],.014,ivory,.014,3);
  }
  for(let i=0;i<6;i++){
    const [x,,z]=track(45+2*i,-1.1,0);
    p.post(x,z,-.1,.39,.18,0xea562c,.036);
    p.post(x,z,.15,.21,.122,ivory,.099);
  }
  for(let j=0;j<8;j++){
    p.box(-6,j*.37,-27-j*.79,24,.14,.68,0xa6988c);
    for(const x of [-17,-11,-5,0,5])p.box(x,j*.19,-27-j*.79,.14,j*.37+.15,.43,blue);
  }
  for(const x of [-18,-6,6])p.post(x,-32.5,2.6,4,.057,blue);
  for(const y of [3.55,4])p.box(-6,y,-32.5,24,.07,.07,rail);
  for(const x of [-22,9,25]){
    p.post(x,-21,0,13.4,.18,rail,.081);
    for(let j=-2;j<=2;j++)for(const y of [12.74,13.41]){
      p.box(x+j*.67,y,-21,.65,.62,.39,blue);
      p.box(x+j*.67,y,-20.78,.52,.47,.078,ivory);
    }
  }
  p.mount(root,'Running lanes, grandstand and floodlights');
}

function bikes(p:Paint,x:number,z:number){
  for(let i=0;i<4;i++){
    const u=x+i*.83;
    for(const d of [-.56,.56])for(let j=0;j<12;j++){
      const rim=(k:number):Point=>[u,.35+.35*Math.sin(Math.PI*k/6),z+d+.35*Math.cos(Math.PI*k/6)];
      p.rod(rim(j),rim(j+1),.028,blue,.028,4);
    }
    const frame=i%2?0xa43827:0x325473;
    for(const s of [-1,1]){
      p.rod([u,.35,z+s*.56],[u,.85,z-.2],.041,frame);
      p.rod([u,.35,z+s*.56],[u,.31,z],.038,frame);
    }
    p.box(u,.91,z-.2,.14,.07,.32,blue);
    p.rod([u,.35,z+.56],[u,1.16,z+.43],.037,rail);
    p.box(u,1.16,z+.43,.55,.049,.05,blue);
  }
}

function walk(root:Object3D,span:number,end:boolean,school:boolean,r:Rand){
  const deep=school&&!end?6.3:3.9;
  const map=scenicMap(1536,384,c=>{
    c.scale(768/span,384/deep);c.translate(span,deep);
    c.fillStyle='#c29e80';c.fillRect(-span,-deep,span*2,deep);
    for(let x=-span;x<span;x+=1.5)for(let z=0;z>-deep;z-=1.5){
      c.fillStyle=['#835d4823','#f5c79630','#ebd7ae25'][Math.floor(3*r())];
      c.fillRect(x,z-1.5,1.5,1.5);
      c.strokeStyle='#6c51445e';c.lineWidth=.016;c.strokeRect(x,z-1.5,1.5,1.5);
    }
    for(let i=0;i<22000;i++){
      c.fillStyle=i%2?'#4d343028':'#fff0c433';c.fillRect(r()*span*2-span,-r()*deep,.02+r()*.066,.02+r()*.04);
    }
    const shade=(x:number,z:number,w:number,h:number,dark:number)=>{
      c.save();c.translate(x,z);c.scale(w,h);
      const glow=c.createRadialGradient(0,0,0,0,0,1);
      glow.addColorStop(0,'rgba(39,29,46,'+dark+')');glow.addColorStop(1,'rgba(56,46,62,0)');
      c.fillStyle=glow;c.fillRect(-1,-1,2,2);c.restore();
    };
    if(school&&!end)shade(-6.1,-4.12,6.9,2.74,.96);
    for(const x of end?[-5,5]:[-10,0,10]){
      shade(x,-.61,2.76,.83,.74);
      c.fillStyle='#34243949';c.fillRect(x-1.67,-.72,3.72,.43);
    }
    for(let j=-span;j<=span;j+=3){
      shade(j,-1.2,.39,.24,.72);
      c.fillStyle='#392b3744';c.fillRect(j,-1.21,.07,.67);
    }
    for(const s of [-1,1]){
      const x=s*(span-.5);
      shade(x,-3.15,1.54,1.56,.88);
      for(let k=0;k<300;k++){
        const u=x+(r()-.57)*7,v=-3.16+r()*3.8;
        c.fillStyle='#42314012';c.beginPath();c.ellipse(u,v,.06+r()*.49,.04+r()*.19,r()*3,0,6.3);c.fill();
      }
    }
  });
  const p=new Paint();
  p.skin([-span,-.016,0],[span,-.016,0],[span,-.016,-deep],[-span,-.016,-deep],0,0,1,1);
  p.mount(root,'Slab joints and eucalyptus shadows',map);
}

function kit(p:Paint,x:number,z:number){
  p.box(x,.22,z,.84,.46,.54,0x95412a);
  p.box(x,.48,z,.88,.09,.58,ivory);
  p.box(x,.26,z+.28,.26,.09,.034,ivory);
  for(let j=0;j<3;j++){
    const u=x+.64+j*.21;
    p.post(u,z,0,.32,.087,j===1?0x367886:blue);
    p.post(u,z,.32,.38,.074,ivory,.035);
    p.post(u,z,.38,.417,.028,0xb73426);
  }
}

export function buildVenue(root:Object3D,_art:Artwork){
  const bench=new Paint();
  for(const side of [-1,1]){
    const x=side*7.55;
    for(const sign of [-1,1]){
      bench.box(x+sign*1.43,.24,10.1,.11,.49,.63,rail);
      bench.box(x+sign*1.43,.66,10.39,.08,.7,.079,rail);
    }
    for(let j=0;j<6;j++)bench.box(x,.49,9.8+j*.1,3.76,.09,.092,0xa56c42);
    for(let j=0;j<3;j++)bench.box(x,.64+j*.14,10.38,3.76,.115,.086,0xb58153);
    kit(bench,x+side*2.73,10.01);
  }
  bench.mount(root,'Home bench and water bottles');
  let seed=625;
  const r=()=> (seed=seed*16807%2147483647)/2147483647;
  bay(root,r);
  const canopy=summerLeaves(r);
  const field=new Group();field.position.set(32,.027,-37.9);field.rotation.y=.15;
  root.add(field);oval(field,r);
  const ground=new Concrete(dryConcrete());
  ground.box(-4,-.71,2,54,1.36,26,0xba9776);
  ground.box(-16,-.71,-15,30,1.36,8,0xba9776);
  ground.box(-16,-1,-29,31,1.74,35,0x82755a);
  ground.box(0,-3.23,14,68,5.86,35,0x92833c);
  for(let i=-12;i<=11;i++)ground.box(i*2,-.028,2,.022,.009,26,0x927965);
  ground.mount(root,'Campus paving');
  const border=new Paint();
  const grove=new Paint(),branches=new Paint(),side=fanBank(root,'z',9.45);
  for(let j=0;j<11;j++){
    const x=-16+j*3.3,z=16.6+2*Math.cos(j);
    grove.rod([x,-.4,z],[x+.52,5.1,z],.29,0x745445,.12);
    for(let k=0;k<5;k++){
      const u=x+1.62*Math.cos(k*2.4),v=z+1.6*Math.sin(k*2.4),y=4+r()*3;
      grove.rod([x+.25,2.26,z],[u,y,v],.14,0x755547,.053);
      foliage(branches,u,y,v,1.89,.7+r()*.39,r);
    }
    for(let k=0;k<4;k++)foliage(branches,x+k,.53+r()*.62,z-2,1.6,.75,r);
  }
  grove.mount(side,'School windbreak');
  branches.mount(side,'Shaded path',canopy);
  for(let i=0;i<55;i++){
    const x=24+r()*6,z=-5+i*.63;
    foliage(border,x,.4+r()*.75,z,1.5+r(),.64+r()*.23,r);
    if(i%5===0)foliage(border,x+1,2.1,z,3.4,.65,r);
  }
  border.mount(root,'Bay side windbreak',canopy);
  for(const s of [-1,1])for(const end of [true,false]){
    const d=end?15:9.45,span=end?9:15;
    const g=fanBank(root,end?'x':'z',d*s);
    g.position.set(end?d*s:0,0,end?0:d*s);
    g.rotation.y=end?-s*Math.PI/2:s>0?Math.PI:0;
    const p=new Paint(),leaves=new Paint();
    walk(g,span,end,s<0,r);
    kit(p,end?-2.45:6.18,-.59);
    const bin=end?7.77:12.55;
    for(const x of [-bin,bin]){
      p.post(x,-.66,-.02,.94,.28,0x385450,.32);
      for(const h of [.08,.8,.94])p.post(x,-.66,h,h+.05,.338,blue);
      p.post(x,-.66,.99,1,.235,0x242a27);
    }
    if(end&&s>0){
      for(let j=0;j<5;j++){
        const z=-5.6-j*.72,y=.43+j*.34;
        for(const x of [-3,0,3,6])p.box(x,y/2,z,.12,y,.55,blue);
        p.box(1.5,y,z,10.6,.13,.52,0xbaab97);
        p.box(1.5,y+.071,z+.21,10.6,.03,.09,ivory);
      }
      for(const x of [-3.7,1.5,6.7])p.post(x,-8.8,0,2.94,.049,rail);
      for(const y of [2.47,2.94])p.box(1.5,y,-8.8,10.5,.06,.06,rail);
      for(const [x,row,n] of [[-3,1,4],[-2.1,1,7],[-1.2,1,2],[2.6,3,6],[3.4,3,1],[5.6,0,0]]){
        addFan(g,'park-crowd',n,x,.5+row*.34,-5.6-row*.72,-.15,1.7,.8);
      }
      for(let j=0;j<5;j++){
        const u=-7+j*3;
        for(const v of [-1,1]){
          p.box(u+v*.71,.43,-3.1,.052,.86,.063,0xb53c32);
          p.box(u+v*.71,.046,-3.39,.071,.084,.68,ivory);
        }
        p.box(u,.91,-3.1,1.84,.14,.075,ivory);
        for(const v of [-1,0,1])p.box(u+v*.61,.91,-3.05,.28,.14,.03,blue);
      }
    }
    if(s<0){
      const building=new Group();building.position.set(end?2:-19.8,0,-6.6);
      g.add(building);campus(building,r);
      bikes(p,-9,-2.74);
      if(!end){
        const vehicle=new Group();vehicle.position.set(-6.62,0,-4.28);vehicle.rotation.y=-.115;
        g.add(vehicle);bus(vehicle);
      }
    }
    const wire=new Mesh(new PlaneGeometry(span*2,1.23),chainLink());
    wire.position.set(0,.61,-1.2);g.add(wire);
    for(let j=-span;j<=span;j+=3)p.post(j,-1.2,-.04,1.3,.047,blue);
    for(const h of [.05,1.24])p.box(0,h,-1.2,span*2,.083,.065,rail);
    for(const x of end?[-5,5]:[-10,0,10]){
      for(const k of [-1,1])p.box(x+1.51*k,.39,-.68,.097,.84,.15,blue);
      for(let j=0;j<3;j++){
        p.box(x,.59+j*.17,-.78,3.73,.141,.08,[0x956043,0xba8054,0xaa6b43][j]);
        for(const k of [-1,1])p.box(x+k*1.51,.59+j*.17,-.732,.053,.045,.024,blue);
        p.box(x,.42,-.74+j*.17,3.75,.09,.15,0xc18b5f);
      }
    }
    for(let i=-span+1;i<span;i++){
      if(Math.abs(i)>2&&r()<.49)addFan(g,i%2?'park-crowd':'block-crowd',(i+20)%10,i,-.02,-1.86,.24*r(),1.68+r()*.21,.88);
      if(i%4===0)for(let j=0;j<3;j++)foliage(leaves,i+.42*j,.4,-2.4,.76,.82,r);
    }
    for(const x of [-span+.5,span-.5]){
      const z=-3.15;
      p.rod([x,-.1,z],[x+.52,4.5,z],.38,0x846245,.185);
      for(let i=0;i<10;i++){
        const u=x+Math.sin(i*2.4)*2.3,v=z+Math.cos(i*2.4)*2.2,y=5+r()*3;
        p.rod([x+.34,3.45,z],[u,y,v],.145,0x6b4b35,.064);
        foliage(leaves,u,y,v,1.9,1.12,r);
      }
    }
    leaves.mount(g,'Campus tree canopy',canopy);
    p.mount(g,'Trackside fence and benches');
  }
}
