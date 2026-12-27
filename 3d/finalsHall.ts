import { CatmullRomCurve3, Color, LatheGeometry, Mesh, MeshBasicMaterial, SphereGeometry,
  TubeGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Gallery, type Point, shade, sides } from './bowlGallery';

const gold=0xfdd102, ink=0x0b1222, velvet=0x14203b, polish=0xfffae8;
const {sin,cos,PI}=Math;
const trophyZ=-9.68;
const metal=(level:number)=>level>1
  ? new Color(gold).lerp(new Color(polish),Math.min(1,level-1))
  : shade(gold,level);

// A polished surface reflects the dark seating bowl, the bright floor
// and strips of overhead lights. Evaluate them per pixel so highlights
// travel around the trophy without a cubemap or a second scene render.
function polishedGold() {
  const material=new MeshBasicMaterial({toneMapped:false});
  material.customProgramCacheKey=()=> 'finals-polished-gold';
  material.onBeforeCompile=shader=>{
    const varyings='varying vec3 goldNormal, goldEye, ballPoint; varying float goldHeight;\n';
    shader.vertexShader=varyings+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      goldNormal=normalize(normalMatrix*normal);
      goldEye=-mvPosition.xyz;
      goldHeight=position.y;
      ballPoint=uv.x<0. ? normal : vec3(0.);
    `);
    shader.fragmentShader=varyings+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 n=normalize(goldNormal), eye=normalize(goldEye);
      vec3 ray=reflect(-eye,n)*mat3(viewMatrix);
      float rim=pow(1.-clamp(dot(n,eye),0.,1.),3.);
      float high=smoothstep(-.16,.58,ray.y);
      float floorLight=smoothstep(.12,.75,-ray.y);
      vec3 amber=vec3(.19,.044,.004);
      vec3 finish=mix(amber,vec3(1.,.615,.024),high);
      finish+=vec3(.68,.299,.015)*floorLight;
      float rail=1.-smoothstep(.018,.09,abs(ray.y+.22));
      finish+=vec3(.65,.333,.036)*rail;
      // Two banks of rectangular softboxes and a narrower edge light.
      float panel=max(abs(ray.x+.44)*1.9,abs(ray.y-.67)*3.8);
      float strip=max(abs(ray.x-.79)*5.,abs(ray.y-.3)*1.25);
      float shine=(1.-smoothstep(.41,.68,panel))+.74*(1.-smoothstep(.24,.57,strip));
      shine*=smoothstep(-.1,.36,ray.z);
      finish=mix(finish,vec3(1.,.967,.76),shine);
      finish+=vec3(.59,.36,.085)*pow(max(0.,dot(ray,normalize(vec3(-.7,.36,-.59)))),12.);
      finish=mix(finish,vec3(1.,.74,.15),.72*rim);

      // The ball's two great circles and curved side channels are fixed
      // in object space. Filter the engraved edges at broadcast distance.
      vec3 p=ballPoint;
      p.xy=mat2(.94,.341,-.341,.94)*p.xy;
      p.yz=mat2(.98,.199,-.199,.98)*p.yz;
      float seam=min(min(abs(p.x),abs(p.y)),abs(abs(p.x)-.64+.46*p.y*p.y));
      float aa=clamp(fwidth(seam)*.53,.002,.045);
      float cut=1.-smoothstep(.024-aa,.024+aa,seam);
      float bevel=1.-smoothstep(.036-aa,.036+aa,seam);
      if(dot(p,p)>.5){
        finish+=vec3(.44,.34,.095)*bevel;
        finish=mix(finish,vec3(.058,.017,.002),cut*.95);
        finish*=.63+.37*smoothstep(1.99,2.09,goldHeight);
      } else {
        // Occlusion at the plinth and under the rolled lip of the cup.
        float foot=smoothstep(1.04,1.13,goldHeight);
        float collar=1.-smoothstep(.015,.084,abs(goldHeight-1.72));
        finish*=(.38+.62*foot)*(1.-.58*collar);
        finish*=.62+.38*smoothstep(-.84,.14,ray.x);
      }
      outgoingLight=finish;
      #include <opaque_fragment>
    `);
  };
  return material;
}

function trophy(g:Gallery) {
  const ball=new SphereGeometry(.506,80,48);
  // The metal has no texture coordinates. Negative U identifies the
  // engraved surface after batching the ball, turned body and handles.
  const uv=ball.getAttribute('uv');
  for(let i=0;i<uv.count;i++) uv.setX(i,-1);
  ball.translate(0,2.324,0);
  const profile=[
    [0,1.035],[.39,1.035],[.416,1.049],[.427,1.068],[.427,1.123],
    [.42,1.138],[.39,1.155],[.356,1.16],[.356,1.179],[.37,1.19],
    [.37,1.202],[.354,1.214],[.28,1.226],[.212,1.257],[.163,1.312],
    [.136,1.377],[.118,1.484],[.119,1.553],[.13,1.611],[.155,1.653],
    [.188,1.674],[.196,1.69],[.196,1.705],[.18,1.718],[.18,1.742],
    [.224,1.756],[.279,1.792],[.33,1.85],[.367,1.917],[.402,1.951],
    [.415,1.966],[.415,1.985],[.4,1.997],[.36,1.998],[0,1.998],
  ];
  const stem=new LatheGeometry(profile.map(([r,y])=>new Vector2(r,y)),80);
  const parts: (SphereGeometry | LatheGeometry | TubeGeometry)[]=[ball,stem];
  for(const side of sides) {
    const path=new CatmullRomCurve3([
      [.17,1.31],[.31,1.39],[.492,1.56],[.611,1.81],[.624,1.987],
      [.57,2.051],[.493,2.037],[.38,1.952],
    ].map(([x,y])=>new Vector3(side*x,y,0)));
    parts.push(new TubeGeometry(path,48,.034,12,false));
  }
  const prize=new Mesh(mergeGeometries(parts),polishedGold());
  prize.name='Finals trophy';
  prize.position.set(0,0,trophyZ);
  g.group.add(prize);
  for(const part of parts) part.dispose();
  g.box(0,.823,.449,1.039,.289,.046,metal(.64));
  g.lettering(0,.823,.475,.989,.251,'CHAMPIONS','#fdd102','#101931');
}

function velvetBarrier(g:Gallery) {
  const width=1.14, front=.83, rear=-.26;
  function rope(x:number,z:number,dx:number,dz:number,sag:number) {
    const point=(t:number,h:number):Point=>[x+t*dx,.887-4*sag*t*(1-t)+h,z+t*dz];
    for(let i=0;i<16;i++) {
      for(const [h,d,c] of [[-.019,.078,0x6a0925],[.006,.079,0xce1432],[.038,.024,0xff5861]]) {
        g.rod(point(i/16,h),point((i+1)/16,h),d,c);
      }
    }
  }
  for(const side of sides) {
    const x=side*width;
    for(const z of [front,rear]) {
      const band=(a:number,b:number,d:number,light:number)=>
        g.rod([x,a,z],[x,b,z],d,metal(light));
      band(.008,.054,.285,.53);
      band(.054,.084,.245,1.25);
      band(.084,.145,.139,.83);
      band(.145,.86,.064,.92);
      band(.846,.924,.113,1.18);
      band(.924,.966,.072,.53);
      for(let i=-4;i<=4;i++) band(1.03+i*.016,1.046+i*.016,.15*Math.sqrt(1-(i/4.6)**2),.88+i*.115);
    }
    rope(x,rear,0,front-rear,.196);
  }
  rope(-width,front,2*width,0,.46);
}

function pier(g:Gallery,x:number,z:number,h:number,width:number) {
  const w=width;
  g.box(x,h*.5,z,w,h,.847,ink);
  g.box(x,.275,z,w*1.22,.55,1.124,velvet);
  g.box(x,.13,z,w*1.28,.048,1.164,metal(.85));
  g.box(x,.571,z,w*1.19,.061,1.075,metal(.56));
  for (let i=-2;i<=2;i++) {
    const d=z+.419-.065*Math.abs(i);
    const k=h-.201*Math.abs(i)-.65;
    const u=x+i*w*.181;
    g.box(u,.618+k*.5,d,w*.164,k,.321,metal(i%2?.26:.54));
    g.box(u-w*.063,.618+k*.5,d+.157,w*.03,k,.036,metal(i===2?1:.87));
    g.box(u+w*.061,.618+k*.5,d+.158,w*.02,k,.016,metal(.07));
    g.box(u,k+.643,d,w*.165,.079,.39,polish);
    g.box(u,k+.773,d-.045,w*.163,.176,.299,metal(.76));
  }
  for(let j=0;j<2;j++)g.box(x,h-.814-j*.114,z+.566,w*1.04,.051,.081,metal(j?.67:.19));
}

function pennant(g:Gallery,x:number,y:number,z:number,w:number,h:number) {
  g.rod([x-w*.62,y,z],[x+w*.62,y,z],.062,metal(.75));
  const hem = (t:number,up:number,fwd=0):Point=>[x+w*t,y+up-h+h*Math.abs(t)*.313,z-.118*cos(t*5)+fwd];
  const top=(t:number):Point=>[x+w*t,y-.043,z-.037*cos(t*5)];
  for(let j=0;j<12;j++) {
    const a=j/12-.5,b=(j+1)/12-.5;
    g.quad(hem(a,0),hem(b,0),top(b),top(a),0x253967,.66-.261*sin(29*a));
    g.quad(hem(a,.032,.007),hem(b,.032,.007),hem(b,.113,.005),hem(a,.113,.005),gold);
    g.quad(hem(a,.165,.009),hem(b,.165,.009),hem(b,.182,.009),hem(a,.182,.009),gold,.56);
  }
  // Embossed three-point crown, pinned by two grommets to the rail.
  const v=y-.421*h, p=z+.044;
  for(const s of sides) {
    g.rod(top(s*.434),[x+s*w*.434,y+.867,z],.025,metal(.51));
    g.quad([x,v-.18*w,p],[x+s*.241*w,v-.18*w,p],[x+s*.34*w,v+.16*w,p],[x+s*.124*w,v-.043*w,p],gold);
    g.quad([x,v+.279*w,p],[x+s*.18*w,v-.042*w,p],[x+s*.129*w,v-.141*w,p],[x,v-.175*w,p],
      s>0 ? metal(1.4) : gold);
    g.box(x+s*w*.34,v+w*.16,p,.062*w,.062*w,.021,polish,PI/4);
  }
  g.box(x,v-.216*w,p,.483*w,.032*w,.026,gold);
  g.box(x,v-.096*w,p+.016,w*.089,w*.089,.025,ink,PI/4);
}

// The Finals lintel fits under the first occupied row above the bend.
export function finalsEntrance(g:Gallery, mouth:number) {
  g.box(0,2.72,mouth+.055,2.94,.43,.15,ink);
  g.lettering(0,2.72,mouth+.14,2.49,.35,'F I N A L S','#fdd102','#0b1222');
  for (const s of sides) {
    g.box(s*1.24,1.25,mouth+.04,.055,2.5,.06,gold);
    for (let i=0;i<3;i++)
      g.box(s*(1.36+i*.11),2.7,mouth+.12,.061,.43-i*.09,.045,metal(.9-i*.14));
    for (let i=0;i<5;i++) {
      const z=mouth-.57-i*.9;
      g.box(s*1.14,.013,z,.055,.015,.56,metal(.9));
      g.box(s*1.224,1.17,z,.032,2.28,.056,polish);
    }
  }
}

export function finalsHall(g:Gallery,near:boolean) {
  if (near) {
    g.place(0,0,10.43,PI);
    for (const s of sides) {
      pier(g,s*3.428,.138,1.403,.434);
      g.box(s*1.655,.509,.145,3.117,1.017,.55,velvet);
      g.ribbon(s*1.655,.507,.428,3.063,.932);
    }
    g.box(0,.537,.535,2.28,.923,.211,ink);
    g.lettering(0,.536,.645,2.129,.767,'FINALS','#fdd102','#0b1222');
    return;
  }
  // A low run of cabinets keeps the whole front row visible.
  g.place(0,0,-10.8);
  for(const side of sides) {
    const x = side*2.332;
    g.box(x,.604,.337,4.66,1.208,.547,ink);
    g.ribbon(x,.623,.619,4.466,1.028);
    g.box(x,1.181,.44,4.63,.044,.446,metal(.77));
    g.box(x,.082,.582,4.66,.048,.127,metal(.46));
    g.box(side*4.664,.643,.475,.169,1.286,.534,0x202f49);
  }
  for(const side of sides) {
    g.box(side*2.68,.614,.655,2.14,.848,.056,ink);
    g.lettering(side*2.68,.61,.69,2.02,.61,'F I N A L S','#fdd102','#0b1222');
  }
  // Keep the presentation on the apron, clear of the seating behind the board.
  g.place(0,0,trophyZ);
  g.box(0,.476,0,1.27,.952,.883,velvet);
  g.box(0,.102,0,1.44,.204,1.034,ink);
  g.box(0,.197,0,1.455,.044,1.047,metal(.83));
  g.box(0,.582,0,1.288,.048,.907,metal(.48));
  g.box(0,.999,0,1.38,.087,.972,metal(.95));
  g.box(0,1.042,0,1.316,.009,.916,ink);
  trophy(g);
  velvetBarrier(g);
  for(const side of sides) {
    // Supported from the long floodlight rail over the wing seats.
    g.place(0,0,-10.64);
    for(let j=0;j<3;j++) {
      const x=side*(8.38+2.74*j);
      pennant(g,x,7.016,-.28,1.556,2.259-(j%2)*.31);
      for(const s of sides)g.rod([x+s*.678,7.869,-.277],[x+s*.678,7.869,.062],.053,metal(.51));
    }
  }
}
