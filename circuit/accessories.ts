import {Matrix4,SkinnedMesh} from 'three';
import type {athleteKit} from '../toon/kit';
import {armJoint, bell, blend, clamp, Joint as J, legJoint, mix, ring, sculpt, section, smooth, Tailor, tau, v, type Row, type Bind} from '../toon/mesh';
import type {Body} from '../toon/roster';
import {sides} from '../toon/roster';
import type {Paint} from '../toon/rig';
import {gold} from '../2d/ink';
import type {OpponentId} from './lineup';
import {jacket} from './suit';
import {twoSides,waistAt} from './panels';
import {patterns} from './fitting';

type Kit=ReturnType<typeof athleteKit>;
const ivory='#FFF1D6',brick='#A73427',ink='#211C28',orange='#FF7608';
const samples=<T>(n:number,fn:(t:number)=>T)=>Array.from({length:n+1},(_,i)=>fn(i/n));
const ellipsoid=(m:Tailor,x:number,y:number,z:number,w:number,h:number,r:number,dye:string,n=12)=>{
  m.loft(samples(8,t=>{
    const a=Math.PI*(t-.5),k=Math.cos(a);
    return [y+h*Math.sin(a),w*k,r*k,z,x] as Row;
  }),dye,n);
};
const torso=(mens:boolean)=>(p:{y:number}):Bind=>{
  const y=p.y;
  return y<(mens?65.5:63.45)?blend(J.Hip,J.Spine,y,mens?64:59.5,mens?1.5:3.95):
    y<79.3?blend(J.Spine,J.Chest,y,mens?69:68,mens?3.5:4.55):blend(J.Chest,J.Neck,y,82.2,2.9);
};
const front=(rows:Row[],x:number,y:number,bias=0)=>{
  const [,w,d,z=0]=section(rows,y);
  return v(x,y,z+d*Math.sqrt(Math.max(.001,1-(x/w)**2))+bias);
};
type Cut=[y:number,left:number,right:number];
function lapel(m:Tailor,rows:Row[],points:Cut[],dye:string,bias:number){
  const lines=points.slice(1).flatMap(([y,l,r],i)=>{
    const [y0,l0,r0]=points[i],steps=Math.ceil((y-y0)*3);
    return samples(steps,t=>samples(10,u=>front(rows,mix(mix(l0,l,t),mix(r0,r,t),u),mix(y0,y,t),
      bias+.067*Math.sin(Math.PI*u)))).slice(i?1:0);
  });
  m.grid(lines,dye,false);
}


// A brass ring clipped to the jacket pocket keeps his hands available
// for catches. Two offset keys turn against different facets of the skirt.
function keyRing(m:Tailor,rows:Row[]){
  const base=front(rows,9.62,54.8,.28);
  m.bind=J.Hip;
  const clip=samples(12,t=>front(rows,9.61-.17*Math.sin(Math.PI*t),56.19-2.21*t,.34+.44*t));
  m.cord(clip,.29,'#161915');
  m.cord(clip.map(p=>p.clone().add(v(.08,0,.19))),.187,gold,7);
  const ringAt=base.clone().add(v(0,-2.26,1.22));
  m.panel('keys');
  const ringPath=samples(32,t=>ringAt.clone().add(v(1.43*Math.cos(t*tau),1.65*Math.sin(t*tau),-.91*Math.cos(t*tau))));
  m.cord(ringPath,.305,'#6C411C',8);
  m.cord(ringPath.map(p=>p.clone().add(v(.088,.03,.14))),.221,gold,9);
  m.cord(ringPath.slice(2,11).map(p=>p.clone().add(v(.192,.11,.281))),.082,'#FFF6D9',6);
  for(const s of sides){
    const off=(x:number,y:number,z=0)=>ringAt.clone().add(v(.63*s+.128*y*-s+x,y,1.03-.69*s-.47*x+z));
    const bow=samples(18,t=>off(.68*Math.sin(t*tau),-2.12+.74*Math.cos(t*tau)));
    const tint=s>0?'#E1CBB0':gold;
    m.cord(bow,.294,'#654224',7);
    m.cord(bow.map(p=>p.clone().add(v(.05,0,.14))),.216,tint,7);
    m.cord([off(0,-2.68),off(0,-5.83)],.298,'#664124',7);
    m.cord([off(0,-2.68,.131),off(0,-5.86,.15)],.215,tint,6);
    for(const y of [-5.71,-5.03])m.cord([off(0,y,.12),off(s*.54,y,.12)],.224,tint,6);
  }
  m.panel('fixed');
}

// A separate jacket skirt covers the trouser seat. Its cloth is rooted at
// the hips, bending with the spine above the lower pair of buttons.
function suit(m:Tailor,b:Body){
  const green='#163726',shade='#091B14',fold='#2C4C36';
  const rows=sculpt([
    [46.53,13.4,8.02,.48],[47,13.45,8.1,.5],[54,13.32,9.06,1.37],
    [57,13.42,9.28,1.54],[61,14.04,9.76,2.21],[64.2,14.43,9.87,2.43],
    [68.4,13.91,9.72,2.16],[72,13.24,9.06,1.49],[76.1,14.03,7.85,.52],
    [78.7,15.14,7.37,.09],[79.9,14.8,6.6],[81.1,10.39,4.91],[82.1,4.28,3.65],
    [83.66,3.49,3.42,.02],
  ],.61);
  const upper=torso(true);
  m.bind=p=>p.y<55?[J.Hip,legJoint(p.x<0?-1:1),smooth((55-p.y)/12)*smooth(Math.abs(p.x)/5.68)*(1-.69*smooth((-p.z-.5)/5.6))]:upper(p);
  m.print=p=>[.5+p.x/32,(p.y-45)/40];
  m.loft(rows,green,68,(p,a)=>{
    const hem=smooth((56-p.y)/6);
    p.y+=hem*(Math.abs(Math.sin(a))*.42+Math.max(0,Math.cos(a))**14*.87);
    const angle=Math.sin(a),face=Math.cos(a);
    p.y+=hem*(1.81*angle**4+.55*Math.sin(a*5)+.48*angle);
    p.z+=.33*face*bell(p.y-56,4)*Math.sin(a*4);
    p.z+=.26*bell(p.y-60+.25*p.x,.72)*smooth(-p.x/4);
    if(face<0)p.y+=hem*bell(p.x,1.12)*4.82;
  });
  m.print=undefined;
  m.cord(samples(34,t=>{
    const y=50.6+t*29.75,[,,d,z=0]=section(rows,y);
    return v(0,y,z-d-.063);
  }),.082,shade);
  // Back vent, yoke, and the two flap pockets.
  for(const s of sides){
    m.cord(samples(10,t=>{
      const x=1.77*t*s,y=46.68+4.66*bell(x,1.12);
      const [,w,d,z=0]=section(rows,46.53);
      return v(x,y,z-d*Math.sqrt(1-(x/w)**2)-.07);
    }),.115,shade);
    m.cord(samples(19,t=>ring(section(rows,75.4+t*1.71),Math.PI-t*1.22*s)),.095,shade);
    const flap=(u:number,t:number)=>front(rows,s*(6.94+4.98*u),56.83-.55*u-1.61*t,.23+t*.29);
    m.grid(samples(7,t=>samples(17,u=>flap(u,t))),fold,false);
    m.cord(samples(18,u=>flap(u,1)),.172,shade);
    m.cord(samples(18,u=>flap(u,.02)),.096,'#4D6D4F');
  }
  // Offset the two front edges, folding the notch over the white shirt.
  lapel(m,rows,[[71.89,.72,.79],[78.6,-4.7,4.37],[81.45,-4.37,4.09],[83.37,-3.35,3.34]],ivory,.097);
  lapel(m,rows,[[71.05,.58,.65],[75.6,-1.34,1.77],[80.73,-.68,.75]],orange,.19);
  lapel(m,rows,[[79.7,-.73,.72],[81.17,-1.48,1.51],[81.8,-1.15,1.19]],'#EC5609',.29);
  lapel(m,rows,[[66.5,-.55,-.46],[72,-5.2,1.2],[78.5,-10,-1.71],[79.08,-6.85,-2.13],
    [80.24,-7.35,-3.04],[81.72,-4.3,-3.31]],fold,.24);
  lapel(m,rows,[[65.71,-.61,-.56],[71.37,.93,4.64],[77.9,2.18,9.75],[78.67,2.45,6.48],
    [80.12,2.86,7.24],[81.87,3.06,4.28]],fold,.37);
  // Overlapping fronts, wide asymmetric peaks and a creased silk tie.
  lapel(m,rows,[[70.2,.18,.23],[75.62,-1.38,.61],[79.87,-.42,.61]],'#FF9236',.33);
  lapel(m,rows,[[71.85,.44,.55],[75.62,.57,1.81],[79.87,.33,.73]],'#BC390B',.36);
  lapel(m,rows,[[79.68,-.22,.22],[81.13,-1.27,.21],[81.5,-.92,.63]],'#FF8621',.46);
  for(const s of sides){
    m.cord(samples(17,t=>front(rows,s*(3.11+4.36*t),81.46-1.59*t,.51)),.157,shade,7);
    m.cord(samples(15,t=>front(rows,s*(7.21-1.68*t),79.78-1.47*t,.51)),.11,'#6B8768',7);
    m.cord(samples(17,t=>front(rows,s*(5.53+4.14*t),78.28-.36*t,.57)),.144,shade,7);
    m.cord(samples(22,t=>front(rows,s*(9.66-9.1*t),77.89-10.68*t,.53)),.12,shade,7);
    m.cord(samples(12,t=>front(rows,s*(9.32-4.3*t),77.7-4.78*t,.57)),.079,'#527252',6);
  }
  m.cord(samples(18,t=>front(rows,-.48+.32*Math.sin(t*4),47.62+t*18.42,.079)),.116,shade);
  m.cord(samples(20,t=>front(rows,-.66+4.1*t+1.27*Math.sin(t*Math.PI),65.87+15.66*t,.36)),.111,shade);
  m.cord(samples(12,t=>front(rows,-9.92+t*10.49,78.49-t*9.45,.32)),.14,shade);
  m.cord(samples(16,t=>front(rows,-.51+t*10.24,65.98+t*11.9,.41)),.112,shade);
  for(const s of sides){
    const collar=samples(8,t=>front(rows,s*(1.2+1.68*t),81.47-2.6*t,.38));
    m.cord(collar,.097,'#CEAF91');
  }
  lapel(m,rows,[[74.18,8.72,10.88],[76.24,10.12,10.19]],'#E1CAAB',.48);
  lapel(m,rows,[[74.13,6.57,10.16],[74.8,6.43,9.97],[76.78,8.54,8.56]],ivory,.5);
  lapel(m,rows,[[73.87,6.13,10.62],[74.55,6.1,10.49]],shade,.59);
  for(const side of sides)for(let j=0;j<3;j++){
    const a=front(rows,side*4.46+.27+j*.37*side,60.21+j*5.07,.33);
    ellipsoid(m,a.x,a.y,a.z,.92,.93,.36,shade);
    ellipsoid(m,a.x,a.y+.072,a.z+.187,.769,.769,.39,gold);
    ellipsoid(m,a.x-.135,a.y+.32,a.z+.479,.23,.15,.082,ivory,9);
  }
  keyRing(m,rows);
  for(const s of sides){
    m.bind=armJoint(s)+1;
    const x=b.shoulder*s;
    m.loft([[50.68,2.51,2.57,0,x],[51.12,2.66,2.74,0,x],[52.5,2.67,2.84,0,x]],ivory,26);
    for(let j=0;j<3;j++)ellipsoid(m,x+s*(1.96+.08*j),53.1+j*.98,2.05,.34,.31,.27,gold,9);
  }
}

function shellNecklace(m:Tailor){
  m.bind=torso(true);
  const line=samples(25,t=>{
    const a=(t-.5)*tau;
    return v(6.3*Math.sin(a),82.45-5.86*Math.max(Math.cos(a),0)**2+.29*Math.sin(a*3),
      (Math.cos(a)>0?8.71:4.67)*Math.cos(a));
  });
  m.cord(line,.17,'#50301E');
  for(const [i,p] of line.slice(0,-1).entries()){
    const t=i/25,a=(t-.5)*tau;
    const w=.88+.09*Math.sin(t*25.13),h=.82+.19*Math.cos(a*3.3);
    ellipsoid(m,p.x,p.y,p.z,w,h,w,'#FEE5C2');
    if(Math.abs(a)<1.55){
      m.cord(samples(5,u=>p.clone().add(v(u-.5,.19-.52*u,w*(.95-.42*(u-.5)**2)))),.077,'#C69A77',6);
    }
  }
}

function towel(m:Tailor){
  m.bind=torso(true);
  const cloth='#FFF0D3',crease='#CEAC8A';
  const collar=samples(20,t=>v(5.41*Math.sin(Math.PI*(t-.5)),81.72+.9*Math.sin(Math.PI*t),-3.55*Math.sin(Math.PI*t)));
  m.cord(collar,2.09,cloth,16);
  m.panel('towel');
  for(const s of sides){
    const bottom=s===1?65.02:66.86;
    const clothPoint=(t:number,u:number)=>{
      const a=s*5.44+.62*Math.sin(Math.PI*t)*s;
      const y=mix(bottom,82.73,t)+.49*(u-.41*s)**2*(1-t);
      const k=clamp((y-76.2)/6.53);
      const z=8.26-.54*(u*s)+.13*s-6.93*k**2-.02*u*u+
        .18*Math.sin(5*u-.73*t)+.09*Math.sin(8*u+.63*t);
      return v(a+u*(2.03+.24*(1-t)),y,z);
    };
    const rows=samples(52,t=>samples(16,u=>clothPoint(t,u*2-1)));
    m.grid(rows,(a,j)=>{
      if((j>=4&&j<7)||(j>=9&&j<12))return brick;
      if(a>.58&&a<1.21||a>4.76&&a<5.13)return '#E7CCAD';
      return j===0?'#E5BF98':cloth;
    },false);
    // Turn the terry cloth under the two unbroken woven stripes.
    const lip=rows[0].map(p=>p.clone().add(v(.025,-.22,-.52)));
    m.grid([lip,rows[0]],crease,false);
    m.cord(lip,.099,'#9D6347',6);
    m.cord(rows.map(row=>row[s>0?4:12].clone().add(v(0,0,.031))),.064,'#FFFCE8',6);
    m.cord(rows[0],.24,crease,8);
    for(const k of [0,16])m.cord(rows.map(row=>row[k]),.098,crease,7);
    const shoulder=samples(11,t=>samples(16,u=>{
      const a=rows.at(-1)![u*16];
      return v(a.x*(1-.32*t),a.y-.73*t*t,a.z-3.5*t);
    }));
    m.grid(shoulder,cloth,false);
  }
  m.panel('fixed');
}

function brace(m:Tailor,b:Body){
  const x=-b.hip-.18;
  m.bind=p=>blend(J.RShin,J.RThigh,p.y,32.1,3.62);
  const rows=sculpt([
    [24.52,3.81,3.97,-1.28,x-.22],[25.03,3.9,4,-1.2,x-.22],
    [27.8,3.62,3.58,-.77,x-.2],[30.34,3.27,3.47,-.09,x-.17],
    [32.04,3.22,3.48,.31,x],[34.62,3.31,3.67,.57,x],
    [36.26,3.54,3.85,.63,x],[39.22,3.91,4.42,1,x],
  ],.43);
  for(const r of rows){
    r[1]+=.29*smooth((r[0]-33)/3.39);r[2]+=.42*smooth((r[0]-33)/3.39);
  }
  const shell='#312B34',leather='#19171D',steel='#B8ADB1';
  const around=(t:number,h:number)=>ring(section(rows,h),t);
  // Open patella and stays. Both straps follow the loaded knee.
  m.grid(rows.map(r=>samples(42,t=>{
    const cut=.69*Math.sqrt(Math.max(0,1-((r[0]-32.12)/2.31)**2));
    return around(mix(cut,tau-cut,t),r[0]);
  })),shell,false);
  m.cord(samples(36,t=>around(.69*Math.cos(t*tau),32.12+2.31*Math.sin(t*tau))),.32,leather);
  for(const y of [26.63,37.11]){
    m.band(rows,y,2.94,leather,.15,34);
    m.band(rows,y,2.22,'#413944',.2,34);
    for(const s of sides)ellipsoid(m,x+s*3.84,y,.44,.36,1.24,.57,steel);
  }
  for(const s of sides){
    m.cord(samples(10,t=>v(x+s*(3.22+.33*Math.abs(2*t-1)),26.47+t*10.46,.45)),.4,leather);
    ellipsoid(m,x+3.18*s,32.1,.51,.53,1.73,1.72,leather);
    ellipsoid(m,x+3.66*s,32.1,.51,.35,1.39,1.37,steel);
    ellipsoid(m,x+3.97*s,32.1,.51,.18,.51,.51,ink);
  }
}

function ribbedSocks(m:Tailor,b:Body,tone:string,band:string,top:number,rolled=false,lower=band){
  for(const s of sides){
    m.bind=legJoint(s)+1;
    const x=s*b.hip, scale=b.mens?1.09+.38*Math.max(0,b.build-1):1.053;
    const tube=sculpt([
      [8.59,1.72,2.12,-.19,x],[10.64,1.83,2.27,-.25,x],[13.74,2.02,2.51,-.41,x+.075*s],
      [16.52,2.36,2.89,-.62,x+.13*s],[19.58,2.85,3.51,-.96,x+.17*s],[22,3.29,3.81,-1.26,x+.29*s],
      [24,3.6,3.78,-1.21,x+.28*s],
    ],.26);
    const rows=[...tube.filter(r=>r[0]<top),section(tube,top)];
    for(const r of rows){
      const u=r[0],slouch=rolled?.14+.13*Math.sin(u*3.11):0;
      const height=smooth((u-12)/7);
      r[1]*=scale+slouch;r[2]*=1.063+height*(scale-1)+slouch;
    }
    m.loft(rows,(_a,_j,y)=>{
      const d=top-y;
      if(d>.93&&d<1.94)return band;
      if(d>2.62&&d<3.59)return lower;
      return Math.cos(_a*22)<-.8?'#E2D6CC':tone;
    },44,(p,a)=>{
      const ripple=.034*Math.sin(a*19)+.092*bell(top-p.y,.46);
      p.x+=ripple*Math.sin(a);p.z+=ripple*Math.cos(a);
      if(rolled)p.y+=.31*Math.sin(a*2.4+.84*p.y)*smooth((p.y-9)/1.54);
    });
  }
}

function runners(m:Tailor,b:Body,id:'streamer'|'blackout'|'ren'|'rin'){
  m.bind=torso(false);
  const f=patterns[id];
  if(id==='streamer'){
    // Roll under the cropped tank and knot the cords at the waistband.
    m.loft([[68.78,6.92,5.25,.28],[69.02,7.04,5.39,.32],[69.83,7.31,5.65,.33]],ink,46);
    m.cord(samples(15,t=>v(3.87*(2*t-1),78.51+3.22*Math.abs(2*t-1),5.49-3.36*(2*t-1)**2)),.067,gold);
    // Anchor the knot in the same hip space as the waist. Leave the
    // lower loops free of the cloth on a change of direction.
    m.bind=J.Hip;
    const tie=(x:number,y:number,lift:number)=>{
      const {w,h,c}=waistAt(y);
      return v(x,y,c+h*Math.sqrt(1-(x/w)**2)+lift);
    };
    const knot=tie(0,61.23,.09);
    m.panel('bow');
    for(const s of sides){
      m.cord([tie(.28*s,61.27,-.12),tie(1.41*s,60.76,.33),
        tie(1.62*s,59.02,.65),tie(.89*s,59.58,.69),knot],.173,f.accent);
      const end=tie(.67*s,56.58+s*.62,1.34);
      m.cord([knot,tie(.36*s,59.83,.66),tie(.61*s,58.32,1.08),end],.158,f.accent);
      m.cord([end,end.clone().add(v(.021*s,-.44,.05))],.148,'#CAF6FF');
    }
    m.panel('fixed');
    ellipsoid(m,knot.x,knot.y,knot.z,.49,.46,.43,f.accent);
  }
  if(id==='streamer'||id==='blackout'){
    if(id==='blackout'){
      for(const s of sides){
        m.bind=armJoint(s)+1;
        const x=b.shoulder*s;
        m.loft([[50.68,1.71,1.72,.04,x],[51.07,1.91,1.92,.03,x],
          [51.47,1.97,2.02,.04,x],[51.66,1.97,2.02,.05,x],[53.74,2.14,2.14,.08,x],
          [54.02,2.21,2.18,.08,x],[54.38,2.14,2.16,.08,x]],
          (_a,j)=>j===2?'#C3FFFF':j===1||j===4?f.edge:'#101321',32);
        m.cord([v(x+s*.35,51.39,2.06),v(x+s*.34,53.78,2.27)],.137,f.edge);
      }
    }
    return;
  }
  // The mock neck and orange zip are shared. The sleeve, streak and
  // expression are the distinguishing details of these two players.
  const rows=sculpt([[76.3,4.78,5.65,.48],[77.95,4.76,5.22,.34],[79.23,4.77,4.36,.27],
    [80.62,4.4,3.76,.23],[82.04,3.16,2.91,.09],[83.27,2.78,2.66,.12],[85.16,2.64,2.59,.16]],.39);
  m.loft(rows,f.shirt,36);
  m.cord(samples(24,t=>ring(rows.at(-1)!,tau*t)),.099,'#172668',7);
  const zip=[v(0,71.76,6.86),v(0,73.6,6.98),v(0,75.11,6.76),v(0,76.4,6.38),
    ...rows.filter(r=>r[0]>76.66).map(r=>front(rows,0,r[0],.086))];
  m.cord(zip,.245,orange,8);
  m.cord([v(0,84.92,3),v(0,83.36,3.27)],.19,'#8A3615',7);
  m.cord(samples(18,t=>v(.26*Math.cos(tau*t),83.56+.69*Math.sin(tau*t),3.39-.18*Math.sin(tau*t))),.133,orange);
  ellipsoid(m,0,84.56,3.14,.37,.37,.241,'#FF9738');
  ellipsoid(m,-.12,84.61,3.358,.13,.138,.06,ivory);
}

export function accessories(k:Kit,id:OpponentId,b:Body,paint:Paint){
  const m=new Tailor();
  m.finishMask=[0,.03,.066,.65];
  switch(id){
    case 'landlord': suit(m,b);break;
    case 'kahuna':shellNecklace(m);break;
    case 'unc-afro':case 'unc-brace':case 'unc-towel':
      if(id==='unc-brace')brace(m,b);
      if(id==='unc-towel')towel(m);
      ribbedSocks(m,b,ivory,brick,id==='unc-afro'?22.6:20.8);
      break;
    case 'specs':ribbedSocks(m,b,ivory,ivory,17.68,true);break;
    case 'mimic':
      m.bind=torso(true);
      m.loft([[81.4,3.51,3.38,0],[82.69,2.95,2.86,.14],[83.28,2.8,2.71,.22]],ink,32);
      ellipsoid(m,0,82.04,3.29,.62,.53,.49,'#C8CFEE');
      break;
    default:
      runners(m,b,id);
      if(id==='ren'||id==='rin')ribbedSocks(m,b,'#FFFBFF',orange,20.88);
      if(id==='streamer')ribbedSocks(m,b,'#FFFBFF','#FC2685',17.81,false,'#16DFFF');
  }
  const g=m.finish(),slots=g.attributes.skinIndex;
  for(let i=0;i<slots.count;i++)for(let j=0;j<4;j++)
    slots.setComponent(i,j,k.slots[slots.getComponent(i,j)]);
  if(id==='landlord'){
    twoSides(g);
    k.textures.set('coat',jacket());
  }
  const cloth=paint.cloth('Costume details',k.textures.get('coat'));
  for(const material of [cloth,paint.bodyInk]){
    const piece=new SkinnedMesh(g,material);
    piece.frustumCulled=false;piece.bind(k.skeleton,new Matrix4());
    k.root.add(piece);
    if(material===cloth){
      piece.name='Accessories';
      k.garments.set(piece.name,piece);
    } else {
      piece.name='Contour';piece.renderOrder=2;
    }
  }
  // The assembled kit owns the shared geometry and skeleton.
  const release=k.dispose;
  k.dispose=()=>{cloth.dispose();release();};
}
