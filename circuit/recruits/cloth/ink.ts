import type {Ctx} from '../../../2d/ink';
export {gold,type Ctx} from '../../../2d/ink';

type Ink=string|CanvasGradient;
export const fill=(c:Ctx,dye:Ink,d:string)=>{
  c.fillStyle=dye;c.fill(new Path2D(d),'evenodd');
};
export const line=(c:Ctx,dye:Ink,w:number,d:string)=>{
  c.strokeStyle=dye;c.lineWidth=w;c.stroke(new Path2D(d));
};
export const bar=(c:Ctx,dye:Ink,x:number,y:number,w:number,h:number)=>{
  c.fillStyle=dye;c.fillRect(x,y,w,h);
};
export const dot=(c:Ctx,dye:Ink,x:number,y:number,r:number)=>{
  c.fillStyle=dye;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
};
export function both(c:Ctx,draw:(s:-1|1)=>void){
  c.save();draw(1);c.restore();
  c.save();c.scale(-1,1);draw(-1);c.restore();
}
export function clip(c:Ctx,d:string,draw:()=>void) {
  c.save();c.clip(new Path2D(d));draw();c.restore();
}
export function band(c:Ctx,dye:string,y:number,w:number){
  bar(c,dye,-16,y,32,w);
}

// Single-cut appliqué with square counters, including on narrow digits.
// Register the same stencil from the opposite side when pressing a back.
const stencil:Record<string,string>={
  '0':'M0 14L13 0H47L60 14V86L47 100H13L0 86ZM20 19V81H40V19Z',
  '1':'M0 12L17 0H33V82H45V100H0V82H12V24L0 29Z',
  '2':'M0 14L13 0H47L60 14V43L20 79V81H60V100H0V71L40 35V19H20V34H0Z',
  '3':'M0 13L13 0H47L60 13V41L50 50L60 58V87L47 100H13L0 87V69H20V81H40V60H18V41H40V19H20V31H0Z',
  '4':'M0 56L27 0H51V59H60V77H51V100H31V77H0ZM18 59H32V26Z',
  '5':'M0 0H59V19H20V39H47L60 52V87L47 100H13L0 87V70H20V81H40V58H0Z',
  '6':'M0 13L13 0H47L60 13V29H40V19H20V39H47L60 52V87L47 100H13L0 87ZM20 57V81H40V57Z',
  '7':'M0 0H60V20L30 100H8L39 19H20V32H0Z',
  '8':'M0 13L13 0H47L60 13V41L51 50L60 59V87L47 100H13L0 87V59L9 50L0 41ZM20 19V41H40V19ZM20 60V81H40V60Z',
  '9':'M0 13L13 0H47L60 13V87L47 100H13L0 87V71H20V81H40V61H13L0 48ZM20 19V43H40V19Z',
};
export function number(c:Ctx,digits:string,x:number,y:number,h:number,dye:string,outline?:string,back=false,wide=1) {
  const w=(s:string)=>s==='1'?45:60;
  c.save();c.translate(x,y);c.scale((back?-1:1)*h*.01*wide,-h*.01);
  c.translate(-([...digits].reduce((n,d)=>n+w(d)+11,0)-11)*.5,-50);
  c.lineJoin='round';
  for(const d of digits){
    const path=new Path2D(stencil[d]);
    c.save();c.translate(1.8,3.3);c.strokeStyle='#130F2377';c.lineWidth=outline?9:3;c.stroke(path);c.restore();
    if(outline){c.strokeStyle=outline;c.lineWidth=7.4;c.stroke(path);}
    c.fillStyle=dye;c.fill(path,'evenodd');
    c.translate(w(d)+11,0);
  }
  c.restore();
}

export function star(c:Ctx,x:number,y:number,r:number,dye:string,points=5) {
  c.save();c.translate(x,y);c.fillStyle=dye;c.beginPath();
  for(let i=0;i<2*points;i++){
    const a=i*Math.PI/points,d=i%2===0?r:r*(points===5?.47:.255);
    c.lineTo(d*Math.sin(a),d*Math.cos(a));
  }
  c.closePath();c.fill();c.restore();
}
export function snap(c:Ctx,x:number,y:number,r:number,dye:string){
  dot(c,'#130F23B3',x,y-r*.16,r*1.16);dot(c,dye,x,y,r*.91);
  dot(c,'#FFFFFFB3',x-r*.29,y+r*.28,r*.33);
  dot(c,'#130F2399',x+r*.23,y-r*.21,r*.21);
}

export function twill(c:Ctx,dye:string,spacing=.27){
  c.save();c.strokeStyle=dye;c.lineWidth=.055;c.beginPath();
  for(let x=-38;x<33;x+=spacing){
    c.moveTo(x,88);c.lineTo(x+10,48);
  }
  c.stroke();c.restore();
}
