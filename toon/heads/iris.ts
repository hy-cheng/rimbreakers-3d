import { dye, smooth, type Tint } from './sculpt';

// Pigment is sampled on the clipped iris chords, not the sclera. The
// lower pool, broken arc and upper reflection all travel with the gaze.
export function cornea(side:number,paint:(u:number,v:number)=>Tint){
  return (u:number,v:number)=>{
    const x=-Math.cos(Math.PI*u)*side,y=(2*v-1)*Math.sin(Math.PI*u);
    const r=Math.hypot(x,y);
    const rim=smooth(.78,1,r);
    const base=dye(paint(u,v),'#241329',.64*rim+.13*smooth(.16,.47,y));
    const arc=smooth(.64,.8,r)*smooth(.97,.82,r)*smooth(-.16,-.52,y);
    const fleck=Math.cos(16*Math.atan2(y,x)+2.9*x);
    const sun=dye(base,'#FFF4CE',arc*(.36+.15*fleck));
    const sky=smooth(.18,.04,Math.abs(y-.43-.17*x))*smooth(.91,.51,r);
    return dye(sun,'#B5D2F7',sky*.19);
  };
}

export function pupil(u:number,v:number){
  const point=Math.sin(Math.PI*u);
  return dye('#190F20','#693749',.56*point*smooth(.41,0,v));
}

export function catchlight(u:number,v:number){
  return dye('#FFFEFF','#BAD6FF',.68*smooth(.54,.04,v)+.23*(2*u-1)**4);
}

// Pick out two short edges above the pupil without thinning the
// uninterrupted black line where the lashes meet the whites.
export function lashEdge(ink:Tint,along:number,top:number){
  const sweep=smooth(.42,.5,along)*smooth(.63,.56,along);
  const tip=smooth(.64,.676,along)*smooth(.736,.697,along);
  return dye(ink,'#96607D',top**2*(.42*sweep+.25*tip));
}
