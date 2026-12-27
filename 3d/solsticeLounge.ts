import { Color } from 'three';
import { type Gallery, type Point, sides, shade } from './bowlGallery';

const coral=0xff6249, blush=0xff87aa, pearl=0xffedea, berry=0xeb459e;
const pool=0x58e3f4, lilac=0x8567dd, mist=0x768ad6, royal=0x482976;
const velvet=0x251847, dusk=0x15102d;
const {sin,cos,PI} = Math;

// A band with a rolled front edge and a shaded return following a curve.
// The two wings project furthest at the lounger seats then tuck back
// under the halo. Profile lights follow the same geometry.
function wing(g:Gallery,s:number) {
  const rail = (u:number,lift:number,depth:number):Point => [
    s*(1.13+4.26*u),lift+.29*sin(PI*u*1.33)-.07*u,depth+.49*sin(PI*u)
  ];
  const surface = (h1:number,h2:number,d1:number,d2:number,light:number,low:number) => {
    for(let j=0;j<18;j++) {
      const a=j/18, b=(j+1)/18;
      const c = new Color(light).lerp(new Color(low),a);
      g.quad(rail(a,h1,d1),rail(b,h1,d1),rail(b,h2,d2),rail(a,h2,d2),c,.77+.23*sin(a*4.6));
    }
  };
  surface(3.14,3.14,.15,-3.55,royal,velvet);
  surface(3.14,3.83,.15,.05,velvet,dusk);
  surface(3.83,3.83,.05,-4.25,lilac,royal);
  surface(3.15,3.245,.174,.168,blush,pool);
  surface(3.277,3.371,.162,.158,berry,0x3676d9);
  surface(3.389,3.682,.15,.124,royal,0x244873);
  surface(3.695,3.756,.126,.118,blush,pool);
  for(let j=0;j<10;j++) {
    const u=(j+.5)/10;
    g.rod(rail(u,3.122,.116),rail(u,3.112,-2.3),.072,j%2 ? 0x7378bc : 0x924584);
    g.rod(rail(u,3.109,-.22),rail(u,3.099,-.647),.071,pearl);
  }
  const p=(u:number,y:number,z:number):Point=>[s*(1.45+u*3.92),y,z+.4*sin(PI*u)];
  for(let i=0;i<18;i++) {
    const a=i/18,b=(i+1)/18;
    g.quad(p(a,.065,.178),p(b,.065,.178),p(b,.882,.138),p(a,.882,.138),dusk);
    g.quad(p(a,.882,.142),p(b,.882,.142),p(b,.882,-1.01),p(a,.882,-1.01),royal,.92);
    g.quad(p(a,.47,.178),p(b,.47,.178),p(b,.731,.158),p(a,.731,.158),0x38639f,.55+.35*sin(b*3));
    g.rod(p(a,.805,.162),p(b,.805,.162),.062,s<0?blush:pool);
    g.rod(p(a,1.141,.112),p(b,1.141,.112),.048,mist);
    if (i%3===0)g.rod(p(a,.874,.11),p(a,1.141,.112),.049,g.edge);
  }
  // Shallow box set into each tier, with a slotted rear light screen.
  g.box(s*3.29,.116,-1.4,4.15,.32,3.515,velvet);
  g.box(s*3.29,.38,-1.22,4.13,.274,3.13,royal);
  g.box(s*3.29,.843,-2.169,4.13,.68,1.61,velvet);
  for (let i=0;i<15;i++) {
    const x=s*(1.588+i*.252);
    const tone = new Color(s<0?blush:pool).lerp(new Color(lilac),i/14);
    g.box(x,2.25,-2.968,.187,2.76,.239,shade(tone,.28));
    g.box(x,2.15,-2.827,.037,1.89+.45*sin(i*1.276),.075,shade(tone,.74));
  }
  for (let j=0;j<2;j++) {
    const y=.52+.663*j;
    const z=-j*1.28;
    for (let i=0;i<5;i++) {
      const x=s*(1.927+i*.682);
      g.box(x,y+.333,z-.77,.621,.585,.173,0x2c214d);
      g.box(x,y+.624,z-.755,.601,.056,.179,0x64528f);
      g.box(x,y+.241,z-.548,.636,.443,.677,0x574985);
      g.guest(x,y+.01,z-.313,(3*i+6*j+(s+1))%10,.72+.11*j,s<0?0xffceeb:0xbdd9ff,1.26);
    }
  }
  g.box(s*5.34,1.771,-2.816,.104,3.84,5.964,velvet);
  g.box(s*5.193,1.58,-.08,.382,3.166,.364,0x3b305e);
  for(let j=0;j<8;j++) {
    g.box(s*5.185,.469+j*.299,.119,.355,.157,.084,shade(j>2 ? pool : lilac,.4+.075*j),.196*s);
  }
  g.rod([s*5.001,.073,.109],[s*4.958,2.87,.199],.046,0x88a9da);
}

// Banded sunset. Each slat has real depth. Through the gaps the
// dark backing and inner rim remain visible from shallow angles.
function settingSun(g:Gallery,x:number,y:number,z:number,r:number,small=false) {
  const orbit=(a:number,t:number,d:number):Point=>[x+r*t*cos(a),y+r*t*sin(a),z+d*r];
  const n=small ? 24 : 48;
  for(let i=0;i<n;i++) {
    const a=i*PI*2/n, b=(i+1)*PI*2/n;
    const tint = new Color(lilac).lerp(new Color(pool),.5+.5*cos(a+.94));
    g.quad(orbit(a,.001,-.11),orbit(a,1.079,-.11),orbit(b,1.079,-.11),orbit(b,.001,-.11),velvet);
    g.quad(orbit(a,1.12,.12),orbit(a,1.12,-.63),orbit(b,1.12,-.63),orbit(b,1.12,.12),royal,.6+.21*sin(a));
    g.quad(orbit(a,.92,.12),orbit(a,1.12,.12),orbit(b,1.12,.12),orbit(b,.92,.12),tint,.26);
    g.quad(orbit(a,.92,.12),orbit(a,.92,-.12),orbit(b,.92,-.12),orbit(b,.92,.12),tint,.39);
    g.quad(orbit(a,1.015,.122),orbit(a,1.058,.122),orbit(b,1.058,.122),orbit(b,1.015,.122),tint);
    if (!small && i%2===0) {
      const len= i%6===0 ? 1.46 : 1.285;
      g.quad(orbit(a-.035,1.09,-.155),orbit(a-.013,len,-.155),orbit(a+.013,len,-.155),
        orbit(a+.035,1.09,-.155),tint);
    }
  }
  const edge=(t:number,s:number,d:number):Point=>[x+s*r*Math.sqrt(.754-t*t),y+r*t,z+d*r];
  const colors=[0xba51f1,berry,0xff5285,0xff5473,0xff5d58,coral,0xff8369,0xffab8e,0xffd6cd];
  for (let i=0;i<9;i++) {
    const a=-.849+i*.19, b=a+.112+.009*i;
    const c=colors[i];
    for (const side of sides)
      g.quad(edge(a,side,.11),edge(a,side,-.092),edge(b,side,-.092),edge(b,side,.11),c,.53);
    g.quad(edge(b,-1,.11),edge(b,1,.11),edge(b,1,-.091),edge(b,-1,-.091),c,1.4);
    g.quad(edge(a,-1,.11),edge(a,1,.11),edge(a,1,-.091),edge(a,-1,-.091),c,.31);
    g.quad(edge(a,-1,.11),edge(a,1,.11),edge(b,1,.11),edge(b,-1,.11),c);
  }
}

export function sunLounge(g:Gallery) {
  g.place(0,0,-10.8);
  g.box(0,1.79,-4.721,10.8,3.827,3.41,dusk);
  g.box(0,1.944,-1.437,2.954,3.917,3.057,velvet);
  for (const side of sides) {
    wing(g,side);
    for (let j=0;j<5;j++) {
      const h=2.221+.354*j;
      g.box(side*(.307+.226*j),h/2,.129,.173,h,.362,0x382555);
      g.box(side*(.307+.226*j),h/2,.316,.076,h-.04,.029,j%2 ? lilac : berry);
    }
  }
  settingSun(g,0,2.794,.707,1.217);
  g.box(0,1.596,.709,3.951,.529,.313,dusk);
  g.box(0,1.335,.771,3.829,.06,.259,pool);
  g.lettering(0,1.605,.877,3.704,.474,'S O L S T I C E','#d9ffff','#15102d');
  for(let j=0;j<2;j++) {
    const y=3.764+j*.29, z=-3.128-j*1.13;
    g.box(0,y-.149,z,10.784,.296,2.155,velvet);
    g.box(0,y+.042,z,10.77,.09,2.15,0x4a487f);
    for(let i=0;i<14;i++)
      g.guest((i-6.5)*.726,y+.091,z+.15,(i*7+2*j)%10,.43,0xbfb6ff);
  }
  for(let i=0;i<13;i++) g.box((i-6)*.874,4.167,-2.347,.044,.793,.051,mist);
  for (const y of [4.192,4.548])g.rod([-5.35,y,-2.346],[5.35,y,-2.346],.043,0x9496cc);
  // A low inner wall keeps the seats above the folded fascia.
  g.box(0,3.768,-2.194,10.78,.633,.166,royal);
  g.box(0,4.035,-2.074,10.719,.071,.134,lilac);
}

export function sunPortico(g:Gallery) {
  for (const s of sides) {
    const x=s*2.151;
    g.box(x,3.214,.24,1.085,.958,.412,velvet);
    settingSun(g,x,3.212,.582,.431,true);
    for(let j=0;j<6;j++) {
      const u=j/5;
      g.rod([s*(1.73+u*.876),2.72,.187],[s*(.66+u*.947),3.944,.238],.056,shade(blush,.49));
    }
    g.box(s*1.761,1.426,.386,.078,2.844,.099,pool);
    g.box(s*2.663,1.681,.24,.103,3.422,.33,mist);
  }
  // Elliptical crown with an open soffit. Follow the entry frame round
  // the corner and light the visible back edge above the tunnel.
  for(let i=0;i<20;i++) {
    const at=(j:number,y:number,z:number):Point=>[2.702*cos(j*PI/20),y+.642*sin(j*PI/20),z+.254*sin(j*PI/20)];
    g.quad(at(i,3.49,.347),at(i+1,3.49,.347),at(i+1,3.93,.347),at(i,3.93,.347),royal);
    g.quad(at(i,3.93,.347),at(i+1,3.93,.347),at(i+1,3.93,-.576),at(i,3.93,-.576),lilac,.67);
    g.rod(at(i,3.881,.364),at(i+1,3.881,.364),.064,i<10 ? pool : blush);
    g.rod(at(i,3.592,.364),at(i+1,3.592,.364),.051,mist);
  }
  g.box(0,3.039,.328,3.409,.119,.28,velvet);
  for (const s of sides) {
    g.box(s*1.322,.019,-2.91,.211,.039,5.738,royal);
    g.box(s*1.322,.042,-2.91,.051,.008,5.731,s>0?pool:blush);
  }
  g.box(0,3.343,.307,3.122,.526,.101,velvet);
  g.lettering(0,3.341,.361,2.947,.459,'SOLSTICE','#ffe1ec','#231836');
}

export function lowerWaves(g:Gallery,near:boolean) {
  const bend=(size:number,y:number,front:number,crest:number) => {
    const pos=(i:number,d:number):Point=>{
      const t=i/32;
      return [size*(2*t-1),y+.124*cos(t*6*PI)+d,front+.072*sin(t*4*PI)];
    };
    for (let i=0;i<32;i++) {
      g.quad(pos(i,-.209),pos(i+1,-.209),pos(i+1,.207),pos(i,.207),velvet);
      g.rod(pos(i,.154),pos(i+1,.154),.056,i%16<8 ? crest : pool);
    }
  };
  if (near) {
    g.place(0,0,10.8,PI);
    bend(15.72,.262,.363,berry);
    for(const s of sides) {
      g.box(s*6.432,.519,.673,4.81,1.039,.366,dusk);
      g.ribbon(s*6.432,.548,.861,4.714,.796);
    }
    return;
  }
  for (const side of sides) {
    g.place(16.2*side,0,0,-side*PI/2);
    bend(5.389,.283,.414,coral);
    for (const s of sides) {
      const x=s*5.31;
      g.box(x,.614,.256,.28,1.228,.321,velvet);
      g.box(x,.64,.426,.093,1.166,.024,s*side<0?blush:pool);
    }
  }
}
