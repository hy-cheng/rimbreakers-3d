import { mix, tau, type Point } from '../../toon/heads/mesh';
import type { Form } from '../../toon/heads/portrait';
import { dye, line, section, skinTone, smooth, type Brush, type Sculpt, type Tint } from '../../toon/heads/sculpt';
import type { LocalFaceId } from './faces';

const bell=(x:number)=>Math.exp(-x*x);

// Draw the bowl and overturned rim on a swept ear. Keep the lobes in
// the shared earring seat while the upper helix breaks the silhouette.
function ear(head:Sculpt,skin:string,s:number,older:boolean){
  const bowl=(x:number,y:number)=>bell((x+.214)/.431)*bell((y+.079)/.398);
  const side=(x:number,y:number)=>bell((x+.56-.165*Math.cos(7*y))/.156)*bell((y+.193)/.35);
  const rim=(x:number,y:number)=>{
    const r=Math.hypot(x,y);
    return .291*Math.sqrt(Math.max(0,1-r*r))+.183*bell((r-.841)/.124)
      +.126*side(x,y)-.079*bowl(x,y)+.072*bell((y+.793)/.173);
  };
  function seat(x:number,y:number,d:number):Point{
    const pin=x*(1.039-.298*smooth(-.12,-.973,y))+.258*y;
    return [s*(4.393+.632*pin+.808*d),-2.866+y*(older?1.55:1.411),.22-1.106*pin+.643*d];
  }
  const dark=dye(skin,'#4A1620',older?.783:.579),deep=dye(skin,'#37141D',older?.951:.783);
  const light=dye(skin,'#FFECD2',.431);
  head.grid(48,34,(u,v)=>{
    const a=u*tau,h=(v-.5)*Math.PI,r=Math.cos(h);
    const x=Math.sin(a)*r,y=Math.cos(a)*r;
    const d=v>.5?-.429*Math.sin(h):rim(x,y);
    const shade=dye(skin,dark,(1-smooth(.624,.787,r))*(.236+.757*bowl(x,y)));
    const c=dye(shade,light,.471*bell((r-.866)/.089)*smooth(-.461,.647,y)+.463*side(x,y));
    return {p:seat(x,y,d),c,art:skinTone};
  },true,s<0);
  const draw=(path:Brush[],c:Tint)=>{
    head.stroke(path.map(([x,y,w])=>[x*s,y,w]),(x,y)=>seat(s*x,y,rim(s*x,y)+.055),c,line,5);
  };
  draw([[-.649,.081,.01],[-.583,.478,.054],[-.204,.709,.067],[.287,.677,.039],
    [.632,.463,.028],[.71,.19,.004]],deep);
  draw([[.72,.344,.002],[.714,-.134,.028],[.452,-.473,.003]],dark);
  draw([[-.575,.176,.002],[-.284,.259,.059],[.096,.102,.07],[.116,-.119,.038],
    [.035,-.258,.003]],deep);
  draw([[-.568,.547,.005],[-.168,.438,.033],[.053,.358,.004]],deep);
  draw([[.43,.417,.001],[.199,.371,.052],[.16,.208,.065],[.283,-.119,.009]],light);
  draw([[-.487,.026,.002],[-.371,-.077,.053],[-.35,-.174,.007]],light);
  draw([[.116,.858,.002],[.497,.735,.046],[.768,.479,.003]],'#FFEFDE');
}

export function cheekStrokes(head:Sculpt,form:Form,s:number,tone:Tint,size=1){
  const cheek=form.at(.046*size);
  for(let i=0;i<5;i++){
    const x=s*(2.151+i*.147);
    head.stroke([[x,-3.274,.002],[x+.065,-3.158,.025],[x+.124,-3.022,.003]],
      (x,y)=>cheek(x*size,y*size),tone);
  }
}

// Skin follows the same sections as the fitted orbital and mouth strokes.
// The cheek hollows, lower lid and chin are part of the rotating volume.
// No painted shadow is placed across the uncovered brow or hairline.
export function complexion(id:LocalFaceId,head:Sculpt,form:Form,skin:string) {
  const older=id.startsWith('unc-'),rugged=older||id==='landlord'||id==='kahuna';
  const deep=id==='unc-afro'||id==='landlord'||id==='kahuna';
  const blush=dye(skin,deep?'#6B2626':'#D75D4E',deep?.46:.581);
  const shadow=dye(skin,'#4D1825',.729),tip=dye(skin,'#FFEBD6',deep?.189:.394);
  const under=dye(skin,'#501522',.304);
  const top=form.cuts[form.cuts.length-1][0],floor=form.cuts[0][0];
  const latitude=Array.from({length:117},(_,j)=>{
    const y=j<=90?mix(floor,.469,j/90):mix(.469,top,(j-90)/26);
    return section(form.cuts,y);
  });
  head.grid(144,116,(u,_v,_i,j)=>{
    const [y,w,f,b]=latitude[j];
    const q=(u-.5)*tau,a=q-.547*Math.sin(q);
    const x=w*Math.sin(a),c=Math.cos(a),ax=Math.abs(x);
    const orbit=bell((y+2.09)/1.24)*smooth(.12,.44,c);
    const h=c<=0?c:c**(.646-.372*orbit);
    const z=(b+f)*.5+(f-b)*.5*h+form.planes(x,y)*smooth(.06,.4,c);
    const cheek=bell((ax-2.763)/1.213)*bell((y+3.286)/.753);
    const rest=dye(skin,under,.872*smooth(.48,-.381,c)*smooth(.37,-1.147,y));
    const warmth=dye(rest,blush,(rugged?.379:.776)*cheek);
    const hollow=bell((ax-2.934)/.847)*bell((y+4.567-.351*(ax-2.961))/.772);
    const lid=bell((ax-2.147)/1.531)*bell((y+1.692)/.759);
    const bottom=bell(ax/1.184)*bell((y+4.133)/.263);
    const shade=.359*lid+(rugged?.351:0)*hollow+.441*bottom;
    const light=(deep?.133:.353)*bell((y+3.161)/.322)*bell((ax-2.837)/.71)
      +.412*bell((y+6.417)/.39)*bell(ax/1.473);
    const tone=dye(dye(warmth,shadow,shade*smooth(.06,.579,c)),tip,light*smooth(.23,.74,c));
    const lower=smooth(-4.74,-6.89,y)*smooth(.06,.72,c);
    return {p:[x,y,z],c:tone,art:lower>0?[.19+.205*lower,1,0]:skinTone};
  },true);
  const nose=rugged?1.08:.691;
  const dark=dye(skin,'#461722',.771);
  head.stroke([[-.021,-2.593,.002],[-.152,-3.263,.053],[-.291,-3.699,.051],
    [-.123,-3.806,.003]],form.at(.046),tip,[.792,1,0]);
  head.stroke([[-.046,-3.117,.003],[.23*nose,-3.653,.077],[.381*nose,-3.89,.169],
    [.292*nose,-4.119,.006]],form.at(.051),under,[.68,1,0]);
  head.disc(-.084,-3.747,rugged?.196:.096,rugged?.079:.047,form.at(.057),tip);
  for(const s of [-1,1]) {
    ear(head,skin,s,older);
    if(!rugged){
      head.stroke([[s*.184,-4.098,.003],[s*.384,-4.017,.042],[s*.553,-4.076,.004]],
        form.at(.056),dark);
      cheekStrokes(head,form,s,blush);
    } else {
      const broad=id==='landlord'||id==='unc-brace';
      head.stroke([[s*.529,-3.307,.004],[s*.696,-3.702,.117],[s*.887,-3.908,.002]],
        form.at(.061),tip,[.51,1,0]);
      if(broad)head.stroke([[s*.568,-2.426,.004],[s*.694,-2.991,.049],[s*.886,-3.46,.01]],
        form.at(.062),under);
    }
  }
  if(id==='unc-brace'){
    for(const [x,y,r] of [[-2.673,2.726,.103],[-2.351,2.773,.064],[-2.539,2.474,.06],
      [3.586,1.764,.09],[3.802,1.494,.127],[3.147,-3.648,.101],[-3.282,-3.795,.086]]){
      head.disc(x,y,r,r*.821,form.at(.047),dye(skin,'#8A422C',.472));
    }
  }
}
