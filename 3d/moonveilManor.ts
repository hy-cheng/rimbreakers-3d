import { Group, type Object3D } from 'three';
import { fanBank, type Artwork } from './arenaFans';
import { Garden, cap, iron, slate, stone } from './manorGarden';
import { manorHouse } from './manorHouse';
import { manorMaterials } from './manorMaterials';
import { endWoods, moonlight, sideWoods } from './manorWoods';
import { Paint, type Point, type Rand } from './platformMesh';
import { staticVenueView } from './staticVenueView';

// Walk around the oriel instead of continuing the line of the veranda
// straight through it. The steps and the fountain are on a lower terrace.
function roseBed(g:Garden,rand:Rand) {
  const p=g.solid;
  const edge=(a:number,r:number,y:number):Point=>[-7.87+r*Math.sin(a),y,-17.61+r*Math.cos(a)];
  for(let i=0;i<15;i++){
    const a=-1.16+i*.14,b=a+.14;
    p.quad(edge(a,3.95,-.4),edge(b,3.95,-.4),edge(b,3.95,.07),edge(a,3.95,.07),i%3?slate:stone);
    p.quad(edge(a,3.85,.03),edge(b,3.85,.03),edge(b,2.6,.03),edge(a,2.6,.03),iron);
    p.quad(edge(a,4.03,.13),edge(b,4.03,.13),edge(b,3.76,.13),edge(a,3.76,.13),i%4?cap:stone);
    p.quad(edge(a,4.03,.026),edge(b,4.03,.026),edge(b,4.03,.13),edge(a,4.03,.13),stone);
    const [x,y,z]=edge(a+.07,3.44,.045);
    g.shrub(x,y,z-.16,.7,.43+rand()*.64,a,.81);
    if(i%3!==0)g.flowersAt(x,y,z+.04,.51,.65+rand()*.43,-a,1.2,i%4);
  }
  g.shadow(-7.87,-.37,-14.4,4,1.48);
}

function fountain(bank:Object3D,g:Garden,x:number,z:number){
  const p=g.solid,water=new Paint();
  const ring=(a:number,r:number,y:number):Point=>[x+Math.cos(a)*r,y,z+Math.sin(a)*r];
  const column=(low:number,high:number,r:number,top:number,color:number)=>
    p.rod([x,low,z],[x,high,z],r,color,top,16);
  column(-.51,-.17,1.83,1.82,stone);
  column(-.17,.26,1.62,1.65,slate);
  const tau=Math.PI*2;
  for(let i=0;i<32;i++){
    const a=i*tau/32,b=a+tau/32;
    p.quad(ring(a,1.71,.21),ring(b,1.71,.21),ring(b,1.71,.36),ring(a,1.71,.36),i%4?stone:slate);
    p.quad(ring(a,1.71,.36),ring(b,1.71,.36),ring(b,1.44,.36),ring(a,1.44,.36),i%3?cap:0x9c97ac);
    p.quad(ring(a,1.44,.28),ring(b,1.44,.28),ring(b,1.44,.36),ring(a,1.44,.36),iron);
    for(const [radius,y] of [[1.44,.29],[.74,1.334]]){
      water.quad(ring(a,radius,y),ring(b,radius,y),[x,y,z],[x,y,z],0x41668d);
    }
    if(i%2===0)p.rod(ring(a,.23,.92),ring(a,.71,1.16),.058,stone,.104,6);
    if(i%4!==0)continue;
    const jet=(t:number)=>ring(a,.74+.44*t,1.34-1.05*t*t);
    for(let j=0;j<6;j++){
      water.rod(jet(j/6),jet((j+1)/6),.026,0x9dbfd9,.022,4);
    }
  }
  column(.29,.46,.57,.45,cap);
  column(.46,.95,.34,.19,stone);
  column(.95,1.21,.18,.84,slate);
  column(1.21,1.29,.83,.82,cap);
  column(1.29,1.32,.75,.75,0x7498c5);
  column(1.32,1.6,.21,.11,stone);
  column(1.6,1.71,.14,.21,0xa49580);
  column(1.71,1.89,.21,.15,0xb29a78);
  column(1.89,2.16,.15,.013,cap);
  g.shadow(x,-.37,z,3.7,2.52);
  // One small draw for all eight falling streams, including the ripples
  // where each lands. The water shares no lights with the players.
  water.mount(bank,'Garden fountain water',undefined,false,mat=>{
    const time={value:0};
    mat.onBeforeRender=()=>{time.value=performance.now()*.001;};
    mat.onBeforeCompile=shader=>{
      shader.uniforms.clock=time;
      shader.uniforms.basin={value:[x,z]};
      const header='varying vec3 stream;\n';
      shader.vertexShader=header+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        stream=position;
      `);
      shader.fragmentShader=header+'uniform float clock; uniform vec2 basin;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',`
        #include <color_fragment>
        vec2 p=stream.xz-basin;
        float t=clock*5.;
        if(stream.y<.291 || (stream.y>1.331 && length(p)<.741)) {
          float a=floor(.5+atan(p.y,p.x)*1.27324)*.785398;
          float d=distance(p,1.18*vec2(cos(a),sin(a)));
          float foam=(1.-smoothstep(.04,.29,d))*(.63+.37*cos(49.*d-t*1.7));
          diffuseColor.rgb += vec3(.53,.72,.92)*foam + .056*sin(length(p)*37.+t);
        } else {
          diffuseColor.rgb *= .77+.39*cos(32.*stream.y+t*3.+p.x*9.);
        }
      `);
    };
  });
}

// A break in each bed keeps the paths visible below the HUD. The raised
// borders are low enough to see a second garden and the drive beyond.
function bed(g:Garden,rand:Rand,l:number,r:number,d:number,y:number,h:number,light:number){
  const p=g.solid, n=Math.ceil((r-l)/.81),w=(r-l)/n;
  const scale=d<0?.62:1;
  p.box((l+r)/2,y+h*.5,-d,r-l,h,1.12,slate);
  p.box((l+r)/2,y+h,-d,r-l,.06,1.08,iron);
  for(let j=0;j<n;j++){
    const x=l+w*(j+.5);
    p.box(x,y+h-.07,-d+.51,w-.014,.153,.26,j%3?stone:cap);
    p.box(x,y+h*.39,-d+.51,w-.026,h*.66,.12,j%2?slate:0x47465e);
    g.shrub(x,y+h-.03,-d-.22,.64+rand()*.39,scale*(.39+rand()*.54),rand(),light*.75);
    if(rand()<.91)g.flowersAt(x+.16*rand(),y+h-.01,-d+.14,.45+rand()*.26,
      scale*(.54+rand()*.44),rand()*.86-.43,light*(.77+rand()*.5),Math.floor(rand()*4));
  }
}

function veranda(bank:Object3D,g:Garden,rand:Rand) {
  g.path(0,-11.64,30.6,3.88,-.029,-.37,.98);
  g.path(0,-15.95,30.6,4.76,-.37,-.37,.8);
  bed(g,rand,-13.83,-4.86,10.04,-.09,.36,.96);
  bed(g,rand,1.53,13.83,10.04,-.09,.36,1.1);
  for(const x of [-11.7,-4.83,1.48,10.91]){
    g.lamp(x,-.06,-9.5,.73,true,false);
    g.pool(x,-.027,-9.27,2.57,1.93,.6);
  }
  // The turn of the drive leaves a gap behind the first bed, opening
  // sight lines to the steps and the projecting tower on the far side.
  roseBed(g,rand);
  fountain(bank,g,5.4,-14.26);
  for(const x of [-13.24,11.38]){
    bed(g,rand,x-1.51,x+1.51,14.88,-.37,.42,.83);
    g.shadow(x,-.37,-14.88,3.28,2.08);
    for(let j=0;j<4;j++)g.shrub(x-1.41+j,-.3,-16,1.12,.78+rand()*1.56,.7,.94);
  }
  for(const x of [-11.78,8.42])g.lamp(x,-.37,-14.08,1.47);
  for(const x of [-3.82,.52]){
    g.pool(x,-.37,-13.92,2.35,1.7,.72);
    const u=x+(x<0?-1.06:1.06),z=-15.69;
    g.solid.box(u,.05,z,.58,.84,.58,slate);
    g.solid.box(u,.5,z,.71,.13,.71,cap);
    g.solid.post(u,z,.55,.77,.34,stone,.19);
    g.solid.post(u,z,.77,1.26,.2,0x635c7c,.54);
    g.solid.post(u,z,1.25,1.34,.57,cap,.59);
    g.shrub(u,1.19,z,.72,.84,.55,1.09);
    g.flowersAt(u,1.19,z+.21,.57,.92,.3,1.23,1);
    g.shadow(u,-.37,z,1,.85);
  }
}

function endGarden(g:Garden,rand:Rand,stream:boolean) {
  const gap=stream?-3.04:2.74;
  bed(g,rand,-9.95,gap-2.62,15.52,-.046,.29,.95);
  bed(g,rand,gap+2.62,9.95,15.52,-.046,.29,.87);
  g.path(0,-15.55,20,1.56,-.034,-.034,.91);
  for(const x of [-8.6,stream?-5.77:-1.82,stream?1.82:5.47,8.6]) {
    g.lamp(x,-.03,-15.22,.73,true);
  }
  // Short lengths of iron rail recede into the planting on either side.
  for(const s of [-1,1]){
    const x=s*8.23,d=16.81;
    for(const y of [.28,1.16,1.29])g.solid.box(x,y,-d,4.32,.057,.066,iron);
    for(let i=-8;i<=8;i++){
      const u=x+i*.248;
      g.solid.post(u,-d,.02,1.39,.021,iron);
      g.solid.post(u,-d,1.36,1.52,.061,stone,.004);
    }
  }
}

export function buildVenue(scene:Object3D,art:Artwork){
  const root=new Group();
  root.name='Moonveil Manor';
  scene.add(root);
  let seed=2251;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const m=manorMaterials(rand);
  moonlight(root);

  // The low near border can stay visible from above. Tall planting and
  // each stand of trees follow the same cutaway as their court edge.
  const court=new Garden();
  court.path(0,0,30.6,19.4,-.03,-.03,.79);
  court.path(0,15.85,30.6,12.3,-.03,-.03,.71);
  for(const side of [-1,1]){
    bed(court,rand,side<0?-13.73:5.73,side<0?-5.73:13.73,-10.76,-.05,.24,.9);
    court.lamp(5.29*side,-.03,10.71,.49,true);
  }
  court.mount(root,m,'Courtyard');
  for(let i=0;i<4;i++){
    const end=i%2===1,d=end?14.8:9.28;
    const bank=fanBank(root,end?'x':'z',i<2?-d:d);
    bank.rotation.y=i*Math.PI/2;
    const g=new Garden();
    if(end){
      endGarden(g,rand,i===3);
      endWoods(bank,g,m,rand,i===3);
    }else{
      if(i===0){
        veranda(bank,g,rand);
        manorHouse(bank,g,art.get('moonveilmanor-backdrop')!,rand);
      }else{
        for(let n=0;n<54;n++){
          const x=rand()*31-15.5,d=13+rand()*6,r=1+rand()*2;
          g.shrub(x,-.16,-Math.max(d,11.45+1.22*r),r,1+rand()*2,rand()*3,.54);
        }
      }
      sideWoods(bank,m,rand,i===0);
    }
    g.mount(bank,m,['Manor terrace','Oak walk','South garden','Stream bank'][i]);
  }
  return staticVenueView(root);
}
