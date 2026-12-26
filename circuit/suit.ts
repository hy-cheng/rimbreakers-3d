import {CanvasTexture,SRGBColorSpace,type BufferGeometry} from 'three';
import {bell,smooth} from '../toon/mesh';
import type {Body} from '../toon/roster';
type Ctx=CanvasRenderingContext2D;
const fill=(c:Ctx,tone:string,path:string)=>{
  c.fillStyle=tone;c.fill(new Path2D(path));
};
const dark='#08180FCA',deep='#07130EB0',light='#63836870',press='#9DB19568';

// Pressed darts radiate from the lower buttons. The pocket square,
// dropped lapel, keys and tie sample blank paper outside this cut.
export function jacket(){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=640;
  const c=canvas.getContext('2d')!;
  c.setTransform(16,0,0,-16,256,85*16);
  fill(c,deep,'M-14 61 Q-10 67 -5 67 Q-10 65 -14 61 M-13.4 67 C-11 72 -6 72 -3 72 Q-8 71.1 -10 69.6 Q-8 70 -6 69.8 Q-10 69 -13.4 65 M-13.6 58 Q-6 59 -.39 63 Q-3.3 60.6 -6.41 59.4 Q-2.1 59.9 -.55 59.17 Q-5.76 57.9 -8.4 58 L-3.34 55.12 L-6.51 56.32 L-8.69 56.29 L-4.25 50.1 Q-10.48 52 -13.6 58 M-1 54.8 L-4 49.81 L-1.4 51.11 Z');
  fill(c,light,'M-10.7 77 L-7.5 74.43 L-11.46 71.89 L-10.23 74.87 Z M-9.47 67.34 Q-6.83 70.11 -3.34 69.93 L-5.09 69.46 Q-6.27 68.54 -9.47 67.34 M-11 59 Q-7.87 65.45 -6.14 64.8 L-7.92 62.11 L-4.05 63.44 L-6.74 61.2 Z M-9.93 57.38 Q-7.84 54.75 -4.68 53.36 L-2.02 57.95 L-6.84 55.32 Z');
  fill(c,dark,'M-.4 60.86 Q6.3 58 10.6 60.65 L7.62 60.44 L10.58 57.15 L8.62 58.35 L12.22 53.51 L6.7 50.56 L2.16 57.63 L5.34 56.14 Z M3.63 66 Q7.65 68.2 11.64 65.82 L8.43 66.47 L9.17 65.45 Z M5.08 71.2 L11.39 73.4 L11.38 74.18 Z');
  fill(c,light,'M2.28 63.7 Q8.8 66 11.2 63.78 Q8.2 64.4 2.28 63.7 M-.3 56 L2.78 51 L-.49 47.09 Z M9.57 79 L12.04 77.4 L12.8 69 Z');
  fill(c,press,'M-11.34 80.16 L-4.41 82 L-5.77 80.75 L-10.41 79.14 Z');
  c.translate(32,0);
  fill(c,dark,'M-.23 82 L.18 82 L-.25 54 L-1.52 46 L-1.14 54.4 Z M-13 78 Q-.1 74 13 78 Q0 73.07 -13 78 M-13.5 68 L-7 73 L-11 68.18 L-2 71 L-10 67 Z M12.82 68.5 L6 71 L11.4 67 L6 66 L13.7 65.4 Z M-13.72 58 Q-4.1 64 3 62 Q-4 62 -12 56.44 M12 60 L4 61 L10 58.71 L5 58 L13 57 Z');
  fill(c,light,'M-10 79.78 Q-2 78.1 7.88 80.9 L-3.67 77.95 Z M-7.79 70.98 L-5.39 76.08 L-2.44 75 L-6.03 70.69 L-3.95 71 Z M6.6 74 L8.2 68.46 L3.37 73.47 Z M-12 60 Q-5 65.31 0 63.1 L-6.23 62.65 Z M.01 55 L2.48 49.64 L.02 46 Z');
  const texture=new CanvasTexture(canvas);
  texture.name='Brushed wool';texture.colorSpace=SRGBColorSpace;texture.anisotropy=4;
  return texture;
}

export function twill(c:Ctx,back:boolean){
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    if(back){
      fill(c,deep,'M1.35 45 L4.86 43.12 L8.14 45 L3.37 40.03 Z M9.47 40.28 Q10 35 4.64 32.4 L9.62 34.08 L3.11 31.3 L5.36 30.1 L2.62 27 L9.28 30 L5.96 30.76 L8.19 32.38 Z M1.6 19 L4.02 24 L1.74 29 Z M8.6 20.66 L5.49 12.36 L8.04 13.67 L5.71 9.87 L10.68 12.82 Z M1.58 12 L4.53 9.71 L2.49 10 L7.11 6.11 L1.87 7.08 Z');
      fill(c,light,'M6.98 44 L8.81 42 L6.31 35 L6.51 41 Z M2.52 36 Q2.96 33.3 5.62 31.98 L2.34 32.74 Z M3.08 28.17 L6.68 29.2 L5.9 27.72 L5.46 22.4 Z M8.31 23.85 L6.91 22.01 L5.9 15.74 Z M2.6 16.4 L6.76 11.47 L5.11 11.86 Z');
      c.restore();
      continue;
    }
    fill(c,deep,'M1.2 46.6 L6.35 41.16 L3.56 43.8 L1.76 39.71 Z M10 45 L8.2 35 L4.8 31.3 L7.64 32.6 L6.27 31 L9.1 30 L5.74 24 L8 26 L6.9 19.27 L9.44 23 Z M1.6 35 L5 30 L3.41 30 L5.7 24 L3.04 27 L1.84 22 Z M2 12 L8.57 17 L4 12 L7.13 13 L3.2 9 L6.56 10 L8.41 8 L6.42 5 L1 7 Z');
    fill(c,light,'M6 42 L7.8 37 L6 33 L5.89 37 L3.81 40 L6 38 Z M1.5 44 L3.11 38 L2.7 37 Z M3.12 32 L4.88 31 L5.55 25.49 Z M6.06 29 L7.2 30.1 L6.01 16 L4.82 14.38 L5.42 22 Z M3.86 18 L4.48 16 L2.12 13.3 Z M2.65 10.33 L8.46 13.2 L7.93 11.18 L5.4 10.89 L3.24 9.28 Z');
    fill(c,dark,'M5.58 47 L5.87 46 L6.22 32 L5.74 36 Z M5.96 27.5 L6.22 26.2 L5.87 14.1 Z');
    c.restore();
  }
}

export function sleeves(c:Ctx){
  fill(c,dark,'M-5 78 Q-2 79 3 76.8 Q-.45 77 -3 74 M-4.09 71 L4.6 76.9 Q3.63 73.41 -2 71.15 L1 71 L-4 68.16 Z M-4 66 Q-.81 69 4 70 Q1.72 69.16 0 65 Z M-5 63.45 Q.1 66.55 4 63.36 Q.24 64.7 -2.75 62 L-.48 61.42 Z M-4 60 Q-.61 60 3.95 56 L2 57 L2.7 52 Z');
  fill(c,light,'M-4 78.31 Q1 81 4.27 78.2 L-.1 79.04 L-1.9 77.76 Z M-4 72 Q-.9 75.51 2 75.66 L.18 74.32 Z M-3.74 66.84 L.64 69 L-1.34 67.41 Z M-3.32 61 L3.23 62.19 L.71 61.31 L1.15 59.03 Z M-3.2 57.1 L.49 55.05 L2.79 52.01 Z');
}

// Expand the fitted shell into pressed trousers with a break above the
// tongue. Do not alter the leg, shoe, or the seat's stitched top ring.
export function pressTrousers(g:BufferGeometry,b:Body){
  const {position:p,tailoring:f}=g.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),side=Math.sign(x);
    const centre=side*b.hip,dx=x-centre;
    const turn=Math.atan2(dx*side,z+.37);
    const knee=bell(y-31.33,3.41);
    const crease=.32*bell(y-31.7-.65*dx,1.25)+.25*bell(y-29.9-.49*dx,.44);
    const vent=.53*bell(y-12.13+dx*.49,.56)+.38*bell(y-10-.4*dx,.77);
    const facing=.19*Math.cos(turn*5+.45)*(.4+knee)+.14*bell(dx+.27,.43);
    const fullness=(1-smooth((y-35.41)/12.15));
    const line=Math.max(0,4.23+.36*fullness-.075*dx*side-.57*knee);
    const radius=Math.max(.1,Math.hypot(dx,z+.23));
    const slack=Math.max(0,line-radius);
    const width=(slack+facing+vent+crease)*fullness;
    p.setXYZ(i,x+width*dx/radius,y-(2.08-2.21*smooth((Math.cos(turn)-.19)/.7))*smooth((14-y)/5.1),
      z+(z+.23)*width/radius);
    f.setY(i,.04+.25*bell(y-11.86+.49*dx,.36)+.11*bell(y-30.17+dx*.58,.56));
    f.setZ(i,.052);
  }
  g.computeVertexNormals();
}

// Square the shoulder seam, fill out the working sleeve and fold the
// cloth into the crook of the elbow. Keep the exposed wrist and shirt.
export function shapeSleeve(g:BufferGeometry,b:Body){
  const {position:p,tailoring:f}=g.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),s=Math.sign(x),out=Math.abs(x)-b.shoulder;
    const top=smooth((y-74.89)/5.32);
    const pull=bell(y-63.08+.17*out,.62);
    const crease=.23*bell(y-65.77-.43*out,1.21)-.088*pull+.098*bell(y-61.71+.15*out,1.13);
    const shoulder=.18*bell(y-78.63,1.46)-.088*bell(y-75.41,1.88);
    const scale=1+shoulder+(.15+crease*.75)*smooth((74-y)/5.21)*smooth((y-51.86)/4.1);
    p.setXYZ(i,x+s*(out*(scale-1)-.58*top),y+top*(.26-.29*out),z*scale);
    f.setY(i,.08+.25*pull+.077*bell(out+.72,1.88)*top);
    f.setZ(i,.094);
  }
  g.computeVertexNormals();
}
