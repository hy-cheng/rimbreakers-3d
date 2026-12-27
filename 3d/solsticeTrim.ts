import { Color } from 'three';
import { type Gallery, type Point, sides, shade } from './bowlGallery';

const coral=0xff6249, blush=0xff87aa, berry=0xeb459e;
const pool=0x58e3f4, lilac=0x8567dd, mist=0x768ad6, royal=0x482976;
const velvet=0x251847, dusk=0x15102d;
const {sin,cos,PI} = Math;

// Banded sunset. Each slat has real depth. Through the gaps the
// dark backing and inner rim remain visible from shallow angles.
function settingSun(g:Gallery,x:number,y:number,z:number,r:number) {
  const orbit=(a:number,t:number,d:number):Point=>[x+r*t*cos(a),y+r*t*sin(a),z+d*r];
  const n=24;
  for(let i=0;i<n;i++) {
    const a=i*PI*2/n, b=(i+1)*PI*2/n;
    const tint = new Color(lilac).lerp(new Color(pool),.5+.5*cos(a+.94));
    g.quad(orbit(a,.001,-.11),orbit(a,1.079,-.11),orbit(b,1.079,-.11),orbit(b,.001,-.11),velvet);
    g.quad(orbit(a,1.12,.12),orbit(a,1.12,-.63),orbit(b,1.12,-.63),orbit(b,1.12,.12),royal,.6+.21*sin(a));
    g.quad(orbit(a,.92,.12),orbit(a,1.12,.12),orbit(b,1.12,.12),orbit(b,.92,.12),tint,.26);
    g.quad(orbit(a,.92,.12),orbit(a,.92,-.12),orbit(b,.92,-.12),orbit(b,.92,.12),tint,.39);
    g.quad(orbit(a,1.015,.122),orbit(a,1.058,.122),orbit(b,1.058,.122),orbit(b,1.015,.122),tint);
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

export function sunPortico(g:Gallery) {
  for (const s of sides) {
    const x=s*2.151;
    g.box(x,3.214,.24,1.085,.958,.412,velvet);
    settingSun(g,x,3.212,.582,.431);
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
