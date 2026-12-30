import { Concrete, dryConcrete, marineConcrete } from './coastConcrete';
import { Paint } from './platformMesh';
import {
  BufferGeometry, CanvasTexture, Float32BufferAttribute, DoubleSide, Group, Mesh, MeshBasicMaterial, Object3D,
  InstancedBufferAttribute, InstancedMesh, type Material, PlaneGeometry, RepeatWrapping, SRGBColorSpace, type Texture,
} from 'three';
import { addFan, fanBank, type Artwork } from './arenaFans';
import { dockPickup } from './dockPickup';
import { dockShips } from './dockShips';
import { Scenery } from './outdoorDetail';
import { horizonFog } from './venueFog';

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

// The far shore meets the water beyond the 3D vessels and piers. Scale
// the painting to the circumference so the setting sun stays circular.
function seascape(root:Object3D, map:Texture, terminal:Texture) {
  const backdrop=new PlaneGeometry(1,1,192,4);
  const {position,uv}=backdrop.attributes;
  const radius=96, span=2.16, height=radius*span/2.6;
  for(let i=0;i<position.count;i++){
    const angle=uv.getX(i)*tau;
    const v=[.04,.38,.69,1,1.6][Math.round(uv.getY(i)*4)];
    position.setXYZ(i,radius*Math.sin(angle),-1.15+(v-.385)*height,-radius*Math.cos(angle));
    uv.setXY(i,angle,v);
  }
  const paint=new MeshBasicMaterial({map,side:DoubleSide,toneMapped:false});
  paint.onBeforeCompile=shader=>{
    shader.uniforms.terminal={value:terminal};
    shader.fragmentShader='uniform sampler2D terminal;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      float azimuth = vMapUv.x;
      float a = azimuth > 3.14159265 ? azimuth - 6.28318531 : azimuth;
      // Join the empty stretches of coast before either painted ship.
      // The freighter and launch now sit on the water in 3D.
      // Join the buildings in a narrow gap between stacks. Above the
      // roofs a broader blend carries the cloud streaks across the join.
      float clouds = smoothstep(.438,.55,vMapUv.y);
      float rise = mix(smoothstep(.261,.279,a),smoothstep(.04,.356,a),clouds);
      float other = rise + smoothstep(.97,1.08,-a);
      vec4 sunset = texture2D(map,vec2(.5+a/2.16,vMapUv.y));
      float east = .2545 + (azimuth-.27)*.152;
      float west = (azimuth-.97)/4.34318531 + .026 * smoothstep(1.08,1.37,abs(a));
      float blend = smoothstep(2.,3.9,azimuth);
      float v = vMapUv.y + .21*(vMapUv.y-.385)*(1.-clouds)*(1.-blend);
      vec4 quay = texture2D(terminal,vec2(mix(east,west,blend),v));
      vec4 sky = mix(sunset,quay,other);
      diffuseColor *= mix(sky,vec4(.138,.059,.278,1.),smoothstep(.84,1.,vMapUv.y));
    `).replace('#include <fog_fragment>',horizonFog(.385,.55));
  };
  const sky=new Mesh(backdrop,paint);
  sky.name='Dockyard · West terminal to east shipping lane';
  root.add(sky);

  // The narrow sun path runs along the channel, turning into violet
  // harbour water round the point. Keep both sets of ripples in world space.
  const sea=new MeshBasicMaterial({map,toneMapped:false});
  sea.onBeforeCompile=shader=>{
    shader.uniforms.terminal={value:terminal};
    shader.fragmentShader='uniform sampler2D terminal;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 p = vMapUv-.5;
      float r = length(p);
      float v = .016 + .34 * smoothstep(.082,.51,r);
      float light = smoothstep(.31,.68,p.y/max(.01,r));
      float path = .5 + .478*p.x/max(.185,r);
      vec4 sun = texture2D(map,vec2(path,v));
      vec4 bay = texture2D(terminal,vec2(.5-.95*p.y,v));
      diffuseColor *= mix(bay,sun,light);
    `);
  };
  const surface=new Mesh(new PlaneGeometry(2*radius,2*radius),sea);
  surface.name='Dockyard · open water';
  surface.rotation.x=-Math.PI/2;
  surface.position.y=-1.15;
  root.add(surface);
}

function yard(group:Group,haze=0xf09281) {
  return new Scenery(group,{value:0},haze,`
    if (lit < .5) {
      float rim = max(dot(n,normalize(vec3(.85,.45,-.44))),0.);
      surface *= vec3(1.06,.88,.94);
      surface += vec3(.23,.068,.018)*rim*rim;
      surface *= .68+.32*smoothstep(0.,1.2,p.y);
    }
  `);
}

function freight(s:Pick<Scenery,'put'>,x:number,y:number,z:number,color:number,door=false) {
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
    s.put(x-2.85+i*.258,y+2.57,z-1.21,.132,.048,2.32,color);
  }
  for(const v of [y+.075,y+2.49]){
    s.put(x,v,z+.04,w-.28,.13,.12,color);
    s.put(x,v+.064,z+.102,w-.32,.022,.01,0xffae70);
    s.put(x,v-.075,z+.089,w-.32,.034,.02,ink);
  }
  if(!door)return;
  const label=x+w/2-(door?.54:.68);
  for(let j=0;j<4;j++)s.put(label,y+2.16-.071*j,z+.111,j===0?.34:.19,.029,.01,light);
  s.put(label,y+1.36,z+.11,.22,.16,.02,gold);
  s.put(label,y+1.36,z+.13,.17,.039,.01,ink);
}


// One batch per cutaway. Sample inside each painted stripe and fold
// the sheet over the ribs so oblique views retain corrugated silhouettes.
class Cladding {
  private xyz:number[]=[];
  private uv:number[]=[];
  private triangles:number[]=[];

  get vertices(){return this.xyz.length/3;}

  wall(x:number,y:number,z:number,color:number,turn=0,ribs=23) {
    const v=([orange,red,blue].indexOf(color)+.5)/3;
    const first=this.xyz.length/3;
    for(let j=0;j<=ribs*4;j++){
      const p=.5+(j/4-ribs/2)/23;
      const u=(p-.5)*6.05;
      const d=j%4===0||j%4===3?.058:.106;
      const a=x+(turn?turn*d:u), b=z+(turn?-turn*u:d);
      this.xyz.push(a,y+.021,b,a,y+2.55,b);
      this.uv.push(.006+p*.988,v-.161,.006+p*.988,v+.161);
      const k=first+2*j;
      if(j)this.triangles.push(k-2,k,k+1,k-2,k+1,k-1);
    }
  }

  mount(group:Group,map:Texture) {
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(this.xyz,3));
    geo.setAttribute('uv',new Float32BufferAttribute(this.uv,2));
    geo.setIndex(this.triangles);
    const mesh=new Mesh(geo,new MeshBasicMaterial({map,side:DoubleSide,toneMapped:false}));
    mesh.name='Dockyard · enamel and salt on fluted steel';
    group.add(mesh);
  }
}

// The turning camera clears stacks one at a time. Use one anchor for
// the box, ribs and door hardware of each stack so a cut can never
// expose the inside of a container. Retain two draws for the whole row.
function freightRow(group:Group) {
  const row=new Group();
  const boxes=yard(row), paint=new Cladding();
  const solids:number[]=[], panels:number[]=[];
  function tier(x:number,z:number,colors:number[],door=false,openSide=0) {
    const center=z-(door?3.04:1.22);
    const s:Pick<Scenery,'put'>={
      put(...args) {
        solids.push(x,center);
        boxes.put(...args);
      }
    };
    colors.forEach((c,i)=>{
      freight(s,x,i*2.58,z,c,door);
      if(door){
        for(const side of [-1,1])paint.wall(x+side*1.22,i*2.58,z-3.04,c,side);
      }else paint.wall(x,i*2.58,z,c);
      // The ends exposed by the loading aisle need short, fully returned
      // corrugations and castings, at the same pitch as the long sheet.
      if(openSide){
        const end=x+openSide*3.04,y=i*2.58;
        paint.wall(end,y,z-1.22,c,openSide,9);
        s.put(end,y+1.29,z-2.39,.21,2.55,.128,c);
        for(const v of [y+.087,y+2.494]){
          s.put(end+openSide*.086,v,z-1.22,.13,.139,2.42,c);
          s.put(end+openSide*.15,v-.061,z-1.22,.019,.029,2.22,ink);
          for(const a of [z-.08,z-2.36])s.put(end+openSide*.12,v,a,.12,.17,.175,ink);
        }
      }
    });
    while(panels.length<paint.vertices*2)panels.push(x,center);
  }

  function mount(map:Texture) {
    boxes.finish();
    paint.mount(row,map);
    for(const mesh of row.children) {
      if(!(mesh instanceof Mesh)) continue;
      const anchors=mesh instanceof InstancedMesh
        ? new InstancedBufferAttribute(new Float32Array(solids),2)
        : new Float32BufferAttribute(panels,2);
      mesh.geometry.setAttribute('stackCenter',anchors);
      const material:Material=mesh.material;
      material.onBeforeCompile=shader=>{
        shader.vertexShader='attribute vec2 stackCenter;\n'+shader.vertexShader.replace(
          '#include <clipping_planes_vertex>',`
            #if NUM_CLIPPING_PLANES > 0
              vClipPosition = -(modelViewMatrix * vec4(stackCenter.x,0.,stackCenter.y,1.)).xyz;
            #endif`);
      };
    }
    group.add(row);
  }
  return {tier,mount};
}

function gantry(s:Scenery,paint:Cladding) {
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
  paint.wall(x,6.09,z+1.22,blue);
}

// A stepped superstructure, raked bow, pilot house, radar and antennae.
function tugboat(s:Scenery,x:number,z:number){
  const k=.27;
  const box=(u:number,v:number,w:number,h:number,d:number,c:number,offset=0)=>
    s.put(x+k*u,-1.13+k*v,z+k*offset,w*k,h*k,d*k,c);
  for(let i=0;i<6;i++)box(-i*.26,.32+i*.61,29+i*.79,.65,7+i*.18,i===0?red:ink);
  box(-1.52,3.65,33,.16,8.12,orange);
  box(-1.52,3.83,32.91,.22,7.94,steel);
  box(-1.52,1.06,30,.22,7.44,red);
  for(const sign of [-1,1]){
    box(-1.53,4.74,32.65,.106,.115,ink,sign*3.94);
    for(let j=0;j<20;j++){
      box(-17.5+j*1.67,4.24,.085,1,.102,ink,sign*3.94);
      if(j%2===1){
        box(-17.5+j*1.67,2.51,1.34,1.74,.53,ink,sign*4.05);
        box(-17.5+j*1.67,2.53,.66,.83,.58,steel,sign*4.08);
      }
    }
  }
  {
    for(const j of [3,7,11]){
      box(j,4.37,3.77,1,4.5,rust);
      box(j,4.89,3.72,.16,4.44,orange);
    }
    box(-13,4.6,1.6,1.33,4,ink);
  }
  const bridge=-4;
  box(bridge,6.39,5,5.57,5.4,0xffceb1);
  box(bridge,9.6,6.3,1.71,6.55,light);
  box(bridge,10.53,6.67,.2,6.82,ink);
  box(bridge,8.76,6.61,.26,6.81,rust);
  box(bridge,6.22,5.45,.13,5.85,ink);
  box(bridge,5.02,1.3,2.23,5.63,red);
  for(let j=0;j<4;j++)box(bridge+3.44,8.24+j*.5,.75,.087,5.57,ink);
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

function port(s:Scenery,paint:Cladding) {
  gantry(s,paint);
  tugboat(s,8,-29);
  for(const sign of [-1,1])s.put(sign*11.6+3,.009,-21,.18,.046,5.8,steel);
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

// Low segmented kick boards share the fence cutaway. Leave the two
// basket approaches accessible, with worn yellow caps at the openings.
function perimeter(root:Object3D,end:boolean,sign:number,random:Random,finish:CanvasTexture) {
  const baseline=14.48,sideline=8.08;
  const half=end?sideline:baseline;
  const distance=sign*(end?baseline:sideline);
  const group=fanBank(root,end?'x':'z',distance);
  group.position.set(end?distance:0,0,end?0:distance);
  group.rotation.y=end?-sign*Math.PI/2:sign>0?Math.PI:0;
  const s=yard(group);
  const count=Math.round(half/1.11);
  const curb=new Concrete(finish);
  for(let j=0;j<count;j++){
    const width=half*2/count,x=(j+.5)*width-half;
    if(end&&Math.abs(x)<1)continue;
    curb.box(x,.098,0,width-.024,.22,.24,0x9b8380);
    curb.box(x,.219,0,width-.034,.026,.212,0xb59c89);
    if(j%3===0||j===count-1)curb.box(x,.109,.124,.38,.079,.014,0xe6a541);
  }
  curb.mount(group,'Dockyard concrete fence sill');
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
  // Keep both the shoes and their grounding marks in the same cutaway
  // as the fence, including where the apron meets the edge of the court.
  const feet=sheet(2048,192,c=>{
    const recent:number[]=[];
    const row=Math.floor(half*2/.69);
    const fan=(x:number,depth:number,back:boolean)=>{
      let pick:number;
      do pick=Math.floor(random()*20); while(recent.includes(pick));
      recent.push(pick);
      if(recent.length>13)recent.shift();
      const id=pick%10;
      const raised=pick>=10&&[0,4,6,8].includes(id);
      const h=(raised?1.98:1.66)+random()*.22;
      addFan(group,pick>=10?'block-crowd':'park-crowd',id,x,0,-depth,
        (random()-.5)*.29,h,back?.69:.94,random()>.5,0xffe6db);
      c.save();
      c.translate(1024+x*1024/half,192-depth*96);
      c.scale(.49*1024/half,26);
      const shadow=c.createRadialGradient(0,0,.13,0,0,1);
      shadow.addColorStop(0,'#171525ef'); shadow.addColorStop(1,'#21172d00');
      c.fillStyle=shadow;
      c.fillRect(-1,-1,2,2);
      c.restore();
    };
    const phase=Math.floor(random()*7);
    for(let i=0;i<row;i++){
      const x=(2*(i+.5)/row-1)*(half-.18)+(random()-.5)*.1;
      if(end&&Math.abs(x)<.9)continue;
      fan(x,.27+.19*random(),false);
      if((i+phase)%8<3&&Math.abs(x)<half-1&&(!end||Math.abs(x)>1.5)){
        fan(x+.27,1.01+random()*.45,true);
      }
    }
  });
  const contact=new Mesh(new PlaneGeometry(2*half,2),
    new MeshBasicMaterial({map:feet,transparent:true,depthWrite:false}));
  contact.rotation.x=-Math.PI/2;
  contact.position.set(0,.001,-1);
  group.add(contact);
  s.finish();
}

export function buildVenue(root:Object3D, art:Artwork):void {
  let seed=4309;
  const random=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  seascape(root,art.get('dockyard-backdrop')!,art.get('dockyard-terminal')!);
  const steelMap=art.get('dockyard-steel')!;
  const dock=new Group();
  root.add(dock);
  const ground=yard(dock,0x603c65);
  const finish=dryConcrete();
  // One continuous apron from the spectator lanes to the transfer quay.
  const concrete=sheet(2048,2048,c=>{
    c.fillStyle='#65576a'; c.fillRect(0,0,2048,2048);
    for(let i=0;i<12;i++)for(let j=0;j<12;j++){
      const a=i*171,b=j*171;
      c.fillStyle=['#77616b','#746070','#6c5b69','#725f6a'][Math.floor(random()*4)];
      c.fillRect(a,b,169,169);
      c.strokeStyle='#483949'; c.lineWidth=1.6;
      const y=b+23+(i*73+j*39)%108;
      c.beginPath(); c.moveTo(a,y);
      for(let n=1;n<=8;n++)c.lineTo(a+n*7,y+random()*11+n*((i+j)%7-3));
      if((i+2*j)%3===0)c.stroke();
    }
    for(let i=0;i<68000;i++){
      c.fillStyle=i%2?'#2b203433':'#f9b59c33';
      c.fillRect(random()*2048,random()*2048,1+random()**5*16,1+random()*3);
    }
    c.save();
    c.globalCompositeOperation='multiply';
    for(let y=0;y<2048;y+=128)for(let x=0;x<2048;x+=256){
      c.drawImage(finish.image,x,y,256,128);
    }
    c.restore();
    // Paired rubber scuffs bend into the pickup bay.
    for(const x of [1190,1211,1340,1361]){
      c.strokeStyle='#25192c42';c.lineWidth=7;
      c.beginPath();c.moveTo(x,685);c.quadraticCurveTo(x+21,403,x-203,317);c.stroke();
    }
    for(const b of [555,1430]){
      c.save();
      if(b===555){
        // Stop the safety stripe at either side of the service bay.
        c.beginPath(); c.rect(0,0,1040,2048); c.rect(1460,0,588,2048); c.clip();
      }
      c.fillStyle='#302437'; c.fillRect(0,b,2048,34);
      for(let i=0;i<52;i++){
        c.fillStyle='#fdd102'; c.beginPath();
        const x=i*41;
        c.moveTo(x,b+3); c.lineTo(x+19,b+3); c.lineTo(x+5,b+31); c.lineTo(x-14,b+31); c.fill();
      }
      c.fillStyle='#e7baa6'; c.fillRect(0,b-11,2048,3);
      for(let i=0;i<10;i++){
        c.fillStyle='#35293a'; c.fillRect(90+i*205,b+51,75,20);
        for(let j=0;j<13;j++){
          c.fillStyle='#786779'; c.fillRect(93+i*205+j*5.4,b+52,2,18);
        }
      }
      c.restore();
    }
    c.fillStyle='#f5c192aa';
    for(const y of [459,638])c.fillRect(1172,y,264,4);
    c.fillRect(1172,459,4,182);
    for(let i=0;i<16000;i++){
      c.fillStyle='#4b384c55';
      c.fillRect(random()*2048,random()*2048,2+random()*6,1+random()*3);
    }
  });
  const apron=new PlaneGeometry(48,46);
  concrete.repeat.y=46/48;
  const paving=new Mesh(apron,new MeshBasicMaterial({map:concrete}));
  paving.rotation.x=-Math.PI/2; paving.position.set(0,-.016,-1);
  paving.name='Dockyard loading apron';
  dock.add(paving);
  const coping=new Concrete(finish),wall=new Paint();
  for(const s of [-1,1]){
    const z=-1+s*23,x=s*24;
    for(let i=0;i<8;i++){
      const a=-24+i*6,b=-24+i*5.75;
      wall.skin([a,-1.27,z],[a+6,-1.27,z],[a+6,-.017,z],[a,-.017,z],0,0,1,1,.47);
      wall.skin([x,-1.27,b],[x,-1.27,b+5.75],[x,-.017,b+5.75],[x,-.017,b],0,0,1,1,.39);
      // The shipping lane and east return already have steel caps and
      // paired bitts in dockShips. Finish the remaining two faces here.
      if(s>0){
        coping.box(a+3,-.064,z,5.97,.15,.37,0xab8d82);
        ground.put(a+3,-.64,z+.16,.82,1.18,.26,ink);
        for(const h of [-.26,-.95])ground.put(a+3,h,z+.17,.85,.09,.28,rust);
        ground.put(a+3,.13,z-.35,.31,.32,.31,ink,'round');
        ground.put(a+3,.31,z-.35,.44,.1,.44,orange,'round');
      }else{
        coping.box(x,-.064,b+2.875,.37,.15,5.72,0xab8d82);
        ground.put(x-.16,-.64,b+2.875,.26,1.18,.82,ink);
        ground.put(x+.35,.13,b+2.875,.31,.32,.31,ink,'round');
        ground.put(x+.35,.31,b+2.875,.44,.1,.44,orange,'round');
      }
    }
  }
  wall.mount(dock,'Dockyard tidal walls',marineConcrete());
  coping.mount(dock,'Dockyard coping');
  dockShips(ground);
  ground.finish();

  const berth=fanBank(root,'z',-18);
  const portWorks=yard(berth);
  const hoist=new Cladding();
  port(portWorks,hoist);
  hoist.mount(berth,steelMap);
  portWorks.finish();
  for(const sign of [-1,1]){
    for(const end of [false,true]){
      const distance=end?14.6:9.05;
      const group=fanBank(root,end?'x':'z',sign*distance);
      group.position.set(end?sign*distance:0,0,end?0:sign*distance);
      group.rotation.y=end?-sign*Math.PI/2:sign>0?Math.PI:0;
      const s=yard(group);
      const {tier,mount}=freightRow(group);
      perimeter(root,end,sign,random,finish);
      if(end){
        for(const k of [-1,1]){
          lights(s,k*8.34,-2.14);
          // Leave the ship-side loading lane open from the corner to the basket.
          if(sign===1&&k===-1)continue;
          tier(k*6.15,-2.64,k===sign?(sign>0?[blue,orange,red]:[red,blue]):sign>0?[red,blue]:[orange,red,blue],false,sign>0?-1:0);
          tier(k*7.45,-5.13,[red,blue,orange,blue]);
          tier(k*4.29,-5.17,[blue,red,orange],true);
        }
        if(sign===-1){
          tier(0,-3.2,[orange,blue]);
          tier(0,-5.86,[red,orange,blue]);
        }
        // Wrap the four corners with cross-stacked freight. The inner
        // stacks overlap the ends of the rear row in perspective.
        for(const k of [-1,1]){
          const open=sign>0&&k<0?1:0;
          tier(k*12.42,-2.86,k===sign?[red,orange]:[blue,red,orange],false,open);
          tier(k*13.66,-5.62,k===sign?[blue,red,blue]:[orange,blue],false,open);
        }

      }else{
        tier(-11.35,-2.58,[blue,orange]);
        tier(-11.37,-5.1,[orange,red,blue]);
        tier(-7,-2.61,[red,blue],true);
        tier(-2.66,-2.63,[red]);
        tier(14.15,-2.62,[orange,blue],true);
        tier(11.62,-2.62,[red],true);
        if(sign>0){
          tier(5.42,-2.57,[blue,red]);
          tier(1.53,-5.21,[orange,blue,red]);
          tier(-4.65,-5.21,[blue,red]);
          // Seal off the landward side beyond the truck lanes.
          tier(-13.8,-9.52,[red,blue,orange]);
          tier(-7.63,-9.52,[blue,orange]);
          tier(7.54,-9.52,[red,orange,blue]);
          tier(13.71,-9.52,[orange,red]);
        }else dockPickup(s,6.65,distance-13.08);
        for(const k of [-1,1])lights(s,k*13.43,-1.93);
      }
      s.put(0,.57,-8.99,2*(end?9:14.5),.073,.084,ink);
      for(let i=end?-9:-14;i<=(end?9:14);i+=2){
        s.put(i,.34,-8.99,.17,.69,.18,ink);
        s.put(i,.66,-8.99,.19,.12,.2,orange);
      }
      mount(steelMap);
      s.finish();
    }
  }
}
