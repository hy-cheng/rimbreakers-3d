import { bell, mix, smooth, tau } from '../../../toon/mesh';
import { sides } from '../../../toon/roster';
import { across, Detail, fabric, round, steps } from './detail';

export type Cut=[y:number,x0:number,x1:number,lift?:number];

// Turn both edges back into the underlying panel. The width stations are
// separate from the height cuts so a sharp notch keeps a clean silhouette.
export function facing(g:Detail,cuts:Cut[],colors:string[],raise=.18,crown=.1,finish=fabric){
  const grid=cuts.slice(1).flatMap(([y,l,r,z=raise],i)=>{
    const [y0,l0,r0,z0=raise]=cuts[i];
    const n=Math.ceil(Math.max(Math.abs(y-y0),Math.abs(l-l0),Math.abs(r-r0))/.48);
    return steps(n,t=>steps(colors.length,u=>{
      const x=mix(mix(l0,l,t),mix(r0,r,t),u);
      const h=mix(y0,y,t),roll=Math.sin(Math.PI*u);
      return g.cloth.front(x,h,mix(z0,z,t)+crown*roll);
    })).slice(i?1:0);
  });
  g.grid(grid,across(colors),finish);
  return grid;
}

export function band(g:Detail,y:number,height:number,colors:string[],lift=.27,
  dip:(angle:number,t:number)=>number=()=>0,finish=fabric){
  const rows=steps(colors.length,t=>round(60,a=>{
    const raise=lift*(t===0||t===1?.29:1)+.052*Math.sin(Math.PI*t);
    return g.cloth.wrap(a,y+(t-.5)*height+dip(a,t),raise);
  }));
  g.grid(rows,(_,j)=>colors[j],finish,true);
}

// A turned stand behind the throat. Its lower ring seats on the curved
// shoulder, and the upper fold follows the neck through a head turn.
export function stand(g:Detail,base:number,top:number,colors:string[],opening=0,flare=0,dip=.52,rollBack=0){
  const rings=steps(colors.length,t=>steps(44,u=>{
    const a=mix(opening,tau-opening,u),f=Math.max(0,Math.cos(a)),back=Math.max(0,-Math.cos(a));
    // Return into the low centre of the back neckline. At the outer
    // shoulder the seam must climb to the neck before it turns again.
    const foot=81.94+(base-81.94)*f*f-3.76*back**2.49;
    const y=mix(foot,top-dip*f,t);
    const lift=.22+.14*Math.sin(Math.PI*t)+flare*t*t+.33*back*(1-t)**2;
    const p=g.cloth.wrap(a,y,lift);
    // A folded flannel collar has to pass over the thick tank binding.
    p.z-=rollBack*smooth(back*1.58)*bell(y-80.49,1.48);
    return p;
  }));
  g.grid(rings,(_,j)=>colors[j]);
  return rings;
}

export function shirtCollar(g:Detail,dark:string,dye:string,light:string,scale=1,lower=0){
  stand(g,79.45-lower,83.41-lower,[dark,dye,dye,dye,dye,dye,light],.38,.21);
  for(const s of sides){
    const width=scale*(g.b.mens?1.04:.91);
    const edge:Cut[]=[
      [77.32,3.87,3.94,.52],[79.68,1.37,4.94,.63],
      [81.17,1.09,4.26,.61],[82.73,1.63,2.67,.5],
    ];
    const cuts=edge.map(([y,l,r,d])=>[y-lower,(s>0?l:-r)*width,(s>0?r:-l)*width,d] as Cut);
    const colors=[dark,light,dye,dye,dye,dye,dye,dye,dye,dark];
    const rows=facing(g,cuts,s>0?colors:colors.reverse(),.39,.28);
    g.line(rows.map(row=>row[s>0?0:row.length-1]),.071,dark);
  }
}
