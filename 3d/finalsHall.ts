import { Color } from 'three';
import { type Gallery, type Point, shade, sides } from './bowlGallery';

const gold=0xfdd102, ink=0x0b1222, velvet=0x14203b, polish=0xfffae8, black=0x060b16;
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
  g.box(0,.889,.449,1.039,.289,.046,metal(.64));
  g.lettering(0,.892,.475,.989,.251,'CHAMPIONS','#fdd102','#101931');
}

// Laurel leaves lean away from the stalk. A ridged face and a darker
// underside keep the two rows separate when the camera comes around.
function laurels(g:Gallery,x:number,y:number,z:number,r:number) {
  for (const s of sides) {
    const pos=(u:number,w=0,lift=0):Point=>[x+s*r*(.154+sin(u)*(.84+w)),
      y-r*cos(u)*(.87+w),z+r*(.171*sin(u)+lift)];
    for(let i=0;i<11;i++) {
      const t=i*.182;
      g.rod(pos(t),pos(t+.182),r*.026,metal(.64));
      for(const flip of sides) {
        const root=pos(t),mid=pos(t+.119,flip*.131,.055);
        const low=pos(t+.056,flip*.172), high=pos(t+.172,flip*.074), tip=pos(t+.276,flip*.229);
        g.quad(root,low,tip,mid,gold,.62);
        g.quad(root,mid,tip,high,gold,1.07);
      }
    }
  }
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

function showcase(g:Gallery) {
  g.place(0,0,-10.8);
  g.box(0,1.93,-5.402,10.8,4.038,2.034,black);
  g.box(0,.071,-1.956,10.8,.394,5.817,ink);
  g.box(0,3.879,-2.827,10.8,.344,5.802,velvet);
  g.box(0,3.822,-.22,10.66,.393,.887,ink);
  g.box(0,3.714,.281,10.66,.057,.125,gold);
  g.box(0,1.839,-.96,3.483,3.748,1.398,ink);
  g.box(0,3.91,-1.647,3.578,1.346,2.963,velvet);
  for (const s of sides) {
    // Fan-shaped stepped crown in front of the recessed trophy alcove.
    for (let i=0;i<6;i++) {
      const u=s*(.161+i*.28), h=4.882-.162*i, d=.138-.073*i;
      g.box(u,h*.5,d,.281,h,.791,0x1b2c4d);
      g.box(u,h-.049,d+.306,.279,.127,.211,metal(.92));
      g.box(u,h-.272,d+.412,.035,.37,.033,gold);
      g.box(u,h-1.253,d+.401,.012,1.604,.028,metal(.23));
    }
    // Two tiers with the center line of the dais well clear of the seats.
    const x=s*3.574;
    g.box(x,1.904,-3.697,3.578,3.914,1.619,black);
    for (let j=0;j<3;j++) {
      const y=.396+j*.609,z=-.209-j*.933;
      g.box(x,y-.217,z-.243,3.591,.433,1.083,velvet);
      g.box(x,y-.079,z+.238,3.51,.039,.111,metal(.45));
      for (let i=0;i<4;i++) {
        const a=x+(i-1.5)*.664;
        g.box(a,y+.321,z-.459,.599,.634,.256,0x284074);
        g.box(a,y+.189,z-.188,.571,.378,.477,0x243968);
        g.guest(a,y+.012,z,(i*3+j*4+(s+1))%10,.74-.122*j,0xffede2,1.298);
      }
    }
    g.box(x,.552,.411,3.398,1.104,.338,0x141f3c);
    g.box(x,1.066,.422,3.429,.055,.4,metal(.73));
    for(let j=0;j<4;j++) {
      const a=x+(j-1.5)*.632;
      g.box(a,.54,.597,.225,.225,.047,gold,PI/4);
      g.box(a,.54,.622,.177,.177,.043,ink,PI/4);
      g.box(a,.54,.651,.075,.075,.034,metal(.82),PI/4);
    }
    g.box(s*5.361,1.918,-2.039,.111,4.074,5.003,velvet);
    g.box(x,3.567,-.312,3.237,.164,1.189,black);
    for(let j=-1;j<=1;j++)
      g.rod([x+j*.713,3.453,-.461],[x+j*.713,3.494,-.461],.295,polish);
    pier(g,s*5.081,.235,4.128,.726);
    pier(g,s*1.986,.269,4.253,.512);
    // Brass posts and drooping velvet cord on either side of the steps.
    for(const a of [1.538,2.791,4.181]) {
      g.rod([s*a,0,1.593],[s*a,.094,1.593],.296,metal(.48));
      g.rod([s*a,.081,1.593],[s*a,.92,1.593],.063,gold);
      g.rod([s*a,.883,1.593],[s*a,1.01,1.593],.139,polish);
    }
    for (const [a,b] of [[1.538,2.791],[2.791,4.181]]) {
      const cord=(i:number):Point=>[s*(a+(b-a)*i/8),.864-.296*sin(i*PI/8),1.593];
      for(let i=0;i<8;i++) g.rod(cord(i),cord(i+1),.084,0x8c2345);
    }
    // The LED line resumes outside the private boxes. Three plinths
    // separate the screens and give them a profile from the baseline.
    for(let i=0;i<2;i++) {
      const a=s*(7.547+4.321*i);
      g.box(a,.604,.337,4.317,1.208,.547,ink);
      g.ribbon(a,.623,.619,4.034,1.028);
      g.box(a,1.181,.44,4.29,.044,.446,metal(.77));
      g.box(a,.082,.582,4.37,.048,.127,metal(.46));
      g.box(s*(9.689+4.321*i),.644,.475,.223,1.286,.534,0x202f49);
      g.box(s*(9.689+4.321*i),1.231,.475,.281,.178,.559,gold);
    }
  }
  // Winner's crown. The diamond is a dark velvet recess behind the ball.
  for(const [size,tint,z] of [[2.641,metal(.42),.47],[2.559,gold,.499],[2.464,ink,.534],
      [2.326,velvet,.565],[2.134,black,.609]] as const) g.box(0,2.385,z,size,size,.178,tint,PI/4);
  laurels(g,0,2.088,.756,1.073);
  g.place(0,0,-9.9);
  trophy(g);
}

// End galleries open to the floor with seating under the awning.
function endGallery(g:Gallery,end:number) {
  g.place(end*16.2,0,-end*8.1,-end*PI/2);
  g.box(0,2.216,-4.36,5.4,4.556,4.05,velvet);
  g.box(0,.246,-.82,5.4,.591,2.561,ink);
  g.box(0,.827,-1.52,5.4,.581,1.749,0x203967);
  g.box(0,3.846,-1.515,5.356,.337,3.78,ink);
  g.box(0,3.73,.371,5.382,.084,.131,gold);
  g.box(0,4.132,-2.06,5.402,.37,4.281,velvet);
  for(let j=0;j<2;j++) {
    const z=.121-j*1.04;
    for(let i=0;i<6;i++) {
      const x=(i-2.5)*.651;
      g.box(x,.894+.57*j,z-.339,.641,.582,.396,0x304777);
      g.guest(x,.563+.57*j,z-.167,(i*7+3*j+end+1)%10,.78-.19*j,0xfff3da,1.299);
    }
  }
  for(const s of sides) {
    g.box(s*2.663,1.879,-1.017,.11,3.758,3.41,ink);
    pier(g,s*2.36,.116,4.294,.587);
  }
  g.box(0,.514,.39,4.481,.962,.392,ink);
  g.box(0,1.056,.394,4.493,.069,.439,gold);
  g.ribbon(0,.529,.594,4.14,.759);
  g.box(0,4.74,-.619,5.35,1.407,1.619,ink);
  for (let j=-1;j<=1;j++) {
    pennant(g,j*1.349,4.429,.613,1.033,1.743-(j===0?0:.33));
    g.box(j*1.349,5.283,.373,.717,.123,.677,metal(.62));
  }
  g.box(0,5.502,-.288,5.316,.157,2.061,velvet);
  g.box(0,5.529,.718,5.261,.064,.111,gold);

  // Light the route into the gallery. The winning team enters under
  // a second, stepped proscenium aligned to the original passage.
  g.place(end*16.2,0,-end*2.7,-end*PI/2);
  for (const s of sides) {
    g.box(s*2.205,3.262,.289,.718,.788,.397,ink);
    for(let i=0;i<4;i++) {
      const h=1.09-i*.243;
      g.box(s*(1.912+i*.198),3.052+h*.5,.471,.117,h,.161,metal(.9-i*.107));
    }
    g.box(s*1.774,1.461,.373,.11,2.913,.126,gold);
    g.box(s*1.704,1.461,.397,.025,2.913,.056,polish);
    for (let i=0;i<6;i++)g.box(s*1.295,.019,-.49-.951*i,.101,.031,.684,metal(.92));
  }
  g.lettering(0,3.348,.19,3.361,.521,'F I N A L S','#fdd102','#0b1222');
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
  showcase(g);
  for(const side of sides) {
    endGallery(g,side);
    // Supported from the long floodlight rail over the wing seats.
    g.place(0,0,-10.64);
    for(let j=0;j<3;j++) {
      const x=side*(8.38+2.74*j);
      pennant(g,x,7.016,-.28,1.556,2.259-(j%2)*.31);
      for(const s of sides)g.rod([x+s*.678,7.869,-.277],[x+s*.678,7.869,.062],.053,metal(.51));
    }
  }
}
