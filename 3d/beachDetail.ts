import { RepeatWrapping, type Object3D } from 'three';
import { Paint, type Paper, type Point } from './platformMesh';
import { scenicMap } from './scenicMap';

export function beachRandom(seed:number) {
  return () => (seed=seed*16807%2147483647)/2147483647;
}

// A horizontal sheet in world metres, with north (-Z) at the top of its map.
export function surface(p:Paint, x0:number, z0:number, x1:number, z1:number,
  y:number, u=1, v=1, light=1) {
  p.skin([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],0,0,u,v,light);
}

export function occlusion(c:Paper,x:number,z:number,w:number,h:number,alpha=.58) {
  c.save();
  c.translate(x,z);
  c.scale(w,h);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,'rgba(22,19,42,'+alpha+')');
  g.addColorStop(1,'rgba(22,19,42,0)');
  c.fillStyle=g;
  c.fillRect(-1,-1,2,2);
  c.restore();
}

// Keep the wire diamonds a fixed size in metres, even on partial fence runs.
export function wireMap() {
  const tex=scenicMap(256,256,c=>{
    c.lineWidth=3.4;
    for(let i=-8;i<16;i++){
      for(const dir of [-1,1]){
        c.strokeStyle=dir<0?'#384353':'#77818b';
        c.beginPath();
        c.moveTo(32*i,0);
        c.lineTo(32*i+dir*256,256);
        c.stroke();
      }
    }
  });
  tex.wrapS=tex.wrapT=RepeatWrapping;
  return tex;
}

export function fence(p:Paint,wire:Paint,x:number,z:number,u:number,v:number,
  lo:number,hi:number,color=0x394659) {
  const len=Math.hypot(u-x,v-z), n=Math.ceil(len/2.28);
  const pos=(t:number,y:number):Point=>[x+t*(u-x),y,z+t*(v-z)];
  for(const y of [lo+.08,hi])p.rod(pos(0,y),pos(1,y),.033,color);
  for(let i=0;i<=n;i++){
    const [a,,b]=pos(i/n,0);
    p.post(a,b,lo,hi+.07,.048,color);
    p.post(a,b,lo,lo+.13,.073,0x242f40);
    p.post(a,b,hi-.03,hi+.04,.055,0xb2bfbc);
  }
  wire.skin(pos(0,lo+.08),pos(1,lo+.08),pos(1,hi),pos(0,hi),0,0,len/1.05,(hi-lo-.08)/1.18);
}

// Cast the small street furniture and standing groups onto the same receiving
// plane in one batch. The source alpha is kept out of the court material.
export class Contact extends Paint {
  spot(x:number,z:number,w:number,d:number,y=-.024) {
    surface(this,x-w,z-d,x+w,z+d,y);
  }
  finish(group:Object3D) {
    super.mount(group,'Contact shadows',scenicMap(64,64,c=>occlusion(c,32,32,32,32,.72)),true);
  }
}
