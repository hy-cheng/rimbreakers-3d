// A walkable route from the east deck over the water to the strand.
import { Concrete, dryConcrete, marineConcrete } from './coastConcrete';
import { Paint } from './platformMesh';
import { BoxGeometry, InstancedMesh, Matrix4, Mesh, type Object3D, PlaneGeometry, ShadowMaterial } from 'three';
import { addFan, fanBank } from './arenaFans';
import type { Scenery } from './outdoorDetail';
import { boardwalkTown } from './boardwalkTown';
import { pierDeck } from './pierDeck';

const oak = 0x935d53, tar = 0x423449, brass = 0xe2a366, cream = 0xffe5b6;
const rail = 0x554358, wood = 0xb27053;

// Open six bays of the imported rail. Keep the rest of the shared mesh,
// including side rails, light fittings and the posts on either side.
function openGate(root: Object3D, b: Scenery) {
  root.traverse(node => {
    if (!(node instanceof Mesh) || node.parent?.name !== 'Boardwalk' || node.material.name !== 'Ink') return;
    const {index,attributes:{position:p}} = node.geometry;
    if (!index) return;
    const keep: number[] = [];
    function gate(i:number) {
      if (p.getX(i)<16.7 || p.getY(i)>1.1) return false;
      const z=p.getZ(i);
      return Math.abs(z)<5 || (p.getY(i)>.2 && Math.abs(Math.abs(z)-12)<.01);
    }
    for(let i=0;i<index.count;i+=3) {
      const a=index.getX(i),c=index.getX(i+1),d=index.getX(i+2);
      if(!gate(a)||!gate(c)||!gate(d))keep.push(a,c,d);
    }
    // Five vertical posts and four horizontal rails, each a 12-triangle box.
    if(index.count-keep.length!==9*12*3)return;
    node.geometry.setIndex(keep);

    // Complete only the formerly roped long side. Use the same metal,
    // post spacing and four rail heights as the opposite imported side.
    const rails=new InstancedMesh(new BoxGeometry(),node.material,21);
    rails.name='Boardwalk · seaward rail';
    const m=new Matrix4();
    let n=0;
    for (let x=-16;x<=16;x+=2)
      rails.setMatrixAt(n++,m.makeScale(.09,1.09,.09).setPosition(x,.5,12));
    for (const y of [.28,.54,.8,1.04])
      rails.setMatrixAt(n++,m.makeScale(33.6,.045,.05).setPosition(0,y,12));
    rails.castShadow=node.castShadow;
    node.add(rails);
    for (const y of [.28,.54,.8,1.04]) {
      for(const s of [-1,1]) b.put(16.8,y,9*s,.056,.045,6,rail);
    }
  });
}

function lightPost(b: Scenery, lights:number[], x:number, z:number) {
  b.put(x,-.18,z,.275,2.61,.275,tar,'round');
  b.put(x,.97,z,.29,.08,.29,brass,'round');
  b.put(x,1.14,z,.31,.085,.31,rail,'round');
  b.put(x,1.27,z,.221,.19,.221,cream,'round');
  b.put(x,1.393,z,.325,.066,.325,rail,'round');
  b.put(x,1.473,z,.256,.118,.256,brass,'cone');
  lights.push(x,1.27,z);
}
function decking(b: Scenery) {
  pierDeck(b.stage);
  // The scenery batch bakes its colours. Continue the real goal shadows
  // from the oak onto the planks without relighting the other scenery.
  const shade=new Mesh(new PlaneGeometry(34,24.39).rotateX(-Math.PI/2),
    new ShadowMaterial({color:0x20172d,opacity:.23,depthWrite:false}));
  shade.name='Boardwalk · pier shadows';
  shade.position.y=-.0015;
  shade.receiveShadow=true;
  b.stage.add(shade);
}
function footbridge(b: Scenery, lights:number[]) {
  const center = 20.4;
  b.put(center,-.206,0,6.87,.284,12.23,tar);
  decking(b);
  for (const z of [-6,6]) {
    b.put(center,-.194,z,6.95,.44,.285,oak);
    b.put(center,.019,z*.956,6.8,.02,.253,wood);
    b.put(center,.049,z,6.835,.116,.201,brass);
    for(let i=0;i<=4;i++) {
      const x=17+1.7*i;
      if(i===0||i===4)lightPost(b,lights,x,z);
      else {
        b.put(x,-.26,z,.19,2.58,.19,tar,'round');
        b.put(x,.87,z,.2,.089,.2,brass,'round');
      }
      if(i<4)b.beam(x,-1.17,z,x+1.7,-.28,z,.14,tar);
    }
    for(const y of [.335,.595,.855])b.put(center,y,z,6.8,.05,.055,rail);
    b.put(center,1.033,z,6.8,.101,.126,0xf4bd86);
  }
}

export function townLanding(root:Object3D,b:Scenery,lights:number[]) {
  openGate(root,b);
  footbridge(b,lights);
  // Land continues under the promenade, road and back streets to the horizon.
  b.put(100,-1.122,0,152.4,1.939,350,0x795763);
  b.put(26.65,-.084,0,5.7,.141,126,0xbe8066);
  const finish=dryConcrete(),slab=new Concrete(finish),wall=new Paint();
  // The promenade rests on a stained seawall. Let the tide meet the
  // individual fenders, with a dry coping under the timber edge.
  for(let i=-10;i<10;i++){
    const z=i*6.3;
    wall.skin([23.695,-1.53,z],[23.695,-1.53,z+6.3],[23.695,-.09,z+6.3],[23.695,-.09,z],0,0,1,1,.78);
    slab.box(23.81,-.093,z+3.15,.38,.172,6.27,0xcc9e85);
  }
  wall.mount(b.stage,'Boardwalk tidal wall',marineConcrete());
  for(const z of [-6,6])for(const x of [17,20.4,23.8]){
    slab.box(x,-1.18,z,.71,.81,.72,0xa58175);
    slab.box(x,-.77,z,.78,.12,.79,0xcba793);
  }
  b.put(23.752,-.207,0,.146,.209,126,wood);
  for(let i=-13;i<=13;i++){
    const z=i*4;
    if(Math.abs(z)>6) {
      b.put(23.7,-.64,z,.32,1.56,.32,tar,'round');
      b.put(23.7,.151,z,.353,.101,.353,brass,'round');
      for(const h of [-.42,-1.07])b.put(23.7,h,z,.36,.087,.36,rail,'round');
    }
    b.put(26.63,.006,z,5.61,.008,.04,0x925f5b);
  }
  // Low waterfront rails resume on either side of the crossing.
  for(let i=0;i<19;i++){
    const z=6+i*2.4;
    if(i%4===3)lightPost(b,lights,23.82,z);
    else if(i)b.put(23.82,.49,z,.116,1,.116,tar);
    for(const y of [.56,.92])b.put(23.82,y,z+1.2,.084,.082,2.404,y>.8?brass:rail);
  }
  // Two loose groups along the handrails, with the full centre path clear.
  const people=fanBank(b.stage,'x',17);
  for (const [x,z,index] of [[18.06,-5.35,2],[18.54,-4.66,8],[21.76,-5.36,1],
    [22.17,-4.67,6],[19.34,5.33,9],[19.79,4.54,4],[22.25,5.26,5]]) {
    addFan(people,'park-crowd',index,x,.01,z,Math.atan2(-x,-z),1.73+.08*Math.sin(x),.91,z>0,0xffe5d5);
    b.put(x,.009,z,.53,.003,.65,0x9a5f51,'round');
  }
  boardwalkTown(b,slab);
  slab.mount(b.stage,'Boardwalk esplanade concrete');

  // Keep the seat bases with the spectators as the near side cuts away.
  const seating=fanBank(b.stage,'z',-9.73),bases=new Concrete(finish),slats=new Paint();
  for(const x of [-7,0,7]){
    for(const s of [-1,1])bases.box(x+s*1.37,.194,-10.19,.32,.39,.66,0xc7a28e);
    bases.box(x,.32,-10.2,3.67,.22,.58,0xcca78d);
    for(let j=0;j<4;j++)slats.box(x,.458,-9.96-j*.16,3.84,.064,.147,j%2?oak:wood);
  }
  bases.mount(seating,'Boardwalk concrete benches');
  slats.mount(seating,'Boardwalk cedar seats');
}
