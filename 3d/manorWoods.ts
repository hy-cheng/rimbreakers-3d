import { BackSide, BoxGeometry, Mesh, RepeatWrapping, ShaderMaterial, type Object3D } from 'three';
import { Paint, type Point, type Rand } from './platformMesh';
import { scenicMap } from './scenicMap';
import { Garden, throughCanopy } from './manorGarden';
import type { ManorMaterials } from './manorMaterials';

const tau=Math.PI*2;

// Only sky rotates with the lens. The oaks, sloping ground and mist all have
// actual depth so that the gap between a pair of trunks opens up on a turn.
export function moonlight(root:Object3D) {
  const sky=new Mesh(new BoxGeometry(),new ShaderMaterial({
    side:BackSide,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader:`
      varying vec3 direction;
      void main(){
        vec3 ray=normalize(direction);
        float h=smoothstep(.0,.31,ray.y);
        vec3 sky=mix(vec3(.271,.369,.58),vec3(.045,.085,.227),h);
        float d=length(ray-normalize(vec3(-1.,.116,.28)));
        sky+=vec3(.39,.54,.72)*exp(-14.*d);
        sky=mix(sky,vec3(.9,.965,1.),1.-smoothstep(.028,.030,d));
        gl_FragColor=vec4(sky,1.);
      }`,
  }));
  sky.frustumCulled=false;
  sky.name='Moonveil sky at infinity';
  sky.renderOrder=4;
  root.add(sky);
}

class Grove {
  private bark=new Paint();
  private canopy=new Paint();
  private distant=new Paint();
  private floor=new Paint();

  oak(x:number,y:number,z:number,size:number,rand:Rand){
    const a=rand()*tau;
    const dx=Math.cos(a)*size,dz=Math.sin(a)*size;
    const fork:[number,number,number,number]=[x+dx*.7,y+size*3.68,z+dz*.7,size*.43];
    this.bark.trunk([[x,y-.34,z,size*.98],[x-.25*dx,y+size*.7,z-.24*dz,size*.63],
      [x+.18*dx,y+size*2.15,z+.28*dz,size*.52],fork,
      [x-.26*dx,y+size*5.5,z-.41*dz,size*.38],[x+dx,y+size*8.5,z+dz,size*.16]]);
    for(let j=0;j<5;j++){
      const angle=a+1.256*j+.33*rand(),u=Math.cos(angle)*size,v=Math.sin(angle)*size;
      this.bark.trunk([[x,y+size*1.2,z,size*.31],[x+u*.77,y+.19,z+v*.77,size*.32],
        [x+u*2+v*.4,y-.12,z+v*2-u*.4,.035]]);
      const h=fork[1]+size*(.42*j+rand()-.4);
      const s=2.7+rand()*1.7;
      const tip:Point=[x+u*s,y+(5.3+rand()*3.2)*size,z+v*s];
      const elbow:Point=[x+u*2+v*.75,h+.73*size,z+v*2-u*.75];
      this.bark.trunk([[fork[0],h-.75*size,fork[2],size*.28],
        [x+u*1.42,h+size*.97,z+v*1.42,size*.245],[...elbow,size*.21],
        [x+u*2.7,h+size*1.38,z+v*2.7,size*.136],[...tip,.036]]);
      this.bark.trunk([[...elbow,size*.135],[elbow[0]+v,h+size*1.63,elbow[2]-u,size*.095],
        [tip[0]+v*1.38,tip[1]+1.24,tip[2]-u*1.38,.022]]);
      for(let k=0;k<5;k++){
        const angle=k*2.34+a;
        this.canopy.spray(tip[0]+Math.cos(angle)*size,tip[1]+rand()*size,tip[2]+Math.sin(angle)*size,
          (1.9+rand())*size,(1.25+rand())*size,angle,size*(rand()-.45)*1.7,.5+.84*rand());
      }
      // Climbing vines and ferns break up the flare of the roots.
      for(let k=0;k<5;k++){
        const b=angle+.48*k;
        this.canopy.spray(x+.62*size*Math.cos(b),y+size*(.28+k*.34),z+.62*size*Math.sin(b),
          .48*size,.53*size,b+1.57,.12,.63+rand());
      }
    }
  }

  sapling(x:number,y:number,z:number,h:number,rand:Rand) {
    const r=h*(.019+rand()*.032);
    const crown:Point=[x+rand()*3-1.5,y+h,z+rand()*3-1.5];
    const fork:Point=[x+rand()-.5,y+h*.46,z+rand()-.5];
    this.distant.rod([x,y-.6,z],fork,r,0x192035,r*.63,5);
    this.distant.rod(fork,crown,r*.67,0x182237,.035,5);
    for(const side of [-1,1]){
      const dx=h*(.15+rand()*.17)*side,dz=h*(rand()-.5)*.4;
      const tip:Point=[x+dx,y+h*(.64+rand()*.31),z+dz];
      this.distant.rod(fork,tip,r*.52,0x141a2d,.04,4);
      this.canopy.spray(...tip,h*.42,h*.33,rand()*1.6-.8,1,.56+rand()*.55);
    }
    this.canopy.spray(...crown,h*.43,h*.4,rand()-.5,1,.9);
  }

  // The two directions have different contours. Grade the glade down beyond
  // the garden, then raise a wooded ridge behind the end of the trail.
  terrain(ground:(x:number,d:number)=>number,from:number,to:number,width:number){
    const v=(x:number,d:number):Point=>[x,ground(x,d),-d];
    for(let d=from;d<to;d+=2)for(let x=-width;x<width;x+=2){
      this.floor.skin(v(x,d),v(x+2,d),v(x+2,d+2),v(x,d+2),x/9,-(d+2)/9,(x+2)/9,-d/9);
    }
  }

  mount(root:Object3D,m:ManorMaterials) {
    this.floor.mount(root,'Rolling woodland floor',m.moss,false,throughCanopy);
    this.bark.mount(root,'Twisted oak limbs and roots',m.bark,false,throughCanopy);
    this.distant.mount(root,'Moonlit tree line',undefined,false,throughCanopy);
    this.canopy.mount(root,'Layered oak crowns and ivy',m.leaves,false,throughCanopy);
  }
}

function trailMap(stream:boolean,rand:Rand) {
  const tex=scenicMap(256,512,c=>{
    c.fillStyle=stream?'#436b99':'#575774';c.fillRect(0,0,256,512);
    for(let i=0;i<4300;i++){
      const x=rand()*256,y=rand()*512;
      c.fillStyle=stream?(i%4?'#182b5861':'#a9deff82'):(i%4?'#15162d4a':'#bdb9c750');
      c.fillRect(x,y,rand()*(stream?38:8),rand()*3);
    }
    for(const s of [-1,1])for(let i=0;i<1900;i++){
      const x=128+s*(137-rand()**3*68);
      c.fillStyle=i%4?'#112535':'#1a3143';c.fillRect(x,rand()*512,rand()*7,rand()*4);
    }
  });
  tex.wrapT=RepeatWrapping;
  return tex;
}

// Local -Z runs away from each backboard. Leave an opening in the near
// trees, then bend the view off axis so no road points straight at the rim.
export function endWoods(bank:Object3D,garden:Garden,m:ManorMaterials,rand:Rand,stream:boolean){
  const grove=new Grove(),trail=new Paint();
  const line=(d:number)=>stream?-3.71-2.96*Math.sin((d-17)*.24):2.74+3.7*Math.sin((d-16)*.21);
  const flat=(d:number)=>stream?-.16:-.07+Math.min(Math.max(0,d-17),23)*.079;
  const ground=(x:number,d:number)=>{
    const grade=Math.max(0,Math.min(1,(d-16)/9));
    const hill=Math.max(0,Math.min(1,(Math.abs(x-line(d))-3.72)*.28));
    return flat(d)+grade*hill*(.72+.39*Math.sin(.37*x+.19*d)+.48*Math.cos(.48*d))
      +Math.max(0,d-46)*(.16+.073*Math.cos(x*.19));
  };
  grove.terrain(ground,14,84,46);
  const margin=(d:number,s:number):Point=>[line(d)+s*((stream?2.13:1.94)+rand()*.39),flat(d)+.053,-d];
  const start=stream?18:16;
  let l=margin(start,-1),r=margin(start,1);
  for(let d=start+1;d<=50;d++){
    const u=margin(d,-1),v=margin(d,1);
    trail.skin(l,r,v,u,0,-d/7,1,(1-d)/7,.78+.32*Math.sin(d*.52));
    l=u;r=v;
    for(const side of [-1,1]){
      const x=line(d)+side*(2.34+rand()*1.86);
      garden.shrub(x,ground(x,d),-d,.46+rand()*.71,.13+rand()*.44,rand(),.55+rand()*.51);
      if((!stream && d%4!==0)||rand()>.54)continue;
      const size=.15+.45*rand(),cx=x-side*.64,y=flat(d);
      garden.solid.rod([cx,y-.14,-d],[cx+.12,y+size*.71,-d+.1],size,
        d%2?0x39425c:0x414362,size*.56,6);
    }
  }
  // A planted bank separates the water from the court apron. Stagger the
  // reeds and skerries on both banks and leave the reflected sky open.
  if(stream)for(let i=0;i<24;i++){
    const x=-9.4+i*.37,d=17.43+rand()*.92;
    garden.shrub(x,-.19,-d,.53+rand()*.47,.17+rand()*.53,rand()*2,.82);
    if(i%3===0)garden.solid.rod([x,-.23,-d],[x+.16,.12+rand()*.22,-d],.52,0x464965,.31,7);
  }
  const grass=new Paint();
  for(let i=0;i<480;i++){
    const d=17+rand()*21;
    const x=line(d)+(i%2?-1:1)*(2.21+rand()**2*14);
    const y=ground(x,d),h=.18+rand()**2*.58;
    for(let j=0;j<7;j++){
      const u=x+rand()*.33-.16,z=-d+rand()*.37;
      const tip:Point=[u+(rand()-.5)*h,y+h*(.45+rand()*.55),z+(rand()-.5)*h];
      grass.quad([u-.049,y-.03,z],[u+.038,y-.04,z+.04],tip,tip,
        [0x1c3e47,0x2d5155,0x466969,0x265666][j%4]);
    }
  }
  grass.mount(bank,'Woodland ferns and reeds',undefined,false,throughCanopy);
  trail.mount(bank,stream?'Forest brook':'Meandering woodland path',trailMap(stream,rand),false,throughCanopy);
  const trees=stream?[[-11.7,19,1.25],[10.7,21,1.06],[2.9,25,1.22],[-10.2,29,1.12],[9.6,34,1.4],[-15,24,1.25]]
    :[[-11.3,21,1.31],[9.6,19,1.14],[-4.9,24,1.04],[12.3,29,1.23],[-8.8,32,1.22],[7.4,36,.98]];
  for(const [x,d,k] of trees){
    grove.oak(x,ground(x,d),-d,k,rand);
    garden.shadow(x,ground(x,d),-d,2.6*k,1.6*k);
  }
  for(let row=0;row<7;row++){
    for(let j=0;j<23;j++){
      const x=(j-11)*3.6+rand()*3-1.5,d=25+row*7.2+rand()*6.3;
      if(row<2&&(Math.abs(x-line(d))<5.4||Math.abs(x)<3)) continue;
      grove.sapling(x,ground(x,d),-d,6+rand()*9,rand);
    }
  }
  for(let j=0;j<147;j++){
    const x=rand()*49-24.5,spot=16.4+rand()*33;
    if(Math.abs(x-line(spot))<4.44)continue;
    // The tilted top extends up to 1.22 radii beyond the root. Keep the
    // full crown behind the stone edging even when the root is on a slope.
    const r=1.1+rand()*1.99,d=Math.max(spot,16.25+1.22*r);
    garden.shrub(x,ground(x,d)-.13,-d,r,.32+rand()**2*1.41,rand()*3,.41+rand()*.57);
  }
  grove.mount(bank,m);
}

// Behind the veranda and on the reverse sideline the tree line continues
// past both corners, with no billboard seam during a possession change.
export function sideWoods(bank:Object3D,m:ManorMaterials,rand:Rand,house:boolean){
  const grove=new Grove();
  const ground=(x:number,d:number)=>-.35+Math.max(0,d-24)*(.1+.05*Math.sin(x*.21));
  grove.terrain(ground,house?18:10,78,44);
  for(const side of [-1,1]){
    for(const d of [17,23,29]){
      const x=side*(house?14+rand()*2:4+rand()*9);
      grove.oak(x,ground(x,d),-d,1+rand()*.32,rand);
    }
  }
  for(let i=0;i<151;i++){
    const d=(house?32:19)+rand()*43,x=rand()*79-39.5;
    grove.sapling(x,ground(x,d),-d,6+rand()*8,rand);
  }
  grove.mount(bank,m);
}
