import * as T from 'three';
import {paint} from './surface';
import {line,loft,ball,surface,type Pt} from './shape';

export function footwear(parent:T.Group,s:number){
 const g=new T.Group();parent.add(g);g.name='Flight high · '+(s<0?'R':'L');
 g.position.set(s*68,0,-8);g.rotation.y=s*.165;
 const cream=paint('#fff1df','#d6b4ac',.75,'#fffefa'),red=paint('#ae122b','#6b0c29',.75,'#e93f45');
 const dark=paint('#500e23','#280e21',.55),gold=paint('#f4b456','#9c522c',.36);
 const lace=paint('#fff9ec','#c4a399',.43),wine=paint('#88112e','#580e26',.67);
 const rib=paint('#e4c8c0','#b08b88',0);
 // A raised toe, narrow heel and scalloped split midsole.
 function sole(y:number,thick:number,scale:number,m:T.Material){
  surface(g,m,'Rocker sole',56,12,(t,a)=>{
    const c=Math.cos(a),u=Math.sin(a),k=Math.sign(u)*Math.pow(Math.abs(u),.83);
    const r=scale*(.93+.07*Math.sin(Math.PI*t))*(t===0||t===1?.001:1);
    const z=28+64*k*r,x=26.5*Math.sign(c)*Math.pow(Math.abs(c),.71)*r*(.93+.12*k+.07*k*k);
    return [x,y+thick*(1-t)+6*Math.max(k,0)**5+2.3*Math.max(-k,0)**5+1.8*Math.cos(2*a),z];
  });
 }
 sole(2.4,7,1.015,dark);sole(5,7,1.028,red);sole(9,12,1.04,cream);sole(17,5,1.007,wine);
 loft(g,red,'Leather upper',[[0,84,-6,.1,.1],[0,83,-6,19,20],[0,77,-6,22,23],[0,57,-4,23,26],[0,45,2,22,33],[0,34,21,23,52],[0,28,28,25,61],[0,22,28,25,62],[0,15,28,23,57]]);
 loft(g,cream,'Toe cap',[[0,35,63,1,1],[0,33,65,18,19],[0,29,65,23,24],[0,24,65,24,25],[0,21,65,23,22]]);
 loft(g,cream,'Padded collar',[[0,86,-7,18,18],[0,85,-7,22,22],[0,81,-7,23,23],[0,77,-7,22,22]]);
 const tongue=ball(g,cream,[0,62,22],[15,34,6]);tongue.rotation.x=-.52;
 const badge=ball(g,red,[0,83,15],[6,7,2.7]);badge.rotation.x=-.52;
 line(g,gold,1,[0,79,20],[0,83,18],[1,86,16]);
 for(const side of [-1,1]){
  const path=(...p:Pt[])=>p.map(([x,y,z]):Pt=>[side*x,y,z]);
  for(const [i,m] of [cream,cream,wine].entries()){
   const strip=path([16,68-i*12,-23],[22.3,63-i*12,-12],[23.6,52-i*11,2],[22.7,43-i*9,18],[21,40-i*8,29]);
   line(g,m,i===2?2.6:4.3,...strip);
  }
  line(g,wine,5,...path([14,83,9],[17,68,18],[17,51,31],[18,40,44],[18,33,61]));
  line(g,cream,2,...path([14,80,12],[17,68,20],[18,51,33],[19,40,46],[17,34,61]));
  line(g,red,2.1,...path([19,28,79],[25,26,63],[25,25,49],[25,23,38]));
  for(let j=0;j<5;j++){
   const z=21+8*j,y=71-10*j+(.45*j*j);
   ball(g,dark,[side*15,y,z],[2.8,3,2.8]);
   line(g,lace,1.85,...path([15,y,z],[8,y+1,z+6],[0,y-1,z+8],[-7,y-4,z+10],[-15,y-7,z+9]));
  }
  for(let i=0;i<6;i++)line(g,rib,.65,...path([25.1,14,32+i*5],[26,11,32+i*5],[26,9,32+i*5]));
 }
 line(g,cream,3,[0,66,-31],[0,82,-32],[0,90,-29],[0,84,-24]);
}
