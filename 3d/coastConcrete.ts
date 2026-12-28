import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Object3D } from 'three';
import { Paint, type Point } from './platformMesh';
import { spall } from './streetWear';

// A dry pour shared by the whole district. Only the marine footings have a
// tide line. Use metre-scaled texture coordinates so stairs retain the same
// grain as the adjoining walls and long slabs don't stretch the texture.
export function dryConcrete(){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d')!;
  let seed=843;
  const r=()=> (seed=seed*16807%2147483647)/2147483647;
  c.fillStyle='#edece9';c.fillRect(0,0,1024,512);
  spall(c,1024,512,91);
  for(let i=0;i<180;i++){
    const x=r()*1024,y=r()*512,w=3+r()**2*107;
    c.fillStyle=i%3?'#5d493913':'#ffffff3a';
    for(let k=0;k<17;k++)c.fillRect(x+r()*w,y+r()*w*.65,r()*w*.38,r()*w*.23);
  }
  for(let j=0;j<8;j++){
    const x=128*j;
    c.fillStyle='#45372f64';c.fillRect(x,0,2,512);
    c.fillStyle='#fffdec';c.fillRect(x+2,0,2,512);
    for(const u of [x+16,x+110])for(const y of [28,228,284,484]){
      c.fillStyle='#ffffff';c.fillRect(u,y+2,4,5);
      c.fillStyle='#534943ac';c.fillRect(u,y,4,4);
    }
  }
  for(const y of [0,256]){
    c.fillStyle='#4b403772';c.fillRect(0,y,1024,2);
    for(let i=0;i<76;i++){
      const x=r()*1024,h=13+r()**3*226,w=2+r()*25;
      const streak=c.createLinearGradient(0,y,0,y+h);
      streak.addColorStop(0,i%5?'#463d354a':'#8e4b2f55');
      streak.addColorStop(1,'#50382100');
      c.fillStyle=streak;
      for(let k=0;k<9;k++)c.fillRect(x+r()*w,y,1+r()*w*.23,h);
    }
  }
  for(let i=0;i<36000;i++){
    c.fillStyle=i%3?'#3129203f':'#fffeeeba';
    c.fillRect(r()*1024,r()*512,1+r()*3,1+r()*3);
  }
  const map=new CanvasTexture(canvas);
  map.wrapS=map.wrapT=RepeatWrapping;
  map.colorSpace=SRGBColorSpace;map.anisotropy=4;
  return map;
}

export class Concrete extends Paint {
  constructor(private readonly finish:CanvasTexture){super();}
  override quad(a:Point,b:Point,c:Point,d:Point,color:number,light=1){
    super.quad(a,b,c,d,color,light*1.06);
    const flat=a[1]===b[1] && Math.abs(a[1]-c[1])<Math.abs(a[2]-c[2]);
    const across=a[0]===b[0] && a[0]===c[0];
    for(const [x,y,z] of [a,b,c,d])this.uv.push((across?z:x)/6,(flat?z:y)/3);
  }
  override mount(root:Object3D,name:string){
    super.mount(root,name,this.finish);
  }
}
