import { type Gallery, type Point, sides } from './bowlGallery';

const coral=0xff6249, blush=0xff87aa, berry=0xeb459e;
const pool=0x58e3f4, velvet=0x251847, dusk=0x15102d;
const {sin,cos,PI} = Math;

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
