import { shoeShinWeight } from './shoes';
import { fittedHand } from './hands';
import type { Body, Side, Colors } from './roster';
import { wears, chalk, tint } from './roster';
import { equipment } from './wardrobe';
import { Tailor, legJoint, armJoint, blend, elbowY, kneeY, wristY, shoulderY, v, clamp,
  bell, Joint, sculpt, smooth } from './mesh';
import { binding, buckle, carbon, chevron, linen, merlot, station } from './trim';
import { pattern } from './fabric';
import { gold } from '../2d/ink';
import { mensLeg, mensSleeve } from './mensLimbs';
import { captainSleeve } from './atelier/sleeve';

export function leg(m:Tailor,b:Body,s:Side,thighCut:number,c?:Colors) {
  const x=b.hip*s, bone=legJoint(s),val=!!b.jacket;
  const kit=(b.outfit??equipment(b.id));
  const stocking=wears(b.tight,s),pad=wears(b.pad,s);
  // Profiles follow the contours from heel to patella to the greater
  // trochanter. Offset the two heads of the calf and the inner vastus.
  const legging=sculpt([
    [2.46,1.46,1.7,.01,x],[4.28,1.62,2.01,.04,x],[5.35,1.72,2.08,-.07,x],
    [7.41,1.54,1.98,-.24,x],[10.03,1.61,2.05,-.27,x],[12.67,1.76,2.22,-.27,x+.08*s],
    [15.37,2.08,2.51,-.46,x+.19*s],[18.82,2.54,3.11,-.79,x+.21*s],
    [21.72,2.86,3.42,-.91,x+.26*s],[23.27,2.87,3.45,-.86,x+.28*s],
    [25.4,2.67,3.17,-.59,x+.19*s],[27.91,2.32,2.82,-.21,x+.04*s],
    [29.36,2.26,2.65,-.02,x-.02*s],[30.51,2.38,2.61,.13,x-.05*s],
    [31.93,2.63,2.86,.24,x-.05*s],[33.11,2.69,2.93,.22,x],
    [34.65,2.84,3.12,.15,x-.08*s],[36.2,3.18,3.46,.12,x-.14*s],
    [38.66,3.44,3.78,.14,x-.06*s],[42.32,3.94,4.4,.27,x+.08*s],
    [45.4,4.32,4.81,.24,x+.07*s],[48.34,4.42,5.08,.23,x+.06*s],
    [50.35,4.42,5.18,.14,x],[53.2,4.13,4.93,-.18,x],[55.24,3.76,4.73,-.49,x],
  ],.44);
  for(const r of legging){
    const f=1+(b.build-1)*.53*clamp((r[0]-4)/14);
    r[1]*=f;r[2]*=f;
  }
  const shape=(p:ReturnType<typeof v>,a:number)=>{
    const front=Math.max(Math.cos(a),0),out=Math.sin(a)*s,y=p.y;
    const knee=bell(y-kneeY,1.27);
    const thigh=bell(y-40.28,6.02);
    const radius=front*(.34*thigh+.41*knee-.21*bell(y-30.35,.67)+.09*bell(y-21.86,4.99))
      +bell(out-.68,.28)*.18*bell(y-22.73,2.99)+bell(out+.78,.34)*.29*bell(y-35.32,2.43);
    p.x+=radius*Math.sin(a);p.z+=radius*Math.cos(a);
  };
  if(b.mens)return mensLeg(m,b,s,thighCut,legging,shape,c);
  // A compression sleeve replaces the underlying skin over the entire
  // knee. Its artwork shares every ring and joint weight across the fold.
  m.bind=p=>blend(bone+1,bone,p.y,kneeY,4.09);
  const sock=val?(s===1?11.88:15.48):14.87;
  const limit=val?49.51:51.8;
  const section=(low:number,high:number)=>legging.filter(r=>r[0]>=low-.31&&r[0]<=high+.31);
  const bare=(start:number,end:number)=>{
    m.finishMask=(p,n)=>[1,.17*bell(p.y-limit+1.12,1.97)+.09*bell(p.y-30.31,.88)*Math.max(0,n.z),.018,.84];
    m.loft(section(start,end),b.skin,48,shape);
  };
  m.panel('tights');
  if(stocking){
    m.finishMask=[0,.01,.084,.92];
    m.print=pattern('tights',s<0);
    m.loft(section(sock-.39,thighCut),kit?.tights??b.gear!,56,shape,-s*Math.PI/2);
    m.print=undefined;
  }else if(pad){
    bare(sock-.4,24.64);bare(35.43,limit);
    m.finishMask=[0,.06,.12,.91];
    const compression=section(24.44,35.83);
    for(const r of compression){r[1]+=.109;r[2]+=.109;}
    m.print=pattern('tights');
    m.loft(compression,kit?b.gear!:val?merlot:linen,56,shape,-Math.PI/2);
    m.print=undefined;
    // Stay on the reviewed bend and its exact two join rings. The longer
    // black sleeve continues onto the skin mesh on either side of this cut.
    const knit=kit?b.gear!:linen;
    const edge=kit?(b.id==='roxy'?knit:tint(knit,'#090D16',.52)):b.gear!;
    binding(m,compression,24.3,25.27,val?[carbon,merlot,merlot,merlot]:[edge,knit,knit,knit],.112,shape);
    binding(m,compression,34.86,36.02,val?[linen,carbon,linen,merlot]:[knit,edge,knit,knit],.102,shape);
    if(val){
    // Bevel the articulated front plates over the same flexion field.
    const cap=(y:number,a:number,raise:number)=>{
      const q=station(compression,y,a,raise);
      shape(q,a);return q;
    };
    for(let plate=0;plate<4;plate++){
      const y=27.87+plate*1.46;
      const part=Array.from({length:10},(_,j)=>Array.from({length:33},(_,i)=>{
        const u=(i-16)/16,t=j/9;
        const h=y+t*1.55+Math.abs(u)*.61+(plate===3?-.74*t*u*u:0);
        const width=.775-.076*Math.abs(plate-1.5)-.134*(1-t)*(plate===0?1:0);
        return cap(h,u*width,.19+.21*(1-u*u)+.18*Math.sin(t*Math.PI));
      }));
      m.grid(part,(_,j)=>j<1||j===8?carbon:j===7?'#91263C':j<=2?'#3D0822':merlot,false);
    }
    const pin=cap(32.34,0,.67);
    chevron(m,pin.x,32.17,pin.z,.49);
    }
  }else{
    bare(sock-.4,limit);
    m.finishMask=[1,.18,.01,.1];
    for(const s1 of [-1,1]) {
      const pts=[[30.28,.28],[31.17,.52],[32.19,.61],[33.89,.58]].map(([y,a])=>{
        const p=station(legging,y,a*s1,.032);shape(p,a*s1);return p;
      });
      m.cord(pts,[.009,.072,.045,.004],'#CD7E65',8);
    }
    if(val){
      m.finishMask=[0,.01,.23,.61];
      binding(m,legging,41.5,43.31,[carbon,linen,merlot,merlot,merlot,linen,carbon],.129,shape);
      const clip=station(legging,42.45,-.205,.62);
      buckle(m,clip.x,clip.y,clip.z,.81,.87,-.047);
    }
  }
  m.finishMask=[0,.04,.049,.74];
  m.panel('sock');
  // Bind the sock to the shoe through its split collar, then hand it
  // back to the tibia over the same arc as the ankle padding.
  m.bind=p=>[bone+2,bone+1,shoeShinWeight(p.y)];
  const color=kit?.sock[0]??(val?(s<0?'#DD151A':merlot):b.id==='soraia'||b.id==='amara'?b.gear!:chalk);
  const toe=section(2.6,sock-.42);
  m.print=pattern('sock');
  m.loft(toe,(a)=>Math.cos(a*14)>.48?(val&&s<0?'#FA272A':color):color,56);
  m.print=undefined;
  if(kit){
    const [,stripe,rib]=kit.sock;
    binding(m,legging,sock-1.54,sock+.06,[color,stripe,stripe,color,color],.097);
    binding(m,legging,sock-2.11,sock-1.61,[rib],.101);
    return;
  }
  const edge=val?merlot:b.id==='camille'?b.accent:b.gear!;
  const dark=color===b.gear;
  binding(m,legging,sock-1.54,sock+.06,dark?[edge,linen,linen,edge,edge]:[linen,edge,edge,linen,linen],.097);
  if(!val)binding(m,legging,sock-2.11,sock-1.61,[b.id==='mina'?gold:dark?linen:edge],.101);
}

export function arm(m:Tailor,b:Body,s:Side,c:Colors,includeHand=true) {
  const x=b.shoulder*s, bone=armJoint(s),k=b.muscle,val=!!b.jacket;
  const fore=sculpt([
    [wristY-.57,1.11,1.02,.01,x],[wristY,1.23,1.08,0,x],[50.45,1.25,1.1,.05,x],
    [52.95,1.38,1.34,.15,x+.03*s],[55.81,1.73,1.63,.16,x+.13*s],
    [58.08,1.97,1.88,.09,x+.21*s],[59.55,2.04,1.97,.05,x+.23*s],
    [61.35,1.94,1.95,-.06,x+.09*s],[elbowY,1.85,1.99,-.16,x],
    [64.12,1.76,2.12,-.13,x],[66.17,1.97,2.47,.11,x],[68.69,2.17,2.65,.12,x],
    [71.12,2.19,2.72,.09,x],[72.79,2.29,2.73,.05,x],
    [74.74,2.73,3.01,.02,x+.16*s],[76.44,2.95,3.18,.02,x+.07*s],
    [shoulderY,2.93,3.04,0,x],[78.23,2.74,2.85,.01,x],
    [79.13,2.32,2.36,-.02,x],[79.78,1.69,1.68,-.04,x],
    [80.18,.96,.96,-.07,x],[80.32,.54,.54,-.07,x],[80.37,.03,.04,-.07,x]
  ],.37);
  for(const r of fore){r[1]*=k;r[2]*=k;}
  // Carry the inner curve of each deltoid toward the ribcage.
  m.bind=p=>{
    if(p.y<51.05)return blend(bone+2,bone+1,p.y,wristY-.34,1.39);
    if(p.y<72)return blend(bone+1,bone,p.y,elbowY,2.79);
    if(!val||s<0)return [bone,bone,0];
    const f=smooth((p.y-74.19)/6.31)*smooth((b.shoulder+1.41-s*p.x)/4.62);
    return [bone,Joint.Chest,f];
  };
  const shape=(p:ReturnType<typeof v>,a:number)=>{
    const y=p.y,front=Math.max(0,Math.cos(a)),side=Math.sin(a)*s;
    const vol=.23*bell(y-69.6,2.2)*front-.16*bell(y-63.6,.61)*front
      +.18*bell(y-67,2.84)*Math.max(0,-Math.cos(a))+.12*bell(y-76.5,2.1)*bell(side-.46,.32);
    p.x+=vol*Math.sin(a);p.z+=vol*Math.cos(a);
    if(b.id==='malik'&&y>71.12&&y<80.18){
      const span=smooth((y-71.12)/3.14)*smooth((80.18-y)/3.48);
      p.x+=s*.98*span*smooth((side+.08)/.96);
    }
    if(b.id==='malik'&&y>71.12&&y<75.7){
      const roll=smooth((y-71.12)/1.57)*smooth((75.7-y)/2.52);
      const back=Math.max(0,-Math.cos(a)),outer=Math.max(0,side);
      const relief=roll*(.32*outer+.35*back)*smooth((side+.32)/.73);
      p.x+=relief*Math.sin(a);p.z+=relief*Math.cos(a);
    }
  };
  if(b.mens&&b.shortSleeve){
    mensSleeve(m,b,s,c,fore,shape);
    if(includeHand)m.include(fittedHand(b,s));
    return;
  }
  m.finishMask=(p,n)=>[b.shortSleeve&&p.y>71.13?0:1,
    .24*bell(p.y-73.78,2.38)*clamp(-n.x*s)+.11*bell(p.y-63,.67)*clamp(n.z),.023,.84-.57*smooth((p.y-77.47)/2.71)];
  if(!val||s===-1){
    m.panel('arm');
    m.loft(fore,(_,_j,y)=>b.shortSleeve?(y<72.08?b.gear!:y<72.52?chalk:c.primary):b.skin,56,shape,0,true);
  }
  if(val&&s===1){
    const jacket=sculpt([
      [60.29,2.17,2.16,.05,x],[61.51,2.48,2.53,-.18,x],
      [62.05,3.34,3.31,-.23,x+.37*s],[63.15,3.45,3.56,-.18,x+.36*s],
      [64.13,3.08,3.37,.14,x+.04*s],[65.21,3.65,3.68,.13,x+.24*s],
      [66.57,3.21,3.45,.04,x+.12*s],[68.34,3.55,3.61,.05,x+.18*s],
      [70.46,3.26,3.44,.01,x],[72.42,3.2,3.47,.02,x],
      [73.44,3.21,3.4,0,x],[75.19,3.03,3.35,0,x],
      [77.31,3.44,3.68,0,x-.12*s],[78.64,3.06,3.33,.03,x-.4*s],
      [79.91,2.62,2.89,-.01,x-1.03*s],[80.65,1.93,2.21,-.18,x-1.83*s],
      [81.04,.55,.87,-.22,x-2.4*s]
    ],.31);
    function puff(p:ReturnType<typeof v>,a:number) {
      const t=p.y,side=Math.sin(a)*s;
      const fold=.42*bell(t-65.37+1.03*side,.44)-.19*bell(t-64.13-.63*side,.48)
        +.3*bell(t-68.62+.96*side,.76)+.19*bell(t-63.03+.55*Math.sin(a*2),.65)
        +(.08*Math.cos(a*4+.27*t)+.103*Math.sin(3*a-.27*t))*bell(t-67,4.1)
        +.13*Math.cos(11*a+.42*t)*bell(t-62.56,.88)
        +.21*bell(t-69.64-.51*Math.cos(a),.61)-.117*bell(t-71.98,1.2);
      p.x+=Math.sin(a)*fold;p.z+=Math.cos(a)*fold;
      p.y+=.37*Math.sin(a*2+.81*t)*bell(t-65,3.3);
    }
    m.finishMask=p=>[0,.16*bell(p.y-64,.52)+.13*bell(p.y-61.4,.35),.186,.92];
    m.panel('jacket');
    m.print=pattern('jacket');
    m.loft(jacket,c.primary,64,puff,-s*Math.PI/2);
    m.print=undefined;
    m.finishMask=[0,0,.09,.65];
    binding(m,jacket,60.12,61.63,[carbon,merlot,linen,linen,linen,merlot,carbon],.14,puff);
    captainSleeve(m,jacket,puff);
  }else if(includeHand&&!val){
    m.panel('cuff');m.print=pattern('cuff');
    m.finishMask=[0,.02,.05,.74];
    binding(m,fore,49.94,53.47,[carbon,b.gear!,b.gear!,chalk, chalk, chalk,b.gear!,b.gear!,carbon],.17,shape);
  }
  m.print=undefined;
  if(includeHand)m.include(fittedHand(b,s));
}
