import { Color } from 'three';
import { type Gallery, type Point, shade, sides } from './bowlGallery';

const gold=0xfdd102, ink=0x0b1222, velvet=0x14203b, polish=0xfffae8;
const {sin,cos,PI}=Math;
const metal=(level:number)=>level>1
  ? new Color(gold).lerp(new Color(polish),Math.min(1,level-1))
  : shade(gold,level);

// Turned stem and stamped rings. Bake the bright strip from the house
// lights into the facets. The recessed channels round the basketball
// follow a second axis, pitched forwards and turned towards the benches.
function trophy(g:Gallery) {
  const center=2.324, radius=.506;
  const profile=[
    [1.035,.232],[1.062,.405],[1.142,.405],[1.174,.352],[1.195,.352],
    [1.206,.287],[1.264,.269],[1.287,.182],[1.437,.125],[1.643,.117],
    [1.714,.154],[1.736,.236],[1.821,.318],[1.868,.322],[1.944,.357]
  ];
  const ring=(a:number,i:number):Point=>[sin(a)*profile[i][1],profile[i][0],cos(a)*profile[i][1]];
  const globe=(a:number,b:number):Point=>[radius*cos(b)*sin(a),center+radius*sin(b),radius*cos(b)*cos(a)];
  for(let i=0;i<40;i++) {
    const a=PI*i/20,b=PI*(i+1)/20;
    const band=cos(a*3+.67), stripe=cos(a*6.0-2.31);
    const specular=.52+.29*band+.13*stripe+(stripe>.76?.66:0);
    for (let j=0;j<profile.length-1;j++) {
      const exposure=[.62,.89,1.39,.17,.43,1,.59,.86,.76,.36,.86,1.26,.74,1.4][j];
      g.quad(ring(a,j),ring(b,j),ring(b,j+1),ring(a,j+1),metal(specular*exposure));
    }
    for(let j=-10;j<10;j++) {
      const lo=j*PI/20, hi=(j+1)*PI/20;
      const refl = sin(hi)*.8+cos(hi)*cos(a+.56)*.57;
      const light = (.53+.29*sin(hi)+.091*band)+.18*stripe
        +(refl>.936?.86:0)+(refl>.821?.362:0)+(refl<-.14?.21:0);
      g.quad(globe(a,lo),globe(b,lo),globe(b,hi),globe(a,hi),metal(light));
    }
  }
  const seam = (a:number,idx:number):Point => {
    const s = idx===0?0:idx===1?1:.55*(idx===2?1:-1)*(1-.64*sin(a)**2);
    const u=idx===1 ? cos(a) : s;
    const v=sin(a)*Math.sqrt(1-(idx<2?0:s*s));
    const w=idx===1?0:cos(a)*Math.sqrt(1-s*s);
    const x=.8*u+.6*w, z=.8*w-.6*u;
    return [(x*.94281+v/3)*.51,center+(v*.94281-x/3)*.51,z*.51];
  };
  for(let k=0;k<4;k++)for(let i=0;i<40;i++)
    g.rod(seam(PI*i/20,k),seam(PI*(i+1)/20,k),.019,metal(.092));
  // Two fluted prongs support the raised ball over the turned stem.
  for(const s of sides) {
    for(let j=0;j<3;j++) {
      const a:Point=[s*(.141+j*.023),1.252,-.022+j*.017];
      const b:Point=[s*(.339+j*.034),1.938,-.112+j*.039];
      g.rod(a,b,.041,[gold,metal(.52),polish][j]);
    }
  }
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
  g.place(0,0,-9.68);
  g.box(0,.476,0,1.27,.952,.883,velvet);
  g.box(0,.102,0,1.44,.204,1.034,ink);
  g.box(0,.197,0,1.455,.044,1.047,metal(.83));
  g.box(0,.582,0,1.288,.048,.907,metal(.48));
  g.box(0,.999,0,1.38,.087,.972,metal(.95));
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
