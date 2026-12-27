import type { Hair } from '../../heads/styles';
import { add, dot, scale, sub, tau, unit, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, loft, pointOn, smooth, type Sculpt, type Tint } from '../../../toon/heads/sculpt';

// A broad plait needs a separate cross section perpendicular to each lock.
// A slice across the whole braid flattens the diagonal at every crossing.
function plait(shape:Sculpt,path:Knot[],turns:number,axis:Point,colour:Hair,phase:number){
  const rows=Math.ceil(turns*60),core=loft(path,axis,rows);
  const recess=dye(colour.edge,colour.return,.28);
  shape.tube(path.map(([x,y,z,w,d])=>[x,y,z,.504*w,.502*(d??w)]),recess,[.47,0,.04],axis,4,12);
  for(let k=0;k<3;k++){
    const angles=core.map((_,j)=>{
      const t=j/rows;
      return tau*(turns*t*(.841+.159*t)+k/3)+phase;
    });
    const depthWave=angles.map(a=>Math.sin(2*a));
    const strand:Knot[]=core.map(({p,w,n,width,depth},j)=>{
      const t=j/rows,a=angles[j];
      const spread=smooth(0,.077,t)*smooth(1,.962,t);
      const x=(.103+.417*spread)*width*Math.sin(a);
      const z=(.079+.35*spread)*depth*depthWave[j];
      const r=.311+.202*spread;
      return [...add(p,add(scale(w,x),scale(n,z))),r*width,r*depth];
    });
    const frames=loft(strand,axis,rows);
    const outward=frames.map(({p},j)=>unit(sub(p,core[j].p),core[j].n));
    const warm=dye(colour.base,colour.light,[.26,.04,.155][k]);
    shape.grid(20,rows,(u,_t,_i,j)=>{
      const f=frames[j],a=u*tau;
      const normal=add(scale(f.w,Math.sin(a)),scale(f.n,Math.cos(a)));
      const facing=dot(normal,outward[j]);
      const key=normal[1]-.28*normal[0]+.15*normal[2];
      const fibre=Math.cos(6*a+.74*Math.sin(angles[j]));
      const lit=dye(warm,colour.light,.61*smooth(-.32,.71,key)+.115*fibre);
      const under=smooth(.78,.063,facing);
      const shade=.95*under+.62*smooth(-.23,-.87,key);
      const edge=Math.max(.89*smooth(.31,-.061,facing),.41*smooth(-.32,-.89,key));
      const c=dye(dye(lit,colour.return,shade),colour.edge,edge);
      return {p:pointOn(f,a),c,art:[.22+.29*under,0,colour.gloss*(1-.74*under)]};
    },true);

    // Catch each exposed turn on its own face. The cuts and split glints
    // follow that strand under the next lock, including on the reverse.
    const glint=[0,.34,.62,1,.48,.75,.39,.18,0];
    for(let j=6;j<rows-6;j++){
      const a=angles[j],crest=Math.abs(depthWave[j]);
      if(crest<Math.abs(depthWave[j-1])||crest<=Math.abs(depthWave[j+1]))continue;
      const hand=Math.sign(Math.cos(a)),swing=Math.sin(j*2.47+k);
      const f=frames[j],side=Math.sign(depthWave[j]);
      const face=add(scale(core[j].n,side),scale(core[j].w,.44*Math.sin(a)));
      const center=Math.atan2(dot(face,f.w),dot(face,f.n));
      const mark=(start:number,length:number,offset:number,width:number,ink:Tint,profile?:number[])=>{
        shape.grid(1,length,(u,v,_i,q)=>{
          const row=frames[j+start+q],arc=Math.sin(Math.PI*v);
          const bend=offset+.34*(v-.5)+.107*arc*swing;
          const taper=profile?profile[swing>0?q:length-q]:arc;
          const angle=center+hand*bend+(2*u-1)*width*taper;
          const lift=add(scale(row.w,Math.sin(angle)),scale(row.n,Math.cos(angle)));
          return {p:add(pointOn(row,angle),scale(lift,.009)),n:lift,c:ink,art:[.81,0,.084]};
        });
      };
      mark(-5,11,.731+.112*swing,.063,recess);
      mark(-4,8,-.184+.143*swing,.124+.034*swing,dye(colour.light,colour.glint,.62+.27*swing),glint);
      if(swing>-.44)mark(-3,4,.047+.143*swing,.058,colour.glint);
      if(swing<.46)mark(-5,7,-.674+.11*swing,.039,colour.return);
    }
  }
}

// The fine cornrows keep a single transported frame and painted ridges.
export function weave(shape:Sculpt,path:Knot[],turns:number,axis:Point,colour:Hair,phase=0,fine=false){
  if(!fine)return plait(shape,path,turns,axis,colour,phase);
  const rows=Math.ceil(turns*22),frames=loft(path,axis,rows);
  const art:Point=[.27,0,colour.gloss];
  for(let k=0;k<3;k++){
    const warm=dye(colour.base,colour.light,[.439,.011,.237][k]);
    const dark=dye(colour.edge,colour.return,.423);
    shape.grid(10,rows,(u,t,_i,j)=>{
      const a=tau*u,f=frames[j],h=Math.sin(a),d=Math.cos(a);
      const bend=tau*(turns*t*(.841+.159*t)+k/3)+phase;
      const dx=.559*Math.sin(bend)+.524*h;
      const dz=.341*Math.sin(2*bend)+.714*d*(1-.104*h*h);
      const p=add(f.p,add(scale(f.w,f.width*dx),scale(f.n,f.depth*dz)));
      const ridge=Math.cos(a+.341*Math.sin(bend));
      const arch=.5+.5*Math.sin(2*bend)*d;
      const lit=dye(warm,colour.light,.078+.493*arch);
      const c=dye(dark,lit,smooth(.046,.678,Math.abs(ridge))*(.427+.596*arch));
      const stripe=Math.abs(Math.cos(a+.417+.198*Math.cos(bend)))**25;
      const shine=(.049+.826*smooth(.679,.967,arch))*stripe;
      const edge=smooth(.449,.04,Math.abs(d))*.484;
      const cut=.347*Math.abs(Math.cos(a-.739+.268*Math.sin(bend)))**47;
      return {p,c:dye(dye(c,colour.glint,shine),colour.edge,edge+cut),art};
    },true);
  }
}
