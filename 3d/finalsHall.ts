import { Color } from 'three';
import { type Gallery, type Point, shade, sides } from './bowlGallery';

const gold=0xfdd102, ink=0x0b1222, velvet=0x14203b, polish=0xfffae8;
const {sin,cos,PI}=Math;
const metal=(level:number)=>level>1
  ? new Color(gold).lerp(new Color(polish),Math.min(1,level-1))
  : shade(gold,level);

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

// The crown and runway follow the tunnel's diagonal frame.
export function finalsEntrance(g:Gallery) {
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
  // A low run of cabinets keeps the whole front row visible.
  g.place(0,0,-10.8);
  for(const side of sides) {
    for(let i=0;i<3;i++) {
      const x = side*(2.332+i*4.664);
      g.box(x,.604,.337,4.66,1.208,.547,ink);
      g.ribbon(x,.623,.619,4.466,1.028);
      g.box(x,1.181,.44,4.63,.044,.446,metal(.77));
      g.box(x,.082,.582,4.66,.048,.127,metal(.46));
      g.box(side*(i+1)*4.664,.643,.475,.169,1.286,.534,0x202f49);
    }
  }
  g.box(0,.614,.655,3.354,.996,.056,ink);
  g.lettering(0,.61,.69,3.286,.854,'F I N A L S','#fdd102','#0b1222');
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
