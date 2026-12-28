import { CanvasTexture, SRGBColorSpace } from 'three';
import type { Paint, Rand } from './platformMesh';

const tau=Math.PI*2;

// One sunlit plane-tree spray. The compact ink shapes occupy the interior,
// with an irregular edge of lobed leaves and gaps to the sky.
export function summerLeaves(rand:Rand) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=384;
  const c=canvas.getContext('2d')!;
  const blade=new Path2D('M-9 0 L-5 -5 L-5 -3 L1 -7 L1 -3 L12 -2 L4 3 L4 5 L-3 4 L-5 6 Z');
  const leaf=(x:number,y:number,size:number,color:string)=>{
    c.save();
    c.translate(x,y);
    c.rotate((rand()-.5)*2.85);
    c.scale(size,size);
    c.fillStyle=color;
    c.fill(blade);
    c.restore();
  };
  for(let i=0;i<53;i++){
    const a=tau*i*.382;
    const d=124*Math.sqrt(rand());
    const x=192+Math.cos(a)*d, y=196+Math.sin(a)*d;
    c.fillStyle=y>190?'#183f39':'#405b22';
    c.beginPath();
    c.ellipse(x,y,32+rand()*14,22+rand()*13,a,0,tau);
    c.fill();
  }
  const colors=['#173731','#215034','#3d6722','#678728','#93b52b','#bad74a','#def17b'];
  for(let i=0;i<92;i++){
    const a=tau*i*.382;
    const d=145*Math.sqrt(rand());
    const x=192+d*Math.cos(a), y=192+d*Math.sin(a);
    const gap=rand()*2-1;
    for(let j=0;j<22;j++){
      const u=x+61*rand()-30, v=y+51*rand()-26;
      const light=3+(170-v)/69+(u-192)/208+rand()*1.64-1.08+gap;
      leaf(u,v,.55+rand()*.89,colors[Math.min(6,Math.max(0,Math.round(light)))]);
    }
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  return map;
}

export function foliage(leaves:Paint,x:number,y:number,z:number,r:number,light:number,rand:Rand) {
  const a=rand()*tau;
  for(let i=0;i<3;i++){
    leaves.spray(x,y,z,r*(1+rand()*.15),r*(.53+rand()*.39),
      a+2.09*i,r*(rand()*.7-.35),light*(.77+rand()*.34));
  }
  leaves.spray(x,y+r*.21,z,r*.82,r*.57,a+1,r*.23,light*1.05);
}
