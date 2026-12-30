import type {Material} from 'three';
import {sculptWoman,type WomanFit} from '../atelier/women';
import {lock,reflect,type Fasten} from '../heads/mane';
import {tau,mix,tint,type Knot,type Point} from '../heads/mesh';
import {curve,dye,type Sculpt} from '../heads/sculpt';

type Ink=Parameters<typeof lock>[2];
type Hair=(m:Sculpt,anchor:Fasten,h:Ink)=>void;
const sides=[-1,1];
const metal:Point=[.08,0,.88];
function silk(base:string,light:string,shadow:string,glint:string):Ink {
  return {base,light,return:shadow,edge:tint(shadow,'#140d20',.62),glint,tip:light,gloss:.21};
}
function ribbon(m:Sculpt,h:Ink,path:Knot[],axis:Point=[0,0,1],flash=0,twist=0){
  lock(m,path,h,{axis,thin:true,edge:.76,twist,part:.45,
    light:flash?[flash,.141,.053]:undefined,gleam:[.82,-.81,.65]});
}

// Close the swept hairline around the ears and nape, with fine grooves
// converging at the crown. Sculpted locks overlap this continuous shell.
function roots(m:Sculpt,h:Ink){
  m.grid(112,30,(u,t)=>{
    const a=u*tau,c=Math.cos(a),s=Math.sin(a);
    const edge=c>0?-1.35+4.39*c**.69:-1.35+3.32*c;
    const b=mix(Math.asin(edge/7.15),Math.PI/2,t);
    const comb=Math.cos(31*a+2.2*t+Math.sin(a*5));
    const r=Math.cos(b)*(1+.007*comb);
    return {p:[5.14*s*r,7.15*Math.sin(b),-.68+6.65*c*r],
      c:dye(h.return,h.base,.44+.22*comb+.26*t),art:[.18,0,.14]};
  },true);
  for(const s of sides)for(let i=0;i<6;i++){
    const a=i*.4+.51,x=s*Math.sin(a),z=Math.cos(a);
    const bottom=z>0?-1+4.5*z**.7:-1+3*z;
    const arc:Knot[]=Array.from({length:6},(_,j)=>{
      const b=mix(Math.asin(bottom/7.15),1.58,j/5),r=Math.cos(b);
      return [x*5.2*r,7.2*Math.sin(b),-.68+z*6.66*r,.034+1.12*r,.056+.25*r];
    });
    ribbon(m,h,arc,[x,.49,z],i%2?.37:0);
  }
}

function headband(m:Sculpt,color:string){
  m.grid(96,10,(u,t)=>{
    const a=tau*u,c=Math.cos(a),s=Math.sin(a),y=.54+1.44*c+1.68*t;
    const r=Math.sqrt(1-(y/7.15)**2)+.09+.015*Math.sin(t*Math.PI);
    return {p:[5.16*r*s,y,-.68+6.59*r*c],
      c:dye(color,'#240d28',t===0||t===1?.48:.065+.055*Math.cos(t*13+a)),art:[.24,0,.08]};
  },true);
}

// Face-framing tendrils spiral on both sides of the ears.
function tendril(m:Sculpt,h:Ink,s:number,extent:number,r:number){
  const path:Knot[]=Array.from({length:12},(_,i)=>{
    const t=i/11,a=t*10+1.64;
    return [s*(4.51+r*Math.sin(a)),2.96-extent*t,3.19+r*Math.cos(a),
      .32*(1-t)+.012,.24*(1-t)+.012];
  });
  ribbon(m,h,path,[s*.55,.18,1],.3,.51*s);
}

function tails(anchor:Fasten,h:Ink,kind:'aya'|'bia'|'mara'){
  const straight=kind==='aya',large=kind==='bia';
  const m=anchor([.56,6.33,-5.49],straight?.61:.51,0,'pony');
  const n=large?16:11;
  if(large){
    for(let j=0;j<6;j++){
      const path:Knot[]=Array.from({length:24},(_,i)=>{
        const t=i/23,a=j*.85+t*(19+j*.92);
        return [mix(.56,-1.18-1.06*j-1.5*Math.sin(t*4)+1.17*Math.cos(a),Math.min(1,t*4.6)),
          6.39+2.1*Math.sin(13*t)*Math.exp(-6*t)-t*(22+Math.sin(j)*2.61),-6.27-t*3.96+.94*Math.sin(a),i===23?.019:.68,i===23?.017:.61];
      });
      ribbon(m,h,path,[-.47,.2,1],.27,.86);
    }
  }
  for(let i=0;i<n;i++){
    const a=tau*i/n,x=Math.cos(a),z=Math.sin(a);
    const length=straight?23:large?25:20;
    const width=large?5.12:straight?3.17:3.94;
    const wave=straight?.29:large?.88:1.21;
    const path:Knot[]=Array.from({length:straight?9:17},(_,j)=>{
      const t=j/(straight?8:16),bend=a+t*(large?22:14);
      const spread=Math.sin(Math.PI*t*.89)**.55;
      const mass=.26+Math.sin(t*Math.PI)**.48;
      const size=(large?1.19:1.04)*mass*(j===0?.46:t===1?.035:1);
      return [.56+x*width*spread+(large?1.63:straight?1.56:3.06)*spread+wave*Math.sin(bend)*spread+1.81*Math.sin(t*4.2),
        6.33+3.3*Math.sin(t*5.78)*Math.exp(-t*3.5)-t*t*(length+2.5*x)+1.54*z*spread+1.34*Math.sin(a*3.45)*t,
        -5.49-8.18*(1-(1-t)**4)+z*width*.68*spread+wave*Math.cos(bend)*spread,
        size,size*.83];
    });
    ribbon(m,h,path,[x,.54,z],i%3===0?.24:0,.7*x);
    if(!straight && i%2===0){
      const skein=path.map(([px,py,pz,r],j):Knot=>{
        const t=j/(path.length-1),twist=t*6+a;
        return [px+x*r*.71+Math.sin(twist)*.75,py+.41*Math.sin(twist),pz+z*r*.76,
          .035+.27*Math.sin(Math.PI*t)**.48];
      });
      ribbon(m,{...h,base:h.light,light:h.glint},skein,[x,.45,z],.33);
    }
  }
  m.oval([.56,6.33,-5.49],[1.42,1.38,1.41],h.edge);
}

const aya:Hair=(m,anchor,h)=>{
  tails(anchor,h,'aya');
  for(const s of sides){
    ribbon(m,h,reflect([[.64,6.33,2.75,.58],[1.07,4.65,4.35,1.23,.62],
      [3.11,2.23,4.38,.83,.46],[4.39,.49,3.24,.44],[4.22,-3.88,3.42,.012]],s),[s*.4,.4,1],.39);
    tendril(m,h,s,7,.28);
  }
  ribbon(m,h,[[-.46,6.66,2.32,.34],[.37,4.11,5.1,.62],[.11,2.56,5.64,.55],[-1.29,.71,5.3,.01]]);
  for(const y of [2.2,3.26]){
    const path:Knot[]=[[-3.44,y-.41,4.25,.155],[-4.55,y,3.59,.19],[-4.67,y+.49,2.32,.15]];
    m.tube(path,'#82d7ff',metal);
    m.tube(path.map(([x,y,z]):Knot=>[x-.06,y+.12,z+.08,.048]),'#ebffff',metal);
  }
};

const nia:Hair=(m,anchor,h)=>{
  headband(m,'#d1ea18');
  for(const s of sides)ribbon(m,h,reflect([[2.88,4.73,3.41,.11],[3.82,2.63,4.43,.38],
    [4.31,.74,3.61,.24],[4.07,-1.83,3.24,.14],[4.66,s>0?-3.94:-5.13,2.61,.014]],s));
  const tail=anchor([0,1,-5.03],.37,0,'backBraid');
  const centers:Point[]=[[0,5.7,-5.74],[3.96,2.2,-9.05],[5.64,-6.82,-10.54],[5.26,-14.43,-12.7],
    [3.96,-21.88,-13.39],[2.16,-28.16,-13.04],[1.51,-34.02,-12.9]];
  for(let i=0;i<centers.length-1;i++){
    const a=centers[i],b=centers[i+1],r=3.84-i*.39;
    tail.oval(a,[r*.58,.71,r*.61],'#c7dd19',[.25,0,.13]);
    tail.oval([a[0],a[1]+.19,a[2]],[r*.61,.21,r*.64],'#e6fd55');
    for(let j=0;j<9;j++){
      const angle=tau*j/9,x=Math.sin(angle),z=Math.cos(angle);
      const section:Knot[]=Array.from({length:6},(_,k)=>{
        const t=k/5, bulge=Math.sin(t*Math.PI)**.68;
        const spread=r*(.22+.58*bulge);
        return [mix(a[0],b[0],t)+x*spread,mix(a[1],b[1],t)+z*bulge*(i===0?3:.47),
          mix(a[2],b[2],t)+z*spread,r*(.11+.23*bulge),r*(.13+.19*bulge)];
      });
      ribbon(tail,h,section,[x,.37,z],j%3===0?.35:0);
    }
  }
  ribbon(tail,h,[[1.51,-34,-12.9,1],[1.47,-36,-13.1,1.65],[1.16,-39.9,-12,.04]],[0,.1,-1],.4);
};

const anika:Hair=(m,anchor,h)=>{
  headband(m,'#b41229');
  for(const s of sides)ribbon(m,h,reflect([[.42,6.88,.63,.37],[2.54,5.72,2.99,.87,.62],
    [4.27,3.28,3.71,.46],[4.26,.26,3.36,.22],[4.24,-6.26,2.43,.014]],s),[s*.5,.42,1],.35);
  for(const s of sides)tendril(m,h,s,s<0?9:7.6,.17);
  // A braided coronet rolling from the part into the shoulder weave.
  for(let i=0;i<3;i++){
    const braid:Knot[]=Array.from({length:29},(_,j)=>{
      const t=j/28,a=-1.42+3.22*t,p=tau*(t*2.5+i/3);
      const r=1+.064*Math.cos(p);
      return [-5.72*Math.sin(a)*r,7.63*Math.cos(a)*r,2.17-3.92*t+.71*Math.sin(p),.8,.74];
    });
    ribbon(m,h,braid,[0,.44,1],.32);
  }
  const braid=anchor([-5.69,.42,-3.21],-.31,-1,'plait');
  const spine=[[5.17,1.33,-2.42,1.39],[6.54,-3.81,-3.95,1.56],[6.84,-8.54,.73,1.73],
    [6.32,-13.17,4.99,1.53],[5.81,-17.98,6.39,1.37],[5.61,-22.1,6.62,.8]];
  for(let i=0;i<3;i++){
    const path:Knot[]=Array.from({length:74},(_,j)=>{
      const t=j/73,p=tau*(2.92*t+i/3);
      const [x,y,z,r]=curve(spine,t);
      return [-x-Math.sin(p)*r*.77,y,z-.51*r*Math.sin(2*p),r*.7,r*.61];
    });
    ribbon(braid,h,path,[0,.41,1],.55);
  }
  braid.oval([-5.61,-22.1,6.62],[1.13,.63,1.12],'#edcf9b',metal);
  for(const s of sides) ribbon(braid,h,[[-5.61,-22.44,6.62,.72],[-5.61+s*.53,-24.61,6.81,1.19,.72],
    [-5.28+s*.48,-26.6,7,.88,.54],[-5.04+s*.85,-29.13,6.78,.03]],[.4*s,0,1],.44);
};

function waves(m:Sculpt,h:Ink,s:number,volume:number){
  for(let i=0;i<3;i++){
    const d=i*.79;
    ribbon(m,h,reflect([[.26,4.31,4.62-d,.27],[1.46,5.58+volume+d,4.03-d,.98,.82],
      [3.35,5.37+volume*.38+d*.34,3.56-d,1.12,.98],
      [4.49,3.47,2.56-d,.91,.58],[5.05,2.38,.7-d,.66],[4.9,1.38,-2.14-d,.02]],s),
      [.43*s,.54,1],.28,.69*s);
  }
}

const bia:Hair=(m,anchor,h)=>{
  tails(anchor,h,'bia');
  for(const s of sides){
    waves(m,h,s,.74);
    ribbon(m,h,reflect([[.22,4.37,4.06,.07],[1.16,4.04,4.98,.65],
      [2.67,3.47,4.81,.66],[4.62,2.11,3.44,.47],[5.75,3.82,1.48,.02]],s),[s*.44,.35,1],.54);
    tendril(m,h,s,9.6,1.01);
    const ear=m.lobe!(s);
    m.oval(ear,[.268,.26,.26],'#ffdf68',metal);
    const end=m.pendant(ear);
    m.tube(Array.from({length:19},(_,i):Knot=>{
      const t=i/18*tau;
      return [ear[0]+s*.56*Math.sin(t),ear[1]-1.02*(1-Math.cos(t)),ear[2]+.69*Math.sin(t),.124];
    }),'#ffd048',metal,[s*.77,0,-.61],2,8);
    end();
  }
};

const mara:Hair=(m,anchor,h)=>{
  tails(anchor,h,'mara');
  ribbon(m,h,[[1.71,5.23,3.57,.16],[.43,4.74,4.44,.68],[-.95,3.47,5.02,.82],
    [-2.73,2.67,4.89,.57],[-3.71,2.93,4.61,.19],[-4.57,3.56,3.18,.013]],[-.14,.15,1],.48);
  for(const s of sides){
    waves(m,h,s,s<0?.41:.03);
    tendril(m,h,s,s<0?8.3:6.65,.66);
    ribbon(m,h,reflect([[.64,4.05,4.47,.29],[1.24,4.54,4.95,.73,.54],
      [3.89,2.76,4.25,.89,.52],[5.19,2.74,2.46,.56],[5.69,4.07,-.69,.013]],s),[.45*s,.2,1],.43);
  }
};

const suki:Hair=(m,anchor,h)=>{
  const tips=anchor([0,4,-1],.16,0,'crop');
  for(let i=0;i<7;i++){
    const a=i*.77,x=Math.sin(a),y=Math.cos(a);
    ribbon(tips,h,[[-.74,5.96,-.24,.28],[-1.1+1.7*x,7.18,1.9*y,1.1,.79],
      [-.42+3*x,8.15+.77*y,.43+2.8*y,.73,.45],[.47+4*x,8.11+.91*y,.93+3*y,.34,.23],
      [1.47+4.57*x,8.84+1.33*y,1.29+3*y,.018]],[x,.11,y],.47);
  }
  for(let i=0;i<17;i++){
    const a=tau*i/17,x=Math.sin(a),z=Math.cos(a),bend=(i%3-1)*.54;
    const point=(r:number,y:number,w:number,d:number):Knot=>[x*r+z*d,y,-.63+z*r-x*d,w,w*.69];
    const y=3.58+1.23*Math.sin(i*3.52);
    ribbon(tips,h,[point(.74,6.58,.39,0),point(3.14,6.43,1.39,.67),
      point(4.91,5.09,1.06,1.18),point(5.78,y,.57,1.94),point(6.23+bend,y+1.19,.024,2.65)],
      [x,.54,z],i%2?.31:0,.83);
    if(z<.46)ribbon(m,h,[point(4.27,3.7,.36,0),point(5.26,1.48,1.21,.47),
      point(5.52,-1.33+z,.99,1.07),point(5.43,-2.3+z,.46,1.5),point(6.4,-1.5+z,.017,2.55)],
      [x,.17,z],.29);
  }
  ribbon(m,h,[[-2.56,5.65,2.27,.49],[-1.74,5.32,4.61,1.55,.85],
    [.18,3.51,5.19,1.28,.77],[.97,1.3,5.56,.65,.41],[.69,.11,5.44,.013]],[.14,.5,1],.39,.26);
  ribbon(m,h,[[-1.54,6.1,2.17,.36],[.75,5.64,4.08,1.39,.84],
    [2.19,3.57,4.92,1.26,.68],[2.37,1.36,5.14,.68],[1.28,.17,5.48,.017]],[.34,.41,1],.47);
  for(const s of sides){
    ribbon(m,h,reflect([[.47,5.76,2.7,.33],[2.34,4.21,4.74,1.34,.63],
      [3.14,2.19,4.59,.88],[4.49,.69,3.58,.53],[5.16,1.18,3.04,.028]],s),[s*.31,.33,1],.41);
    ribbon(m,h,reflect([[3.91,4.26,2.37,.29],[4.38,2.14,3.49,1.02,.68],
      [4.26,-.65,3.21,.72],[3.95,-2.17,2.81,.44],[4.37,-2.56,2.19,.018]],s),[s*.61,.15,1],.33);
  }
  ribbon(m,h,[[-2.17,5.47,3.81,.38],[-2.01,4.28,5.08,1.02],
    [-1.74,2.84,5.33,.79],[-.59,1.44,5.58,.027]],[-.36,.42,1],.43);
};

const ines:Hair=(m,anchor,h)=>{
  const short=anchor([0,2.2,-1.3],.17,0,'bob');
  const honey={...h,base:'#efb270',light:'#ffdc9b',return:'#9c572f'};
  for(let i=0;i<19;i++){
    const a=1.07+i*(tau-2.14)/18,x=Math.sin(a),z=Math.cos(a);
    const path:Knot[]=Array.from({length:15},(_,k)=>{
      const t=k/14,b=t*14+i*1.4;
      const r=2.2+5.12*Math.sin(t*2.27)+.86*Math.sin(b);
      const w=.26+Math.sin(Math.PI*t)*.69;
      return [r*x+.79*Math.cos(b)*z,6.32-t*(10.54+1.65*Math.cos(i*3.3)),
        -.62+r*z-.79*Math.cos(b)*x,k===14?.023:w,w*.74];
    });
    ribbon(short,i%3===0?h:honey,path,[x,.37,z],.34,1.09);
    if(i%2===0){
      const flyaway=path.map(([px,py,pz],j):Knot=>{
        const t=j/14,k=i*.43+18*t;
        return [px+.67*x+.58*Math.sin(k)*z,py+.61*Math.sin(k),pz+.85*z-.58*Math.sin(k)*x,
          .024+.233*Math.sin(t*Math.PI)**.55];
      });
      ribbon(short,honey,flyaway,[x,.23,z],.41);
    }
  }
  for(let i=0;i<4;i++){
    const d=i*.72;
    ribbon(m,i===1?h:honey,[[2.6,5.99,.71-d,.37],[.37,7.21+d*.39,2.83-d,1.26],
      [-1.6,6.52+d*.28,4.06-d,1.41,.88],[-2.19,4.14,5.16-d,.96],
      [-4.5,2.84,4.45-d,.92],[-5.07,.72,4.1-d,.59],[-4.36,-1.29,3.72-d,.03]],
      [-.37,.38,1],.56,-.7);
  }
  ribbon(m,honey,[[2.43,5.92,1.27,.44],[.55,7.33,3.33,1.67,.9],
    [-1.34,5.51,4.96,1.02],[-1.61,2.92,5.5,.72],[-3.25,2.21,5.18,.47],[-3.91,2.56,4.82,.02]],[-.48,.4,1],.46);
  tendril(m,honey,-1,7.94,.44);
  for(const s of sides)m.oval(m.lobe!(s),[.33,.34,.31],'#ffefe2',metal);
};

const yuna:Hair=(m,anchor,h)=>{
  for(const s of sides){
    m.oval([s*5.21,-1.63,-2.62],[2.28,2.45,2.53],h.return);
    for(let j=0;j<3;j++){
      const path:Knot[]=Array.from({length:32},(_,i)=>{
        const a=tau*i/31,b=4*a+j*tau/3,r=1.84+.32*Math.sin(b);
        return [s*(5.89+.57*Math.cos(b)+.55*Math.sin(a)),-1.57+r*Math.cos(a),
          -2.3+r*Math.sin(a),.72,.71];
      });
      ribbon(m,h,path,[s,.21,.33],.32);
    }
    const tail=anchor([s*4.45,-2.65,2.33],.12,s,'temple');
    ribbon(tail,h,reflect([[3.42,4.12,2.85,.56],[4.41,1.28,3.46,.64],[4.65,-2.89,2.42,.37],
      [4.22,-6.63,2.39,.22],[3.7,-8.42,2.33,.016]],s),[.39*s,.21,1],.28);
  }
  for(let i=-4;i<=4;i++){
    const x=i*.87,edge=1.23+.062*x*x+.15*Math.sin(i*2.6);
    ribbon(m,h,[[x*.29,6.85,.48,.31],[x*.64,5.49,3.62,.74,.56],
      [x*.91,3.16,5.19-x*x*.088,.76,.48],[x,edge+.35,5.61-x*x*.124,.63,.33],
      [x+.13,edge,5.43-x*x*.123,.18,.067]],[.094*x,.41,1],.62);
  }
};


function portrait(style:Hair,ink:Ink,fit:WomanFit){
  return (scalp:Sculpt,hair:Sculpt,anchor:Fasten,skin:string,material:Material)=>{
    const form=sculptWoman(scalp,skin,fit,material);
    hair.lobe=scalp.lobe;
    if(style===anika||style===mara){
      const freckles=tint(skin,ink.return,style===mara?.59:.43);
      for(const s of sides)for(let i=0;i<16;i++){
        const x=s*(.51+(i*.781)%2.65),y=-2.11+.28*Math.sin(i*2.33+s)-i*.018;
        const r=.024+.016*(1+Math.sin(7*i));
        scalp.disc(x,y,r,r*.84,form.at(.026),freckles,[.44,1,0]);
      }
    }
    roots(hair,ink);
    style(hair,anchor,ink);
  };
}

export const womenHeads={
  aya:portrait(aya,silk('#252331','#404059','#100f1c','#999dc7'),
    {size:.989,socket:[2.2,-1.93,.29,.33,1.04,.96],brows:[.24,.17,-.09],iris:'#4b302b',light:'#cea487',brow:'#251c29',lashes:{thickness:.92,wing:.9,lowerFlick:false}}),
  bia:portrait(bia,silk('#773421','#a6552d','#381721','#f39855'),
    {size:1.036,socket:[2.36,-1.89,.18,-.19,.97],brows:[.365,.256,-.112],iris:'#39632f',light:'#bbda69',brow:'#48201f',lip:'#ae3531',mood:'call',lashes:{thickness:1.16,wing:1.21}}),
  anika:portrait(anika,silk('#ebc397','#ffebc6','#9f6645','#fff7e7'),
    {size:1.015,socket:[2.24,-1.81,.09,.55,.98,.92],brows:[.167,.192,.09],iris:'#538575',light:'#b1ecd2',brow:'#935831',lash:'#442a2c',lashes:{thickness:.95,wing:1.15}}),
  suki:portrait(suki,silk('#282742','#474b77','#151329','#858fce'),
    {size:.985,socket:[2.16,-2.03,.36,.39,1.1,.94],brows:[.285,.219,.081],iris:'#3d2829',light:'#d19661',brow:'#21182a',mood:'smirk',lashes:{thickness:.91,wing:.74,lowerFlick:false}}),
  mara:portrait(mara,silk('#bc491e','#f3782e','#702420','#ffb865'),
    {size:1.036,socket:[2.14,-1.94,.425,.54,.99,.91],brows:[.14,.231,.036],iris:'#2d7763',light:'#9fe29c',brow:'#8a3223',lashes:{thickness:1.04,wing:1.08}}),
  nia:portrait(nia,silk('#261d24','#453537','#100f1b','#92796a'),
    {size:1.006,socket:[2.32,-1.86,.25,.27,1.04,.94],brows:[.26,.25,-.08],iris:'#48291e',light:'#cc8942',brow:'#25131b',mood:'smirk',lashes:{thickness:1.12,wing:1.13}}),
  ines:portrait(ines,silk('#683b29','#985132','#381b21','#f1b36e'),
    {size:1.016,socket:[2.42,-1.99,.33,.35,1.06,.95],brows:[.23,.18,-.123],iris:'#593023',light:'#d08d53',brow:'#421b1a',lip:'#ac4941',mood:'smirk',lashes:{thickness:1.17,wing:1.23}}),
  yuna:portrait(yuna,silk('#8f1c3c','#bc2850','#491124','#f77391'),
    {size:.998,socket:[2.18,-2.13,.445,.48,1.02,.89],brows:[.155,.22,.02],iris:'#842038',light:'#ea6778',brow:'#501326',lashes:{thickness:1.09,wing:1.27,lowerFlick:false}}),
};
