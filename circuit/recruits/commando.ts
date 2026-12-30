import type {Style} from './style';
import {tau,type Knot,type Point} from '../../toon/heads/mesh';

// Centres of the glass in head-local space, also used by the blackout pass.
export function optics(id:string){
  const quad=id==='relay';
  const lenses=(quad?[-4.44,-1.48,1.48,4.44]:[-2.09,2.09]).map(x=>({
    x,y:-1.98,z:Math.abs(x)>4?7.49:8.12,r:quad?1.08:1.32
  }));
  // Rear battery indicators remain visible from the other possession.
  return [...lenses,...lenses.map(({x})=>({x:x*.86,y:-.55,z:quad?-8.09:-7.83,r:.7}))];
}
const rubber='#111421',shell='#313443',rim='#505767',steel:Point=[.44,.06,.11];
export const commando:Style=({head,id,loose})=>{
  const heavy=id==='relay',w=heavy?6.12:5.62,d=heavy?7.24:6.89;
  const {sin,cos}=Math;
  function dome(a:number,t:number,r=0):Point{
    const f=cos(a),b=t*1.571;
    return [(w+r)*sin(a)*cos(b),(.04+1.39*f)*cos(b)+(heavy?8.16:7.62)*sin(b),-.51+(d+r)*f*cos(b)];
  }
  head.grid(48,16,(u,v)=>({p:dome(u*tau,v),c:heavy?shell:'#212332',art:steel}),true);
  const ring=(t:number,r:number,color:string)=>{
    const path:Knot[]=Array.from({length:49},(_,i)=>[...dome(i*tau/48,t),r]);
    head.tube(path,color,steel,[0,1,0],2,8);
  };
  ring(0,.41,rubber);ring(.052,.17,rim);
  for(const s of [-1,1]){
    // Webbing, rail and fasteners follow the helmet instead of hovering at the temples.
    for(const a of [s*.87,s*2.32]){
      head.grid(6,16,(u,t)=>({p:dome(a+(u-.5)*.26,t,.12),c:u===0||u===1?rim:rubber,art:steel}),true);
    }
    const rail=(t:number,r:number):Knot[]=>Array.from({length:19},(_,i)=>[...dome(s*(.72+i*.069),t,.16),r]);
    head.tube(rail(.19,.49),rubber,steel,[0,1,0],2,8);
    head.tube(rail(.21,.33),rim,steel,[0,1,0],2,8);
    for(let i=0;i<7;i++){
      const a=s*(.77+i*.19);
      head.oval(dome(a,.19,.54),[.23,.21,.22],rubber,steel,8,6);
      if(i%3===0)head.oval(dome(a,.19,.69),[.14,.14,.14],'#ACADAE',steel,8,6);
    }
    for(const a of [.65,1.79,2.58]){
      const seam:Knot[]=Array.from({length:14},(_,i)=>[...dome(a*s,i/13,.025),heavy?.105:.069]);
      head.tube(seam,rubber,steel,[s,0,0],2,7);
    }
    head.oval([5.05*s,-1.34,.1],[1.02,2.27,2.13],rubber,steel);
    head.oval([5.55*s,-1.36,.1],[.73,1.84,1.72],shell,steel);
    head.tube([[5.31*s,-.83,-.3,.53],[5.02*s,-1.1,3.5,.49],[3.55*s,-1.32,5.58,.46],[2*s,-1.56,6.1,.39]],rubber);
    for(const z of [-.7,.7])head.oval([6.22*s,-1.32,z],[.095,.19,.19],rim,steel,10,6);
    if(heavy)head.tube([[5*s,-1.89,.45,.29],[4.55*s,-4.46,1.75,.32],[2.63*s,-6.56,2.89,.36],[0,-7.22,3.47,.39]],rubber);
  }
  if(!heavy){
    head.oval([-5.12,-3.91,1.68],[.21,.67,.22],'#D6A34A',steel);
    const tails=loose('crop');
    for(let i=-3;i<=3;i++){
      const x=i*.87;
      tails.tube([[x*.53,-.52,-5.74,.57],[x,-.7,-7.5,.54],[x*1.3,-.75+sin(i*3.6),-9,.49],
        [x*1.46,-2.65+sin(i*2.4),-10.74+cos(i),.34]],i%2?'#241F27':'#191723');
    }
    // Gathered cloth gaiter, raised over the nose and tapered under the jaw.
    head.grid(48,16,(u,v)=>{
      const a=u*tau,f=cos(a),h=sin(v*16+2*f)*.13;
      return {p:[(4.11+v*1.03+h)*sin(a),-8.12+v*(5.27+.61*f),(.65+v*.18)+(5.04+v*.88+h)*f],
        c:v>.92?rubber:'#25293A',art:[.09,0,0]};
    },true);
    for(let i=0;i<2;i++)head.tube([[-3.51,-3.86-i,4.65,.06],[0,-4.87-i,6.27-i*.23,.11],[3.51,-3.86-i,4.65,.06]],shell);
  }
  for(const s of [-1,1]){
    head.tube([[s*.56,1.2,6.48,.23],[s*.71,2.83,6.34,.27],[s*.78,4.24,5.73,.2]],rubber);
    head.oval([s*.59,1.45,6.92],[.13,.13,.11],'#A9ABBE',steel,8,6);
  }
  head.tube([[0,2.21,6.42,.62],[0,3.63,6.13,.6],[0,4.32,5.61,.48]],shell,steel);
  for(let i=0;i<3;i++)head.tube([[-.53,2.6+i*.47,7-i*.1,.095],[.53,2.6+i*.47,7-i*.1,.095]],rubber);
  head.oval([0,1.06,6.03],[1.42,1.55,.66],rubber,steel);
  head.oval([0,.98,6.49],[.91,1.22,.48],rim,steel);
  head.tube([[0,1.37,6.81,.45],[0,-.78,6.85,.43],[0,-1.8,6.74,.44]],rubber);
  head.oval([0,-1.87,5.46],[5.03,1.54,1.08],rubber);
  head.oval([0,-.55,heavy?-7.04:-6.78],[heavy?4.96:3.44,1.22,1.09],rubber,steel);
  for(const {x,y,z,r} of optics(id)){
    if(z<0){
      head.oval([x,y,z+.27],[r,.48,.41],'#23CADC',steel,12,6);
      continue;
    }
    const lens=(offset:number,radius:number,depth:number,color:string)=>
      head.oval([x,y,z+offset],[r*radius,r*radius,depth],color,steel,20,10);
    head.tube([[x*.83,y,4.9,r*1.12],[x,y,z-1.52,r*1.32],[x,y,z-.33,r*1.23]],shell,steel,[0,1,0],4,20);
    for(const offset of [-1.85,-1.42])lens(offset,1.38,.12,rubber);
    lens(-.83,1.34,.31,rubber);lens(-.48,1.26,.24,rim);lens(-.24,1.2,.22,rubber);
    lens(-.16,1.04,.16,'#417284');
    lens(-.1,.97,.16,'#11778A');lens(.01,.79,.15,'#27CDDE');
    head.oval([x+.41*r,y-.43*r,z+.13],[.12*r,.1*r,.05],'#9BFFFF',steel,8,6);
    head.oval([x-.23*r,y+.25*r,z+.15],[.28*r,.21*r,.06],'#C6FCFF',steel,12,6);
  }
};
