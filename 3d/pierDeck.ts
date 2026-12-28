import {
  BufferGeometry, CanvasTexture, Float32BufferAttribute, Mesh, MeshBasicMaterial, type Object3D,
  RepeatWrapping, SRGBColorSpace,
} from 'three';

// The pier and the town boardwalk are one run of cross-laid timber.
// One painted sheet, mipmapped once. No per-frame noise or screen-space grain.
const pitch=6.8/23, columns=128, plank=16;
const repeat=columns*pitch;

function weatheredCedar() {
  const sheet=document.createElement('canvas');
  sheet.width=columns*plank;
  sheet.height=sheet.width/2;
  const c=sheet.getContext('2d')!;
  let seed=1719;
  const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const timber=['#cd8f6c','#cf9169','#bf8162','#c78460','#ca8966','#d29572','#c58b68','#d3956f','#bc815e'];
  const color=()=>timber[Math.floor(random()*timber.length)];
  c.fillStyle='#794b3d';
  c.fillRect(0,0,sheet.width,sheet.height);

  // Draw lengthwise in local coordinates. Wrap any partial boards around
  // the end of the sheet with the same grain, knots, and fastening holes.
  c.translate(0,sheet.height);
  c.rotate(-Math.PI/2);
  const span=sheet.height;
  function board(x:number,y:number,w:number) {
    c.save();
    c.beginPath();
    c.rect(x+.35,y+.27,w-.7,plank-.54);
    c.clip();
    c.translate(x,y);
    c.fillStyle=color();
    c.fillRect(0,0,w,plank);
    const weather=c.createLinearGradient(0,0,w,plank);
    weather.addColorStop(0,'#7238282a');
    weather.addColorStop(.07,'#cb94767a');
    weather.addColorStop(.25+random()*.5,'#fff1d633');
    weather.addColorStop(.95,'#e7a67617');
    weather.addColorStop(1,'#773e3344');
    c.fillStyle=weather;
    c.fillRect(0,0,w,plank);
    // Thin sun-bleached fibres and longer dark splits follow the grain.
    // Derive wear locally to keep the original board layout stable.
    let wearSeed=1741+Math.floor(((x+span)%span)*13+y*7919);
    const wear=()=> (wearSeed=wearSeed*16807%2147483647)/2147483647;
    for(let k=0;k<25;k++){
      const a=wear()*w,b=wear()*plank;
      c.fillStyle=k%4?'#f6e5c451':'#492e3169';
      c.fillRect(a,b,wear()*w*.39,.38+wear()*.81);
    }
    for(const a of [0,w-4]){
      c.fillStyle='#4a2d3452';c.fillRect(a,0,4,plank);
      for(let k=0;k<9;k++)c.fillRect(a+(a?-1:1)*wear()*5,wear()*plank,(a?-1:1)*wear()*23,1);
    }
    const knot=random()<.34, u=w*(.13+.75*random()), v=4+8*random();
    const curl=1.2+random()*1.5;
    function grain(t:number,h:number) {
      const a=(t-u)/13, b=(h-v)/4;
      const deflect=knot ? Math.sign(b)*curl*Math.exp(-a*a-b*b) : 0;
      return h+(.28*Math.sin(t*.05+h*.19)+.26*Math.sin(t*.14)) + deflect;
    }
    for(let i=0;i<12;i++) {
      const start=random()*w*.84, stop=Math.min(w,start+w*(.12+.57*random()));
      const h=1+random()*14;
      c.beginPath();
      c.moveTo(start,grain(start,h));
      for(let t=start+4;t<=stop;t+=4)c.lineTo(t,grain(t,h));
      c.lineWidth=.34+random()*.56;
      c.strokeStyle=random()>.46?'#fff2cd48':'#622f2d40';
      c.stroke();
    }
    if(knot) {
      for(const [r,fill] of [[1,'#7136244a'],[.76,'#edbe8b'],[.6,'#703e35a6']] as const){
        c.fillStyle=fill;c.beginPath();c.ellipse(u,v,r*5.4,r*1.72,-.035,0,Math.PI*2);c.fill();
      }
    }
    // A sun-facing edge, a thin shadow at the joint and paired nail heads.
    c.fillStyle='#ffddbfa3';
    c.fillRect(.4,.39,w-.9,.75);
    c.fillRect(.62,1,.97,plank-2);
    c.fillStyle='#70412f80';
    c.fillRect(0,plank-.98,w,.84);
    c.fillRect(w-1.15,0,.95,plank);
    for(const a of [3.36,w-3.36])for(const b of [3.8,plank-3.8]) {
      c.fillStyle='#ffedcda0';c.fillRect(a-.66,b-.25,1.42,1.38);
      c.fillStyle='#422a2bbd';c.fillRect(a-.72,b-.81,1.43,1.43);
    }
    c.restore();
  }
  for(let i=0;i<columns;i++) {
    // Joints share the supporting joists, with staggered board lengths.
    const offset=((i*7+Math.floor(random()*3))%5)*32;
    const lengths=[5,6,4,5,6,6];
    for(let k=lengths.length-1;k>0;k--){
      const j=Math.floor(random()*(k+1));
      [lengths[j],lengths[k]]=[lengths[k],lengths[j]];
    }
    let x=-offset;
    for(const units of lengths) {
      const before=seed,w=units*32;
      board(x,i*plank,w);
      if(x<0){seed=before;board(x+span,i*plank,w);}
      x+=w;
    }
  }
  const map=new CanvasTexture(sheet);
  map.colorSpace=SRGBColorSpace;
  map.wrapS=map.wrapT=RepeatWrapping;
  map.anisotropy=4;
  return map;
}

export function pierDeck(parent:Object3D) {
  const pos:number[]=[], uv:number[]=[], indices:number[]=[];
  function top(start:number, end:number, half:number, y:number, first:number, count:number) {
    const i=pos.length/3;
    pos.push(start,y,half, end,y,half, end,y,-half, start,y,-half);
    const u=first/columns, v=(first+count)/columns, z=2*half/repeat;
    uv.push(u,-z, v,-z, v,z, u,z);
    indices.push(i,i+1,i+2, i,i+2,i+3);
  }
  top(-17,17,12.195,-.003,0,115);
  top(17,23.8,6.095,-.003,115,23);
  top(23.8,29.5,61,-.003,138,19);
  const deck=new BufferGeometry();
  deck.setIndex(indices);
  deck.setAttribute('position',new Float32BufferAttribute(pos,3));
  deck.setAttribute('uv',new Float32BufferAttribute(uv,2));
  const timber=new Mesh(deck,new MeshBasicMaterial({map:weatheredCedar(),toneMapped:false}));
  timber.name='Boardwalk · jointed timber';
  parent.add(timber);
}
