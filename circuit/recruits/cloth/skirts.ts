import {Matrix4,SkinnedMesh} from 'three';
import {armJoint,bell,blend,clamp,Joint,mix,smooth,Tailor,tau,v} from '../../../toon/mesh';
import {tint,type Body} from '../../../toon/roster';
import type {athleteKit} from '../../../toon/kit';
import type {Paint} from '../../../toon/rig';
import {cream,forest,ink,is,type Pattern,raspberry,white} from './design';
import {gold} from './ink';

type Kit=ReturnType<typeof athleteKit>;
const steps=<T>(n:number,fn:(t:number)=>T)=>Array.from({length:n+1},(_,i)=>fn(i/n));

function pleat(m:Tailor,id:string,b:Body,p:Pattern){
  const hana=id==='hana',bree=id==='bree',lux=id==='lux';
  const field=p.team?.primary??(id==='indy'?'#2F2734':hana?raspberry:bree?forest:lux?gold:cream);
  const shade=tint(field,ink,.39),flare=tint(field,white,.21),edge=tint(field,ink,.69);
  const insert=p.team?.secondary??(id==='indy'?'#915296':hana?'#202547':bree?cream:lux?ink:'#BEA98D');
  const bottom=bree?44.8:hana?45.6:lux?46.43:47.71;
  const count=id==='indy'?11:hana?14:bree?12:16;
  const rows=[0,.18,.57,1.18,1.66,2.2,2.62,3.03,3.45,4.1,4.86,5.51,6.4,7,7.78,8.47,9.32,10,10.88,11.54,12.04,12.53,13.1,13.74,14.32,15.06,15.84,16.21];
  const band=rows.filter(h=>h<61.15-bottom).concat(61.15-bottom);
  const columns=[0,.035,.11,.38,.72,.94,1,.929,.832,.832,.915,1];
  const recess=[-.02,.015,.15,.17,.12,.25,.21,.01,-.19,-.29,-.23,-.02];
  for(let i=0;i<count;i++){
    const at=(x:number,h:number)=>{
      const t=clamp(h/(61.15-bottom)),hang=1-smooth(t);
      const overlap=mix(columns[x],x/(columns.length-1),smooth((t-.66)/.3));
      const a=(i+overlap-.48)*tau/count;
      const depth=recess[x]*mix(3.4,.51,t);
      const flare=(1-t)**1.05+.078*Math.sin(t*Math.PI);
      const w=(7.98+flare*(id==='indy'?4.1:5.19))*(b.hip/4.84)+depth;
      const d=5.75+flare*2.86+depth;
      const lift=hang*(.47*Math.sin(3*a+.59)+.29*Math.cos(5*a)+.51*Math.sin(a)**4);
      return v(w*Math.sin(a),bottom+h+lift,d*Math.cos(a)-.27*(1-hang));
    };

    m.grid(band.map(h=>columns.map((_,j)=>at(j,h))),(a,j)=>{
      const col=Math.floor(a*columns.length/tau);
      if(id==='indy')return i===count-1&&col===2?insert:col>5?edge:col===4?shade:field;
      if(col>5)return col===6?edge:col===10?shade:insert;
      if(!j)return edge;
      if(hana&&j<=2)return white;
      if(bree&&j<5)return j===1||j===3?insert:j===4?gold:field;
      if(!hana&&!bree&&!lux&&(j===1||j===3))return p.team?.secondary??forest;
      if(bree&&(i===2||i===count-2)&&col<4)return insert;
      if(lux&&(i===2||i===count-2)&&col<5)return col===2||col===1?white:ink;
      return col===0?shade:col===1||col===5?flare:field;
    },false);
    m.cord(band.map(h=>at(6,h)),.049,edge,5);
  }
}

function tails(m:Tailor,id:string,b:Body,p:Pattern){
  const gi=is.gi(id),ax=b.hip/5;
  const dye=p.shirt,crease=tint(dye,'#0F0B1F',gi?.37:.61);
  const edge=p.team?.shadow??(gi?'#B7A8C1':'#161219');
  const selvedge=p.team?.shine??(gi?'#DBCFDE':'#493B40');
  const base=gi?id==='jun'?50.9:51.22:id==='brick'?52.19:52.83;
  const point=(a:number,t:number,layer=0)=>{
    const down=1-t;
    const face=Math.cos(a),side=Math.sin(a),seam=Math.abs(Math.sin(a));
    if(!gi){
      const tuckIn=.19*smooth((t-.94)/.06);
      const w=(8.16+2.23*down)*ax-tuckIn,h=(5.74+1.27*down)*ax-tuckIn;
      const opening=1-smooth(t/.81),cut=bell(a-Math.PI,.11);
      const tuck=.31*bell(Math.abs(side)-.52,.15)*Math.sin(t*Math.PI);
      const lift=(.63+1.1*cut+.83*Math.max(0,face)**19)*opening;
      return v((w+layer)*side,base+t*(62.27-base)+lift,(h+layer-tuck)*face-.16);
    }
    const vent=2.36*bell(face,.075);
    const fluting=.13*Math.sin(6*a+.48)+.071*Math.cos(10*a);
    const depth=.22*bell(t-.94,.09)+down*fluting+layer;
    const w=(7.99+3.03*down+.6*Math.sin(t*Math.PI))*ax+depth;
    const d=(5.5+1.63*down+.64*Math.sin(t*Math.PI))*ax+depth;
    return v(w*side,base+t*(61.87-base)+(vent+.33*seam)*down**3,d*face-.24);
  };
  const folds=[0,.013,.045,.068,.09,.112,.15,...steps(21,t=>mix(.19,1,t))];
  if(gi){
    const shell=folds.map(t=>steps(128,u=>point(u*tau,t)).slice(0,-1));
    m.grid(shell,(_,j)=>j===0?edge:j===1||j===4?selvedge:dye);
    m.cord([...shell[0],shell[0][0]],.061,edge,7);
    const front=(x:number,t:number,lift:number)=>point(Math.asin(clamp(x/(7.97+3.06*(1-t)),-.98,.98)),t,lift);
    for(const x of [-6.87,-7.18])m.cord(steps(23,t=>front(x+2.41*t,t,.094)),.058,edge,6);
    for(const s of [-1,1]){
      for(const delta of [.024,-.024])m.cord(steps(15,t=>point(s*(Math.PI*.5+delta),t*.58,.07)),.045,crease);
    }
  }else{
    // The two coat fronts open below the button stance. The returned
    // edge casts its own narrow shadow onto the trouser fly in motion.
    const notch=(t:number)=>.218*(1-smooth(t/.83));
    const shell=folds.map(t=>steps(128,u=>point(mix(notch(t),tau-notch(t),u),t)));
    m.grid(shell,(_,j)=>j===0?edge:j===1?selvedge:dye,false);
    m.cord(shell[0],.073,edge,7);
    for(const s of [-1,1]){
      const seam=steps(29,t=>point(s*notch(t),t,.05));
      const back=steps(29,t=>point(s*notch(t),t,-.24));
      m.grid(s>0?[back,seam]:[seam,back],edge,false);
      m.cord(seam,.094,edge);
      m.cord(steps(27,t=>point(s*(notch(t)+.024),t,.058)),.034,'#524348');
      const pocket=(u:number,t:number)=>point(s*(.409+.63*u),.491+.2*t+.058*u,.31+.13*(1-t));
      m.grid(steps(4,t=>steps(12,u=>pocket(s>0?u:1-u,t))),(_,j)=>[edge,'#32292E','#342B31',crease][j],false);
      m.cord(steps(16,u=>pocket(u,0)),.119,edge);
      m.cord(steps(16,u=>pocket(u,1)),.067,'#44343A');
    }
    m.cord(steps(18,t=>point(Math.PI,t,.082)),.067,crease);
  }
}

// Zia's loose tank falls over both hips. Keep the undulating bound
// edge on its own rings so it can follow the lead thigh independently.
function jerseyTail(m:Tailor,b:Body,p:Pattern){
  const rows=[0,.18,.39,.64,.91,1.39,1.94,2.49,3.01,3.62,4.4,5.08,5.85,6.51,7.18,7.93,8.63,9.31,9.87];
  const skirt=rows.map(h=>steps(64,u=>{
    const a=u*tau,r=Math.sin(a),z=Math.cos(a),t=h/9.87;
    const rear=smooth((-z+.26)/.78),hang=1-smooth(t);
    const toss=hang*(.77*Math.sin(2*a+.44)+.53*Math.cos(3*a-.46)+
      (b.mens?1.46:2.55)*smooth(-r))*(1-.87*rear);
    const ripple=.31*Math.cos(5*a+1.16*t)+.26*Math.sin(3*a-3*t);
    const waist=bell(h-6.81,1.39);
    const width=mix(b.mens?10.89:10.72,b.mens?8.55:7.41,smooth(t))+ripple+.48*waist;
    const depth=mix(7.1,b.mens?5.96:5.34,smooth(t))+ripple-.76*rear*hang+.2*waist;
    return v(r*width*b.hip/4.84,54.21+h+toss+(b.mens?2.22*(1-t):0),z*depth-.18);
  }));
  const deep=p.team?.shadow??(b.mens?'#0B1632':'#435B91'),flare=p.team?.shine??'#BFD3F7';
  m.grid(skirt,(_,j)=>j===0?deep:j<=2?p.edge:j===3?deep:j===4?flare:p.shirt,false);
  // Fold the underside back into the shorts instead of leaving a
  // bright double-sided lip when the leading hip pivots to camera.
  const lining=skirt[0].map(q=>v(.85*q.x,q.y+.18,.83*q.z));
  m.grid([lining,skirt[0]],deep,false);
  m.cord(skirt[0],.079,deep,6);
}

export function overskirt(id:string,b:Body,k:Kit,paint:Paint,cut:Pattern){
  const pleated=is.pleats(id);
  const longTank=id==='zia'||id==='rui';
  if(!pleated&&!is.gi(id)&&!is.suit(id)&&!longTank)return;
  const shape=new Tailor();
  shape.finishMask=[0,.034,.069,.55];
  if(pleated)pleat(shape,id,b,cut);else if(longTank)jerseyTail(shape,b,cut);else tails(shape,id,b,cut);
  const material=paint.cloth('Folded cloth');
  function mount(part:Tailor,name:string){
    const g=part.finish();
    for(const face of [material,paint.bodyInk]){
      const mesh=new SkinnedMesh(g,face);
      mesh.frustumCulled=false;mesh.bind(k.skeleton,new Matrix4());
      k.root.add(mesh);
      if(face===material){mesh.name=name;k.garments.set(name,mesh);}
      else{mesh.name='Contour';mesh.renderOrder=2;}
    }
    return g;
  }
  if(is.gi(id)){
    // A turned cuff opens around the forearm, widening below the elbow.
    // Both the inside and outside of the opening are on the sleeve bones.
    const scale=b.muscle;
    for(const s of [-1,1] as const){
      const cuff=new Tailor(),arm=armJoint(s);
      cuff.bind=p=>blend(k.slots[arm+1],k.slots[arm],p.y,63.05,3.4);
      cuff.finishMask=[0,.042,.05,.45];
      const cx=s*(b.shoulder+.12);
      const thread=cut.team?[cut.team.shadow,cut.team.fold,cut.team.deep,cut.team.shine,cut.team.fold,cut.team.primary,cut.team.fold,cut.team.primary]:['#AFA1B4','#C8B9CF','#938294','#F4EEFB','#C2B6CE','#FFF9FF','#E5DCEE','#F9F2FC'];
      cuff.loft([[57.99,1.6,1.55],[57.93,2.34,2.25],[56.98,3.77,3.79],
        [56.98,3.94,3.93],[57.21,3.98,3.97],[57.33,3.97,3.96],[58.37,3.93,3.93],
        [58.57,3.85,3.83],[60.93,3.19,3.23]],(_,j)=>thread[j],52,(p,a)=>{
        p.x=cx+p.x*scale;p.z*=scale;p.y+=.31*Math.sin(a)*s+.24*Math.cos(a);
      });
      mount(cuff,(s>0?'Left':'Right')+' sleeve return');
    }
  }
  const g=mount(shape,pleated?'Pleated skirt':longTank?'Bound tank hem':'Jacket tails'),{position:p,skinIndex:bone,skinWeight:w}=g.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const reach=smooth((59.43-y)/(pleated?14.19:9.8));
    const left=smooth((x+2.67)/5.34);
    const drape=reach*(.61+.31*smooth((z+3.06)/7.14));
    // Carry the front folds with the shorts over a bent thigh. Fade
    // back to the loose drape at the sides and below the leg opening.
    const front=pleated?smooth((z+1.8)/4.9)*smooth((y-44.5)/4.75):0;
    const follow=mix(drape,smooth((59.43-y)/7.7),front);
    bone.setXYZW(i,k.slots[Joint.Hip],k.slots[Joint.LThigh],k.slots[Joint.RThigh],0);
    w.setXYZW(i,1-follow,follow*left,follow*(1-left),0);
  }
  const dispose=k.dispose;
  k.dispose=()=>{material.dispose();dispose();};
}
