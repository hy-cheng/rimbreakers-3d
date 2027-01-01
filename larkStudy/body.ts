import * as T from 'three';
import {paint} from './surface';
import {ball,loft,line,type Ring} from './shape';
import {footwear} from './footwear';
const skin=paint('#ffc6a6','#dc896e',1.12,'#ffe0c6');
const wine=paint('#740c2c','#420e22',1,'#98213e'),cream=paint('#fff2e6','#d9b3ac',.65,'#fffdf4');
function leg(parent:T.Group,s:number,hero:boolean){
 const g=new T.Group();parent.add(g);
 if(hero){
  const shift=s>0?.085:-.037;
  g.matrixAutoUpdate=false;
  g.matrix.set(1,-shift,0,shift*470,0,1,0,0,0,0,1,0,0,0,0,1);
 }
 const rows:Ring[]=[
  [42,495,0,40,43],[46,465,2,42,44],[49,441,3,41,44],[51,406,5,40,44],
  [54,365,9,36,40],[57,325,13,31,35],[58,300,14,26,28],[59,282,15,24,29,24],[59,272,14,23,28,24],
  [60,259,12,23,25],[61,243,7,24,25,30],[62,215,1,27,27,35],[64,193,-4,25,24,31],
  [66,162,-9,21,21,25],[68,137,-12,17,18],[68,102,-13,15,15],[68,70,-13,16,17]
 ];
 loft(g,skin,'Leg',rows.map(([x,y,z,a,b,c])=>[x*s,y,z+(hero&&s>0?37*T.MathUtils.smoothstep(y,146,240)*Math.exp(-(((y-278)/108)**2)):0),a,b,c]));
 const sock=(m:T.Material,y:number,end:number,r:number)=>{
  loft(g,m,'Ribbed knit',[[68*s,y,-13,r-1,r-1],[68*s,y-1.5,-13,r,r],[68*s,end+1,-13,r,r],[68*s,end,-13,r-.5,r-.5]]);
 };
 sock(cream,143,69,19.4);sock(cream,144,136,21);
 sock(wine,133,125,20.4);sock(wine,119,111,20.2);
 const knit=paint('#e8c9c0','#bd8f87',0);
 for(let i=0;i<24;i++){
  const a=i*Math.PI/12,x=68*s+19.4*Math.sin(a),z=-13+19.4*Math.cos(a);
  line(g,knit,.37,[x,109,z],[x,97,z],[x,84,z]);
 }
 footwear(g,s);
}
function hand(g:T.Group,hip:boolean,s:number){
 const h=new T.Group();g.add(h);h.name='Hand';
 if(hip){h.position.set(-93,562,43);h.rotation.set(-.43,-.12,1.52)}
 else {h.position.set(s*140,476,10);h.rotation.set(-.09,-s*.97,-s*.085)}
 loft(h,skin,'Palm',[[0,5,0,13,11],[0,-4,0,14,10],[0,-16,0,17,10],[0,-30,1,17,8],[0,-37,0,14,5],[0,-39,0,1,1]]);
 const nails=paint('#ffdfc7','#f39a86',0);
 for(let j=0;j<4;j++){
  const x=(j-1.5)*8,dx=(j-1.5)*(hip?3:1.4),len=[32,39,37,30][j],y=-31+.5*Math.abs(x);
  const tip=y-len,bend=hip?-4:-15;
  loft(h,skin,'Finger',[[x,y+7,2,5,6],[x,y-6,1,4.6,6],[x+dx,y-len*.52,-1,4.2,4.4],[x+dx,tip+6,bend*.57,3.75,4],[x+dx,tip+2,bend,3.15,3.3],[x+dx,tip,bend-1,.2,.2]]);
  const n=ball(h,nails,[x+dx,tip+6,bend*.53+3.7],[2.45,3.35,.6]);n.rotation.x=.67;
 }
 const a=hip?1:-s;
 loft(h,skin,'Thumb',[[a*9,-6,0,6,7],[a*16,-16,-1,6.4,6],[a*22,-25,hip?1:-6,5.6,5.3],[a*24,-34,hip?1:-12,4.6,5],[a*23,-39,hip?0:-16,.4,.4]],true);
}
function arm(g:T.Group,s:number,hero:boolean){
 const hip=hero&&s<0;
 const rows:Ring[]=hip?[
  [-77,780,-2,1,1],[-82,771,0,22,22],[-92,752,0,31,32],[-109,730,1,31,31],
  [-126,711,2,27,27],[-145,687,3,25,25],[-166,661,5,24,24],[-183,636,6,22,22],
  [-193,617,8,21,22],[-192,604,11,20,22],[-183,593,15,22,23],[-163,580,21,21,21],
  [-139,572,29,18,18],[-113,566,37,15,15],[-93,562,43,13,13]
 ]:[
  [s*79,781,0,1,1],[s*81,775,0,19,19],[s*85,761,0,29,29],[s*90,744,0,32,32],
  [s*97,721,-1,29,29],[s*105,697,-3,25,26],[s*111,670,-4,24,25],[s*117,640,-7,21,22],
  [s*120,617,-8,19,19],[s*123,600,-9,19,20],[s*127,579,-7,22,22],[s*131,556,-4,21,21],
  [s*135,525,2,17,17],[s*138,494,8,14,14],[s*140,476,10,13,13]
 ];
 loft(g,skin,'Arm',rows,true);
 if(s<0){
  const sleeve=rows.slice(5).map(([x,y,z,a,b]):Ring=>[x,y,z,a+1.4,b+1.4]);
  loft(g,wine,'Compression sleeve',sleeve,true);
  const [x,y,z]=sleeve[0],dx=hip?-.64:-.21,dy=hip?-.77:-.978;
  loft(g,paint('#4f0b27'),'Binding',[0,2,7].map(t=>[x+t*dx,y+t*dy,z,27,27]),true);
 }
 const [x,y,z]=rows.at(-1)!;
 const band=(m:T.Material,a:number,b:number)=>loft(g,m,'Cuff',[a,a+1,b-1,b].map(t=>
  [x+(hip?-.976:-s*.12)*t,y+(hip?.21:.993)*t,z-(hip?.32:.11)*t,16+t*.085,16+t*.085]),true);
 band(wine,0,10);band(cream,9.6,19);band(wine,18.6,29);
 hand(g,hip,s);
}
export function body(hero:boolean){
 const g=new T.Group();g.name='Lark · body';
 const neck=paint('#ffc6a6','#dc896e',1.12,'#ffe0c6');
 neck.vertexShader='varying vec3 localPoint;'+neck.vertexShader.replace('n=normalize','localPoint=position;n=normalize');
 neck.fragmentShader='varying vec3 localPoint;'+neck.fragmentShader.replace('gl_FragColor=',`
    float contact=localPoint.y+.39*localPoint.x;
    c=mix(c,shade*.67,smoothstep(801.,804.,contact));
    c=mix(c,shade*.24,smoothstep(817.,820.,contact));
    gl_FragColor=`);
 loft(g,neck,'Neck and torso',[
  [0,846,-7,21,21],[0,811,-7,20,20],[0,794,-6,22,21],[0,786,0,28,21,27],[0,778,0,45,31,28],
  [0,768,0,70,36,32],[0,750,0,79,42,35],[0,713,0,70,48,40],[0,686,0,74,57,39],[0,668,0,70,50,38]
 ]);
 for(const s of [-1,1]){leg(g,s,hero);arm(g,s,hero)}
 return g;
}
