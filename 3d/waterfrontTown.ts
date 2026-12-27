import { CanvasTexture, SRGBColorSpace, type Object3D, type Texture } from 'three';
import { Facades } from './facades';
import { tenement } from './cityWorks';

type UV=[number,number,number,number];
const iron=0x232039,cap=0xa496a1;

// Separate the garden promenade from the residential block with stairs,
// planted terraces and a cross street. All distances are in court metres.
export function waterfrontTown(root:Object3D,windows:Texture) {
  const p=new Facades(),glass=new Facades();
  const panes:UV[]=[[19,126,39,159],[234,59,255,95],[342,62,359,98],
    [481,64,499,98],[657,64,675,99],[818,64,835,97],[961,63,980,98]];
  const shops:UV[]=[[11,273,125,342],[182,266,269,339],[337,275,445,340],
    [464,272,578,340],[652,271,758,340],[821,276,894,341],[954,273,1057,341]];
  const uv=([a,b,c,d]:UV):UV=>[a/1065,b/355,c/1065,d/355];
  // Distant cross streets between the last narrow terraces.
  p.block(0,-1.25,-37,129,2.37,42,0x434058);
  p.block(0,.085,-32,127,.41,9.5,0x8c7687);
  for(let k=-7;k<=7;k++){
    const i=(k+10)%7,offset=Math.abs(k)>4;
    const width=7.93,floors=[4,3,5,4,3,4,3][i]+(offset?1:0);
    const z=-28.74-[.7,.13,1.08,1.54,.28,1.25,.82][i]-(offset?4.07:0);
    tenement(p,glass,{x:k*width,z,width,floors,
      masonry:[0x864333,0xc88774,0x98412f,0xce9980,0x9e5640,0xbd8e73,0x7c3438][i],
      trim:[0x30314e,0x77354a,0x205356,0x704455,0x373959,0x2b5256,0x28304a][i],
      glazing:uv(panes[i]),shop:uv(shops[i]),
      awning:[0x395393,0x165552,0x236058,0xbc3d40,0x242f6f,0x236469,0x263461][i],
      stripes:i%3===0||i===5,balcony:i!==3&&i!==5,reverse:k%2===0},true);
    cafeFront(p,k*width,z,k);
    roofs(p,k*width,3.65+floors*2.84,z,k);
    // Dimmer gable ends and illuminated attic windows above the roof line.
    const x=k*width+1,y=16+((k+8)*3)%5;
    p.block(x,y*.5,-43,7.89,y,7.5,0x413458);
    p.block(x,y,-43,8,.31,7.8,iron);
    for(let j=-2;j<=2;j++)for(let t=0;t<2;t++){
      const light=(j+2*i+t)%3===0;
      p.block(x+j*1.41,y-1.55-t*2.04,-39.19,.72,.97,.14,light?0xffb46d:0x252342);
    }
  }
  // A pair of low steps leads to the cafe pavement. Leave a curb and
  // an uninterrupted strip of road between the two pools of streetlight.
  p.block(0,-.24,-19.17,129,.86,5.74,0x60596f);
  p.block(0,.018,-16.452,129,.091,.32,0x9f8e93);
  p.block(0,.127,-16.86,129,.139,.51,cap);
  p.block(0,.16,-21.876,129,.102,.35,cap);
  p.block(0,.134,-27.38,126,.327,.296,0xafa1ae);
  for(let i=-32;i<32;i++){
    p.block(i*2+1,.191,-19.38,.021,.006,4.73,0x36344d);
    if(i%2&&Math.abs(i)!==9)p.block(i*2,-.061,-24.7,1.74,.011,.084,0xffdfc4);
  }
  for(const x of [-18,18])for(let j=0;j<8;j++)
    p.block(x,-.061,-22.44-.634*j,2.42,.015,.326,0xe0c9b6);

  for(const x of [-34,-29,-22,-13,-6,2,9,15,21,26,33]){
    const z=-20.86;
    p.block(x,.412,z,.32,.46,.32,iron);
    p.block(x,2.08,z,.092,3.32,.092,iron);
    p.block(x,3.67,z,.462,.111,.462,iron);
    p.block(x,4.02,z,.352,.63,.352,0xffe7bd);
    p.block(x,4.39,z,.5,.127,.5,iron);
    p.block(x,4.52,z,.235,.149,.235,0x564456);
    for(const s of [-.182,.182])for(const t of [-.182,.182])p.block(x+s,4.02,z+t,.033,.72,.033,iron);
    // Slatted wooden benches overlook the promenade.
    if(x===15||x===-22)continue;
    for(let i=0;i<4;i++){
      p.block(x+1.95,.645,z+.41+i*.12,2.18,.059,.105,0x9c5749);
      p.block(x+1.95,.78+i*.132,z+.372-i*.019,2.18,.101,.063,0xa86249);
    }
    for(const j of [1.11,2.79]){
      p.block(x+j,.69,z+.321,.075,1.02,.079,iron);
      p.block(x+j,.59,z+.606,.071,.078,.48,iron);
      p.block(x+j,.405,z+.802,.076,.43,.076,iron);
    }
  }
  quayReturns(p);
  p.mount(root,'Waterfront · stepped promenade, tenements and fire escapes');
  glass.mount(root,'Waterfront · recessed cafe interiors',windows);

  // Light fades across each surface instead of hanging in the air over it.
  const wash=document.createElement('canvas');
  wash.width=wash.height=128;
  const c=wash.getContext('2d')!;
  const g=c.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#ffcb98cc');g.addColorStop(.52,'#fa967447');g.addColorStop(1,'#ec7e4b00');
  c.fillStyle=g;c.fillRect(0,0,128,128);
  const pools=new Facades();
  function pool(x:number,z:number,y:number,w:number,h:number){
    pools.quad([x-w,y,z-h],[x+w,y,z-h],[x+w,y,z+h],[x-w,y,z+h],0xffffff,1,[0,0,1,1]);
  }
  for(const x of [-34,-29,-22,-13,-6,2,9,15,21,26,33]){
    pool(x,-20.12,.211,2.06,1.76);
    pool(x,-23.92,-.054,1.68,1.85);
  }
  for(let k=-5;k<=5;k++){
    const x=k*7.93-(k%3)*.42;
    pool(x,-28.96,.301,3.38+Math.cos(k*2.42),1.56);
    pool(x-.58,-25.88,-.055,2.37+(k%3)*.147,1.3);
    if(k%2===0)pool(x+1.76,-18.7,.23,2.36,1.85);
  }
  const map=new CanvasTexture(wash);map.colorSpace=SRGBColorSpace;
  const m=pools.mount(root,'Waterfront · lantern light',map);
  m.material.transparent=true;m.material.depthWrite=false;m.material.forceSinglePass=true;
}


// Stone wall, deep fenders and an upper rail follow the quayside where the
// garden meets the avenue. No continuation of the street can hang over water.
function quayReturns(p:Facades) {
  for(const sign of [-1,1]){
    const x=(u:number)=>u*sign;
    // Turn the rail around the far corner instead of ending a concrete
    // runway in the bay. The road disappears behind the corner buildings.
    p.block(x(64.26),-.55,-31.22,.54,1.47,30.78,0x54425a);
    p.block(x(64.26),.198,-31.22,.621,.297,30.78,0xb79798);
    for(let j=0;j<15;j++){
      p.block(x(64.26),.757,-17.92-j*1.78,.087,1.012,.09,iron);
      if(j%2===0)p.block(x(64.42),-.7,-17.92-j*1.78,.346,1.7,.263,iron);
    }
    for(const y of [.731,1.238])p.block(x(64.26),y,-30,.086,.085,27.59,iron);
    // A low ferry kiosk closes the cross street under the clock sightline.
    p.block(x(61.94),1.34,-31.19,4.17,2.81,14.04,0x64415a);
    p.block(x(61.94),.49,-31.19,4.27,.66,14.1,0x9f7880);
    p.block(x(61.94),2.76,-31.19,4.93,.19,14.79,iron);
    p.block(x(61.94),2.91,-31.19,4.76,.12,14.6,0x58908b);
    for(let i=0;i<6;i++){
      const z=-25.25-i*2.31;
      p.block(x(59.83),1.61,z,.12,1.58,1.983,iron);
      p.block(x(59.75),1.66,z,.086,1.25,1.79,i%3?0xb87756:0xffc685);
      p.block(x(59.67),1.64,z,.106,1.49,.096,iron);
      p.block(x(59.68),2.11,z,.127,.071,1.87,iron);
      p.block(x(59.57),2.44,z,.359,.18,2.29,0x1b5057);
      p.block(x(59.71),.84,z,.46,.133,2.16,cap);
    }
    for(const d of [-1,1])
      p.block(x(61.94+d*.88),1.6,-24.12,1.39,1.27,.121,0x302b49);
    p.block(x(44.25),-.913,-16.91,40.51,1.66,1.87,0x322b46);
    p.block(x(44.25),.082,-16.68,40.51,.277,1.34,0x9c8996);
    p.block(x(44.25),.268,-16.08,40.51,.161,.27,0xdfb6ae);
    p.block(x(44.25),1.238,-16.22,40.51,.086,.093,iron);
    p.block(x(44.25),.731,-16.22,40.51,.064,.062,iron);
    for(let j=0;j<=20;j++){
      const u=x(24.26+j*2);
      p.block(u,.776,-16.224,.083,1.06,.086,iron);
      if(j<20)p.block(u+sign,-.428,-15.965,1.968,.58,.064,0x5a4e64);
      if(j%2===0){
        p.block(u,-.789,-15.82,.297,1.74,.342,0x27283c);
        p.block(u,-.31,-15.82,.329,.196,.373,0x6b5c69);
        p.block(u,.158,-15.82,.345,.08,.372,0xaa9298);
      }
      if(j%4===1){
        p.block(u,.974,-16.224,.435,1.46,.422,0x746076);
        p.block(u,1.64,-16.224,.538,.13,.59,iron);
        p.block(u,1.862,-16.224,.26,.34,.268,0xffce95);
        p.block(u,2.056,-16.224,.376,.075,.372,iron);
      }
    }
  }
}

function cafeFront(p:Facades,x:number,z:number,k:number) {
  function pots(u:number,y:number,v:number,n:number){
    p.block(u,y,v,n*.235,.183,.257,0x6e445b);
    p.block(u,y+.084,v,n*.247,.077,.327,iron);
    for(let j=0;j<n;j++){
      const a=u+(j-n*.5+.5)*.235;
      p.block(a,y+.203,v,.231,.157,.231,0x3d6748);
      const b=y+.4+.097*Math.sin(j*3.71+k);
      p.quad([a-.125,y+.19,v+.106],[a+.12,y+.19,v+.16],[a+.083,b,v+.132],[a-.068,b+.08,v+.159],
        [0xd96b89,0xffb699,0xae76bd,0xdacf9e][(j+k+9)%4]);
    }
  }
  for(let j=0;j<3;j++){
    if((j+k+9)%3===0)continue;
    pots(x+((k+j)%2?-2.415:2.413),4.12+2.84*j,z+.391,5);
  }
  pots(x-2.73,.48,z+.59,6);
  const u=x+2;
  p.block(u,2.46,z+.17,.083,.74,.3,iron);
  p.block(u,2.552,z+.41,.17,.37,.17,0xffd29e);
  p.block(u,2.793,z+.41,.247,.102,.24,iron);
  for(let j=0;j<3;j++)p.block(x+1.114,2.111+j*.112,z+.384,.132,.019,.062,0xffd79e);
}

// Vary the roofline above the park. Tanks have open braced legs and
// metal hoops. Chimney caps catch the last light along the eaves.
function roofs(p:Facades,x:number,h:number,z:number,k:number) {
  if(k%4===1||k===-2){
    const cx=x-1.49,cz=z-3.2;
    for(const a of [-.74,.74])for(const b of [-.74,.74]){
      p.block(cx+a,h+.94,cz+b,.117,1.88,.117,iron);
      p.quad([cx+a,h+.22,cz+b],[cx+a,h+.43,cz+b],[cx-a,h+1.87,cz+b],[cx-a,h+1.69,cz+b],iron);
    }
    p.block(cx,h+1.77,cz,2.7,.201,2.42,iron);
    const pt=(i:number,y:number,r:number):[number,number,number]=>
      [cx+Math.sin(i*Math.PI/8)*r,h+y,cz+Math.cos(i*Math.PI/8)*r];
    for(let i=0;i<16;i++){
      const light=.85+.38*Math.sin(i*Math.PI/8+.86);
      p.quad(pt(i,1.86,1.12),pt(i+1,1.86,1.12),pt(i+1,4.18,1.12),pt(i,4.18,1.12),
        i%2?0x7e473d:0x885447,light);
      for(const y of [2.02,2.87,3.88])
        p.quad(pt(i,y,1.14),pt(i+1,y,1.14),pt(i+1,y+.094,1.14),pt(i,y+.094,1.14),iron);
      p.quad(pt(i,4.16,1.33),pt(i+1,4.16,1.33),pt(0,4.97,0),pt(0,4.97,0),0x443e57,light);
    }
  }else{
    for(let i=0;i<1+((k+9)%3);i++){
      const a=x-2.85+i*.601,y=h+1.37+i*.23;
      p.block(a,(h+y)/2,z-1.37,.36,y-h,.42,0x774648);
      p.block(a,y,z-1.37,.52,.154,.59,0xb48671);
    }
  }
}
