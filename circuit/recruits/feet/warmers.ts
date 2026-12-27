import type {BufferGeometry} from 'three';
import {sculpt,smooth,Tailor} from '../../../toon/mesh';
import type {Body} from '../../../toon/roster';
import {shoeShinWeight} from '../../../toon/shoes';
import {tallSockTop} from '../../../toon/wardrobe';

// Start inside the padded collar. The folds pile on the ankle, widen
// around the calf and turn back under the existing ribbed top ring.
// Each row gives height, radii, fore/aft center and outside offset.
const rows=sculpt([
  [9.31,1.4,1.5,-.25,.11],[9.6,2.85,3.04,-.25,.14],[10.17,3.47,3.47,-.31,.16],
  [10.65,3.46,3.53,-.31,.15],[11.04,3.22,3.36,-.34,.16],[11.59,2.89,3.24,-.36,.18],
  [12.04,3.08,3.32,-.36,.2],[12.46,3.34,3.51,-.34,.21],[12.91,3.31,3.58,-.32,.16],
  [13.48,3.39,3.64,-.36,.21],[14.06,2.81,3.18,-.42,.24],[14.54,2.53,2.87,-.43,.27],
  [14.82,2.69,3.01,-.52,.29],[15.44,3.69,3.96,-.61,.34],[15.87,3.74,4.09,-.66,.38],
  [16.25,3.29,3.68,-.72,.37],[16.76,3.07,3.64,-.73,.38],[17.25,3.31,3.87,-.79,.41],
  [17.91,3.89,4.32,-.87,.44],[18.4,3.62,4.07,-.9,.47],[19.18,3.19,3.81,-.96,.49],
  [19.42,3.12,3.78,-1,.49],[19.92,3.57,4.09,-1.02,.49],[20.41,3.86,4.29,-1.06,.48],
  [21.07,3.76,4.36,-1.12,.46],[21.77,3.55,4.27,-1.28,.49],[22.55,3.79,4.47,-1.37,.52],
  [23.12,3.64,4.25,-1.36,.53],[23.39,3.48,4.07,-1.27,.52],[24.15,3.41,3.83,-1.22,.47],
  [24.39,3.34,3.69,-1.2,.44],[24.47,3.12,3.49,-1.19,.43],[tallSockTop-.05,2.19,2.48,-1.18,.43]
],.36);

const turn=sculpt([
  [7.44,1.54,1.82,-.27],[8.16,1.81,2.27,-.27],[8.76,2,2.54,-.27],
  [9.16,2.23,2.63,-.21],[9.31,2.37,2.69,-.21],[9.47,2.46,2.76,-.21],
  [10.24,2.49,2.79,-.21],[10.4,2.36,2.71,-.21],[10.44,2.01,2.18,-.21]
],.22);

// Vivi wears loose ankle socks. End below the swelling of the calf.
const ankle=sculpt([
  [9.31,1.4,1.5,-.25,.11],[9.6,2.85,3.04,-.25,.14],[10.17,3.47,3.47,-.31,.16],
  [10.91,3.36,3.48,-.33,.16],[11.56,2.79,3.16,-.36,.18],[12.28,3.39,3.67,-.35,.22],
  [12.87,3.34,3.51,-.34,.21],[13.58,2.86,3.28,-.36,.22],[14.41,3.38,3.61,-.46,.26],
  [14.96,3.29,3.52,-.52,.29],[15.45,2.95,3.28,-.61,.34],[16.13,3.39,3.81,-.69,.36],
  [16.76,3.27,3.73,-.73,.38],[17.12,3.06,3.55,-.71,.37],[17.26,2.01,2.41,-.68,.36]
],.32);

export function roll(g:BufferGeometry,b:Body,id:'seoyun'|'vivi'|'jun'){
  const {position,skinIndex}=g.attributes;
  const side=Math.sign(position.getX(0)),x=side*b.hip;
  const foot=skinIndex.getX(0),shin=skinIndex.getY(0);
  // Reuse the same sock and its contour. Both bones are already mapped
  // into this kit's skeleton. The lower roll follows the shoe blend.
  const sock=new Tailor();
  sock.panel('sock');
  sock.include(g.clone());
  sock.bind=p=>[foot,shin,shoeShinWeight(p.y)];
  sock.finishMask=(_,n)=>[0,.038+.14*Math.max(0,-n.y),.018,.48];
  if(id==='jun'){
    // The gi stops well above a small turned sock. Its inner edge
    // disappears beneath the shin, leaving a slim band of ankle visible.
    sock.loft(turn,(_,j)=>turn[j][0]>=9.16&&turn[j][0]<9.31?'#BCAEBE':'#FFFBF9',48,(p,a)=>{
      const rib=.012*Math.cos(16*a);
      p.x=x+p.x*(1+rib);p.z*=1+rib;
      p.y+=.099*side*Math.sin(a-.89)+.047*Math.cos(3*a+.18);
    });
  }else gather(sock,x,side,id==='vivi');
  const volume=sock.finish();
  const {position:p,normal:n,color:c}=volume.attributes;
  for(let i=position.count;i<p.count;i++){
    const a=Math.atan2((p.getX(i)-x)*side-.36,p.getZ(i)+1.01);
    const rib=.948+.052*Math.cos(a*16+.24*p.getY(i));
    const shade=rib*(1-.29*Math.max(-n.getY(i),0));
    c.setXYZ(i,c.getX(i)*shade,c.getY(i)*shade,c.getZ(i)*shade);
  }
  g.copy(volume);
  volume.dispose();
}

function gather(sock:Tailor,x:number,side:number,plain:boolean){
  const white='#FFF8FA',navy='#24264B',pink='#DE2052';
  const outside=side<0?navy:pink,middle=side<0?pink:navy;
  const phase=(side>0?.27:1.73)+(plain?.53:0);
  const shape=plain?ankle:rows;
  sock.loft(shape,(_,j)=>{
    if(plain)return white;
    const h=rows[j][0];
    if(h>=12.04&&h<14.06||h>=20.41&&h<22.55)return outside;
    return h>=16.25&&h<18.4?middle:white;
  },48,(p,a,j)=>{
    const y=p.y,angle=a*side;
    const fade=(plain?.83:1)*smooth((y-9.61)/.88)*smooth(((plain?17.23:24.23)-y)/1.39);
    const wrinkle=.023*Math.cos(3*angle+.83*y+phase)+.019*Math.sin(4*angle-.51*y);
    const width=(plain?-.025:0)+wrinkle*fade+.0032*Math.cos(16*a);
    p.x=x+p.x*(1+width)+(side-1)*(shape[j][4]??0);
    p.z+=(p.z+.81)*width;
    p.y+=fade*(.55*Math.sin(.84*y+phase)*Math.sin(angle-.47)+.24*Math.cos(1.17*y+phase)*Math.cos(2*angle+.16));
  });
}
