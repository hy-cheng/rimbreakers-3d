import { add, clamp, tau, unit, type Point } from '../mesh';
import type { Form } from '../portrait';
import { dye, gold, line, section, skinTone, smooth, type Sample, type Sculpt, type Tint } from '../sculpt';
import type { Man } from './portraits';

const bell=(x:number)=>Math.exp(-x*x);

export const beardTone=(id:Man,light:number)=>dye('#19151D',id==='malik'?'#44302D':'#403034',light);

// Dye the jaw itself so the growth continues around the hinge and under
// the chin. Keep the shaved cheek above the hairline and under the lip.
export function whiskers(id:Man,form:Form) {
  const full=id==='ari'||id==='malik'||id==='teo';
  const short=id==='bo'||id==='rio'||id==='kenzo';
  const floor=form.cuts[0][0];
  const width=id==='bo'?1.68:id==='rio'?1.137:1.204;
  return (p:Point,skin:Point,i:number,j:number):Sample=>{
    const [x,y,z]=p,ax=Math.abs(x);
    if(y>-2.38||(!full&&!short))return {p,c:skin,art:skinTone};
    const tooth=.076*Math.sin(i*1.93+j*.43)+.039*Math.cos(i*3.74+j*.65)
      +.049*Math.sin(i*.629-j*.173);
    const soul=bell(ax/(id==='teo'?.719:.543));
    const tips=.294*bell((ax-.91*width)/.235);
    let edge=floor+(id==='bo'?.65:.559)+(id==='bo'?.452:.181)*soul+tips;
    let extent=smooth(width+.11,width-.065,ax)*smooth(2.18,3.195,z);
    if(full){
      const dense=id==='teo',boxed=id==='malik';
      const line=floor+(dense?1.23:boxed?.912:1.009)+soul*(dense?.402:.417);
      const cheek=(dense?1.705:boxed?1.027:1.352)*smooth(.735,dense?2.736:2.626,ax);
      const temple=(boxed?2.866:dense?1.866:2.314)*smooth(boxed?2.218:2.535,1.271,z);
      // Keep a scooped return in front of the sideburn instead of a
      // horizontal dark band running straight from the mouth to the ear.
      const notch=(dense?.116:boxed?.331:.215)*bell((z-2.852)/.711);
      edge=line+cheek+temple-notch;
      // Follow the return under the lobe and onto the underside of the
      // jaw. A cutoff at the silhouette leaves a bare strip there, while
      // extending across the throat draws a second hairline at the nape.
      const back=(boxed?.971:.843)-1.936*smooth(-3.956,-5.914,y);
      extent=smooth(back-.28,back+.12,z);
    }
    const growth=smooth(edge+.036,edge-.035,y+tooth)*extent;
    const light=.19+.584*smooth(floor+.158,edge,y)+tooth*1.372+.044*Math.sin(j*4.1);
    const returnTone=id==='malik'?'#33232A':'#241C23';
    const hair=dye(beardTone(id,light),returnTone,smooth(2.172,1.167,z)*smooth(-4.981,-3.52,y));
    return {p,c:dye(skin,hair,growth),art:[.19+.253*growth,1-growth,.048*growth]};
  };
}

function ear(head:Sculpt,s:number,skin:string) {
  const shade=dye(skin,'#571F21',.684),deep=dye(skin,'#321323',.919);
  const rim=dye(skin,'#FFDEC5',.322);
  // Fold the helix back, tuck the tragus inside the cheek and seat the
  // jewellery in the projected lobe. Local a follows the sweep of the ear.
  const depth=(a:number,b:number)=>{
    const r=Math.hypot(a/1.055,b/1.322);
    return .305*Math.sqrt(Math.max(0,1-r*r))+.153*bell((r-.81)/.154)
      -.19*bell((a+.197)/.368)*bell((b+.015)/.577)
      +.106*bell((a-.033)/.484)*bell((b+1.033)/.239);
  };
  const map=(a:number,b:number,d:number):Point=>{
    const t=a*(.974-.22*smooth(.18,1.06,-b))+.155*b+.086*Math.max(0,b);
    return [s*(4.395+.723*t+.763*d),1.094*b-2.84+.115*Math.max(0,b),.074-.991*t+.617*d];
  };
  head.grid(44,28,(u,v)=>{
    const h=(v-.5)*Math.PI,r=Math.cos(h),a=Math.sin(u*tau)*r*1.055,b=Math.cos(u*tau)*r*1.322;
    const d=v>.5?-.486*Math.sin(h):depth(a,b);
    const tint=dye(shade,skin,smooth(.28,.71,r));
    const c=dye(tint,rim,.821*bell((r-.83)/.113));
    return {p:map(a,b,d),c,art:skinTone};
  },true,s<0);
  const inner=(a:number,b:number)=>map(a,b,depth(a,b)+.029);
  head.stroke([[-.617,.038,.003],[-.427,.549,.04],[.184,.947,.044],[.604,.64,.028],[.817,.116,.002]],inner,deep);
  head.stroke([[-.665,.118,.005],[-.299,.343,.033],[.213,.409,.042],[.399,.215,.014]],inner,shade);
  head.stroke([[-.52,.175,.014],[-.138,.198,.036],[.126,-.033,.052],[.115,-.335,.054],[-.163,-.651,.004]],inner,deep);
  head.stroke([[.679,-.065,.002],[.471,-.338,.031],[.203,-.58,.046],[-.009,-.795,.003]],inner,shade);
  head.stroke([[-.275,.771,.001],[.194,.872,.037],[.478,.685,.002]],inner,rim);
  return inner(.217,-1.012);
}

function hoop(head:Sculpt,s:number,stud:Point,r:number) {
  const axis:Point=[.663*s,0,-.749],thickness=r*.261;
  const center=add(stud,[.068*s,-r*.955,.031]);
  head.grid(10,32,(u,v)=>{
    const a=tau*v,b=tau*u,sa=Math.sin(a),ca=Math.cos(a),cb=Math.cos(b),sb=Math.sin(b);
    const n=unit([axis[0]*sa*cb+.749*s*sb,ca*cb,axis[2]*sa*cb+.663*sb]);
    const p:Point=[center[0]+axis[0]*r*sa,center[1]+r*ca,center[2]+axis[2]*r*sa];
    const shine=.35+.65*clamp(.544+.62*n[2]+.633*n[1]);
    const c=dye(dye('#64301F',gold,shine),'#FFFBE9',.856*smooth(.792,.993,n[2]+.356*n[1]));
    return {p:add(p,[thickness*n[0],thickness*n[1],thickness*n[2]]),n,c,art:[.611,0,.568]};
  },true,s<0);
}

function glasses(head:Sculpt) {
  const citron='#B9DE46',shadow='#434022',light='#EFFFC6';
  // Open lenses keep the moving irises legible. The temples turn back to
  // the ear, with just the upper outside corner catching a short glint.
  for(const s of [-1,1]){
    const lens=(x:number,y:number):Point=>[s*x,y,5.599-.089*x*x+.097*(y+2.05)];
    const frame=[[.517,-1.444],[.652,-1.269],[2.483,-1.109],[3.817,-1.052],[4.093,-1.171],
      [4.023,-1.764],[3.781,-2.719],[3.563,-2.916],[1.271,-3.022],[.809,-2.871],[.517,-1.444]];
    for(const edge of [true,false]){
      const path=frame.map(([x,y],i):[number,number,number,number]=>{
        const p=lens(x,y);p[2]+=edge?0:.057;
        return [...p,(i<=4||i===10?.126:.078)*(edge?1:.725)];
      });
      head.tube(path,edge?shadow:citron,edge?line:[.78,0,.35],undefined,4,8);
    }
    head.tube([[...lens(3.042,-1.074),.011],[...lens(3.681,-1.047),.097],[...lens(4.064,-1.138),.016]],
      light,line,undefined,3,6);
    head.tube([[s*3.973,-1.266,4.19,.269,.138],[s*4.459,-1.245,3.546,.249,.119],
      [s*4.746,-1.214,1.653,.226,.115],[s*4.68,-1.387,.161,.213,.107],
      [s*4.469,-1.918,-.846,.078,.081]],citron,[.76,0,.21],[s,0,0],5,8);
  }
  head.tube([[-.589,-1.618,5.614,.118],[-.291,-1.486,5.689,.141],[.291,-1.486,5.689,.141],
    [.589,-1.618,5.614,.118]],citron,[.821,0,.29],undefined,4,8);
}

function plaster(head:Sculpt,skin:string,form:Form) {
  for(const s of [-1,1])for(let i=0;i<17;i++){
    const x=.903+2.612*((i*23+7)%31)/31,y=-3.347+.383*Math.cos(i*5.51+s*.476)+.102*(x-2);
    const r=.019+.037*(.5+.5*Math.sin(i*12.99+s));
    head.disc(x*s,y,r,r*.793,form.at(.032),dye(skin,'#8C3C25',.723),[.761,1,0]);
  }
  head.grid(34,8,(u,v)=>{
    const t=2*u-1,x=t*1.157*(1-.068*(2*v-1)**6);
    const y=-3.209+.047*t+.314*(v*2-1)*(1-.137*t**10)-.052*t*t;
    const side=Math.max(Math.abs(t),1-Math.min(v,1-v)*.684);
    const c=dye(dye('#FFFDFA','#C5BCC0',smooth(.324,1,t)),dye(skin,'#482535',.76),smooth(.938,.999,side));
    return {p:form.at(.057)(x,y),c,art:[.883,0,.004]};
  });
}

function stubble(head:Sculpt,skin:string,form:Form) {
  const dark=dye(skin,'#321F25',.788);
  for(const s of [-1,1]){
    for(let j=0;j<3;j++)for(let i=0;i<13;i++){
      const x=.071+i*.189+.066*Math.sin(j*7+i*5+s);
      const y=-7.04+.238*x+.046*x*x+.166*j+.077*Math.sin(6.654*i+j*6.42+s);
      if(x+.12>section(form.cuts,y-.107)[1])continue;
      const tip=.091+.057*Math.cos(i*7.376+j);
      head.stroke([[s*(x-.063),y+tip,.001],[s*x,y,.025],[s*(x+.042),y-.085,.002]],
        form.at(.032),dark,[.761,1,0],2);
    }
    for(let i=0;i<7;i++){
      const x=.203+i*.129,y=-4.716-.039*i+.028*Math.cos(i*4+s);
      head.stroke([[s*x,y+.067,.002],[s*(x+.037),y,.017],[s*(x+.057),y-.047,.001]],
        form.at(.029),dark,[.647,1,0],2);
    }
  }
}

export function details(head:Sculpt,id:Man,skin:string,form:Form) {
  for(const s of [-1,1]){
    const lobe=ear(head,s,skin);
    if(id==='ari'||id==='rio')hoop(head,s,lobe,id==='ari'?.458:.514);
    if(id==='kenzo'&&s<0)hoop(head,s,lobe,.278);
    if(id==='kai'||id==='rio'||id==='bo'||id==='kenzo'){
      const tint:Tint=dye(skin,'#7C362B',.395);
      const crease=(x:number,y:number)=>form.at(.032)(s*x,y);
      head.stroke([[3.463,-3.124,.001],[3.146,-3.384,.102],[2.763,-3.739,.002]],crease,tint,[.711,1,0]);
    }
  }
  if(id==='kenzo')glasses(head);
  if(id==='zane')plaster(head,skin,form);
  if(id==='dante')stubble(head,skin,form);
}
