import { BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial,
  Object3D, SRGBColorSpace } from 'three';
import { fanBank } from './arenaFans';
import { Brush, type Point, stall } from './coastArt';

const pi=Math.PI, bark=0x532f43, ink=0x292039;
const cream=0xffe2b8, vermilion=0xc42f40;
type Rand=()=>number;
type Clock={value:number};

function seed(value:number):Rand {
  return ()=>((value=Math.imul(value,1664525)+1013904223|0)>>>0)/4294967296;
}

// Paint a cluster as overlapping clumps in three broad values, then break
// the lit edge with individual five-petal flowers. Shared across all trees.
function blossomAtlas() {
  const canvas=document.createElement('canvas');
  const tile=320;
  canvas.width=tile*3;
  canvas.height=tile;
  const c=canvas.getContext('2d')!;
  const random=seed(575);
  const rose=['#74365f','#993e6a','#b44d79','#dc668b','#f793aa','#ffafbb','#ffc9ca','#ffe5d5'];
  const flower=new Path2D();
  for(let i=0;i<5;i++) {
    const a=pi*.4*i;
    flower.moveTo(0,0);
    const end=(b:number,r:number)=>[Math.cos(a+b)*r,Math.sin(a+b)*r] as const;
    const [x,y]=end(0,.84);
    flower.bezierCurveTo(...end(-1,.8),...end(-.29,1.43),x,y);
    flower.bezierCurveTo(...end(.29,1.43),...end(1,.8),0,0);
  }
  for(let t=0;t<3;t++) {
    const center=tile*(t+.5);
    const spray=(x:number,y:number,r:number,light:number)=>{
      for(let i=0;i<24;i++){
        const a=i*2.4,d=r*(.55+random()*.27);
        const u=x+d*Math.cos(a),v=y+d*.77*Math.sin(a);
        c.fillStyle=rose[Math.max(0,Math.min(7,light+(v<y?1:-1)))];
        c.beginPath();
        c.ellipse(u,v,r*.33,r*.317,random(),0,pi*2);
        c.fill();
      }
      c.fillStyle=rose[light];
      c.beginPath();
      c.ellipse(x,y,r*.78,r*.61,0,0,pi*2);
      c.fill();
      for(let n=0;n<105;n++){
        const a=random()*pi*2,d=Math.sqrt(random());
        const u=d*Math.cos(a),v=d*Math.sin(a);
        const size=(.08+.14*random())*r;
        const tint=light+Math.round(.88-v*1.6-u*.72+random()*1.2-d);
        c.fillStyle=rose[Math.max(0,Math.min(7,tint))];
        c.setTransform(size,0,0,size,x+u*r,y+v*r*.88);
        c.rotate(a);
        c.fill(flower);
      }
      c.resetTransform();
    };
    spray(center,170,92,1);
    for(let i=0;i<14;i++){
      const a=i*pi/7,d=76+random()*24;
      spray(center+Math.cos(a)*d,162+Math.sin(a)*d,23+random()*23,
        Math.floor(3.4-1.65*Math.sin(a)-.6*Math.cos(a)));
    }
    for(let i=0;i<12;i++){
      const r=19*Math.sqrt(i),a=i*2.4+t;
      spray(center+Math.cos(a)*r,130+Math.sin(a)*r,22+random()*27,
        Math.floor(4.4+random()-1.25*Math.sin(a)));
    }
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  return map;
}

// Build a shallow, rounded head for each branch tip. The painted faces
// turn toward the eye in the vertex shader. Curvature keeps nearby
// clusters from slicing across one another during an orbit.
function grove(root:Object3D,clock:Clock) {
  const random=seed(443);
  const tree=new Brush(root);
  const xyz:number[]=[],uv:number[]=[],colors:number[]=[],indices:number[]=[],lobes:number[]=[];
  // The corner cherries lean back over the colonnade. Keep their lowest
  // sprays outside the sightline from a camera following a fast break.
  const trim=(z:number)=>z< -9.2 ? z : -9.2+1.54*Math.tanh((z+9.2)/1.54);
  const clump=(x:number,y:number,z:number,w:number,h:number,value:number)=>{
    const k=xyz.length/3;
    const t=Math.floor(random()*3);
    const flip=random()>.5;
    for(let i=0;i<=4;i++)for(let j=0;j<=4;j++) {
      const u=j*.5-1,v=i*.5-1;
      xyz.push(x,y,trim(z));
      lobes.push(w*u,h*v,w*.49*(1.-u*u-v*v));
      const hue=value*(.92+.19*v);
      colors.push(hue,hue*.98,hue*1.05);
      uv.push((t+.5+(flip?-.494:.494)*u)/3,.5+v*.494);
      if(i<4 && j<4){
        const m=k+5*i+j;
        indices.push(m,m+1,m+6,m,m+6,m+5);
      }
    }
  };
  for(const [x,z,s] of [[-11,-12.2,1],[10.7,-12.4,-1],[-15,-7.1,-1],[15,-7.1,1],[-3,-17,1]]){
    tree.shade(x,z,2.18,1.69,.65);
    const bend=.32+.31*random();
    const p:Point=[x+s*bend,1.57,z-.21];
    const q:Point=[x-s*.12,2.39,z-.36];
    tree.rod([x,-.035,z],p,.428,bark,.26,10);
    tree.rod([x+s*bend*.93,1.42,z-.2],q,.264,bark,.215,9);
    for(let i=0;i<6;i++){
      const a=i*pi/3;
      tree.rod([x+.02,.37,z],[x+.75*Math.cos(a),.009,z+.65*Math.sin(a)],.18,bark,.033);
    }
    // Match the open path between the trunks and the first lanterns.
    for(let i=0;i<8;i++){
      const angle=i*2.4+random()*.52;
      const dx=Math.cos(angle),dz=Math.sin(angle),r=2.94-.195*i;
      const end:Point=[x+r*dx,4.24+.258*i+random()*.49,trim(z+r*dz)];
      const joint:Point=[x+dx*r*.61,2.42+.233*i,trim(z+dz*r*.55)];
      const tip:Point=[end[0]-.34*dz,end[1]+.42,trim(z+r*dz+.34*dx)];
      tree.rod(i<2?p:q,joint,.171,bark,.107);
      tree.rod(joint,end,.112,ink,.069);
      tree.rod(end,tip,.074,bark,.018);
      for(let j=0;j<5;j++){
        const a=2.4*j+random()*.6;
        const l=.54+random()*.73;
        const u=end[0]+Math.cos(a)*l,v=z+r*dz+Math.sin(a)*l;
        const h=end[1]+.91*random()-.37;
        const size=.82+random()*.57;
        const value=.63+.052*i+.087*random();
        if(j<3)tree.rod(end,[u,h,trim(v)],.05,bark,.018,5);
        clump(u,h,v,1.27*size,.99*size,value);
      }
    }
  }
  tree.finish('Temple · cherry trunks');
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(xyz,3));
  g.setAttribute('lobe',new Float32BufferAttribute(lobes,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  g.computeBoundingSphere();
  g.boundingSphere!.radius+=2.6;
  const material=new MeshBasicMaterial({map:blossomAtlas(),toneMapped:false,vertexColors:true,
    side:DoubleSide,alphaTest:.36,alphaToCoverage:true});
  material.onBeforeCompile=shader=>{
    shader.uniforms.petalClock=clock;
    shader.vertexShader='uniform float petalClock; attribute vec3 lobe;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 eye=normalize(cameraPosition-position);
      vec3 right=normalize(vec3(eye.z,0.,-eye.x));
      transformed+=right*lobe.x+cross(eye,right)*lobe.y+eye*lobe.z;
      transformed.x+=.065*sin(petalClock*1.21+.71*position.z+.28*position.x);
      transformed.y+=.031*sin(petalClock*1.51+position.z*.92);
    `);
  };
  const canopy=new Mesh(g,material);
  canopy.name='Temple · evening blossoms';
  root.add(canopy);
}

// Rounded paper shades with narrow hoops, a brass collar and a dark stem.
function lantern(p:Brush,x:number,y:number,z:number,r:number,light:boolean) {
  const frame=[[-1.35,.53],[-1.13,.81],[-.74,.96],[0,1],[.74,.96],[1.13,.81],[1.35,.53]];
  const colors=light?[0xffad66,0xffe2a5,0xfff0b3]:[0xd52b36,0xff5744,0xff874c];
  for(let i=0;i<6;i++){
    const [v,w]=frame[i],[u,b]=frame[i+1];
    p.rod([x,y+v*r,z],[x,y+u*r,z],r*w,colors[Math.min(i,5-i)],r*b,10);
  }
  for(const s of [-1,1]) {
    const a=y+s*1.35*r;
    p.rod([x,a,z],[x,a+s*.19*r,z],r*.56,ink,r*.56,9);
    for(const j of [.32,.7])p.rod([x,y+s*j*r,z],[x,y+s*(j+.044)*r,z],
      r*(1.031-j*.072),light?0xd58b56:0xc72e32,r*(1.031-j*.072),9);
  }
}

// The ends are deliberately different to orient rapid changes of possession.
function yatai(root:Object3D,side:number) {
  const p=new Brush(fanBank(root,'x',side*14.34));
  p.at(side*15.41,7.51,-side*pi/2);
  const dye=side===1?0x324579:vermilion;
  stall(p,dye,cream,true);
  p.fan(side===1?'matsuri':'festival',side===1?1:5,.032,.481,1.737,.89,false,0xffe4d3);
  for(const s of [-1,1]){
    p.box(s*1.68,2.22,1.16,.036,.67,.045,ink);
    lantern(p,s*1.68,1.73,1.16,.229,true);
  }

  // A short line of red chochin lanterns hangs between eave brackets.
  p.at(side*16.15,0,-side*pi/2);
  const wire=(t:number):Point=>[(t-.5)*10.6,4.49-3.02*t*(1-t),.28];
  for(const s of [-1,1]){
    p.box(s*5.29,4.486,-.35,.09,.14,1.49,bark);
  }
  for(let i=0;i<13;i++) {
    p.rod(wire(i/13),wire((i+1)/13),.022,ink,.022,5);
    const [x,y,z]=wire((i+.5)/13);
    p.box(x,y-.13,z,.031,.286,.033,ink);
    lantern(p,x,y-.546,z,.221,i%3===0);
  }
  // The alley behind the stanchion stays open to the goal crew.
  const guests=side===1 ? [1,5,2,9] : [6,8,4,7];
  for(const [seat,x] of [-2.87,-1.78,1.76,2.84].entries()){
    p.fan(x>0?'festival':'matsuri',guests[seat],x,1.56,1.77+.037*seat,.89,x>0,0xffe1de);
  }
  p.finish('Temple · lantern gallery');
}

// The bridge follows the existing stone path through the torii. A shallow
// arch lets the raked gravel continue below the red lacquer rails.
function footbridge(root:Object3D) {
  const p=new Brush(root);
  for(const sign of [-1,1]){
    p.at(sign*15.97,15.8);
    const arch=(u:number)=>.251+.557*(1-u*u);
    const edge=(u:number,z:number,h=0):Point=>[2.26*u,arch(u)+h,z];
    for(let j=0;j<20;j++){
      const u=j*.1-1,v=u+.1;
      p.quad(edge(u,-1.12),edge(u,1.12),edge(v,1.12),edge(v,-1.12),j%2?0x915548:0xab6b58);
      for(const s of [-1,1]){
        const z=1.08*s;
        p.quad(edge(u,z),edge(v,z),edge(v,z,-.18),edge(u,z,-.18),0x752533);
        for(const h of [.32,.88])p.rod(edge(u,z,h),edge(v,z,h),h<.5 ? .046 : .072,0xe34932);
        if(j%2===0||j===19) {
          const t=j===19?v:u;
          const r=j%10===0||j===19 ? .073 : .047;
          p.rod(edge(t,z),edge(t,z,.94),r,vermilion);
          if(r>.065){
            p.rod(edge(t,z,.94),edge(t,z,1.057),.098,ink,.093);
            p.rod(edge(t,z,1.057),edge(t,z,1.149),.092,cream,.029);
          }
        }
      }
    }
  }
  p.finish('Temple · garden bridges');
}

export function detailMatsuri(root:Object3D,clock:Clock) {
  grove(root,clock);
  footbridge(root);
  for(const s of [-1,1])yatai(root,s);
  const random=seed(718);
  for(const side of [-1,1]){
    // The low garden-side row clears the 2K lens on its own. Keep
    // spectators in place around the turn until the broadcast cut.
    const p=new Brush(fanBank(root,'z',side===1 ? 16.25 : -9.48));
    if(side===-1){
      for(const end of [-1,1]) {
        p.at(end*3.47,-13.07);
        stall(p,end===1?0x8d254a:0x294f73,cream,true);
        p.fan(end===1?'festival':'matsuri',end===1?6:8,.023,.514,1.779,.9,end===1,0xffdbcb);
        for(const s of [-1,1]){
          p.box(s*1.68,2.22,1.16,.026,.67,.045,ink);
          lantern(p,s*1.68,1.72,1.16,.224,false);
        }
      }
    }
    p.at(0,side*9.77,side===1?pi:0);
    let index=side===1?3:17;
    for(const a of [-1,1]){
      for(const start of [.91,7.89]){
        for(let k=0;k<6;k++){
          const x=a*(start+.876*k+(k>2 ? .34 : 0)+(random()-.5)*.17);
          const step=random()-.5;
          const z=side===1 ? .47*step+(k===1 ? .066 : 0) : 1.04*step+(k===1 ? .3 : 0);
          const shade=.79+.2*random();
          if(side===-1&&a===-1&&start>7&&k===5)continue;
          p.fan(index<10?'matsuri':'festival',index%10,x,z,1.66+.234*random(),shade,
            (a>0)!==(k%3===1),0xffe3df);
          index=(index+13)%20;
        }
      }
    }
    p.finish('Temple · festival walk');
  }
}
