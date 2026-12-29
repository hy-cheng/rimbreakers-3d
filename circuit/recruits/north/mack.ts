import type {Style} from '../style';
import { mix, tau, type Point } from '../../../toon/heads/mesh';
import { dye, smooth } from '../../../toon/heads/sculpt';

const wool:Point=[.27,0,.038];
const seam='#571123',crease='#84172A';

// Mack's watch cap sits above the brows but cups the back of the skull.
// The rolled cuff has its own inner return and knitted vertical ribs.
export const mack:Style=({head,form,loose})=>{
  const height=form.cuts[form.cuts.length-1][0]+.303;
  const rim=(a:number)=>{
    const c=Math.cos(a);
    return -1.17+(c>0?2.79:1.86)*c-.145*Math.sin(a+.53);
  };
  const cap=(a:number,y:number,d:number):Point=>{
    const s=Math.sin(a),c=Math.cos(a),t=y/height;
    const r=Math.max(.00001,1-t*t)**.45;
    return [(5.37*r+d)*s-.12*t*t,y,-.5+(6.48*r+d)*c-.184*t*t];
  };
  // The knit stretches at the crown. The doubled brim stays on the brow.
  loose('crop').grid(144,31,(u,v)=>{
    const a=u*tau,y=height*Math.sin(mix(Math.asin(rim(a)/height),1.5705,v));
    const gather=smooth(.29,.85,v),dart=6*a+.91*v-.41;
    const creaseWidth=Math.pow(.5+.5*Math.cos(dart),15);
    const pleat=Math.sin(dart*2-.68)*.114-.262*creaseWidth;
    const grain=Math.sin(28*a+1.1*v+.33*Math.cos(6*a));
    const d=Math.sin(v*Math.PI)*(.16+.021*grain+pleat*gather);
    const red=dye('#AD1F2C','#EC4239',.44+.16*grain+.22*Math.sin(a*3+.56));
    const shade=dye(red,crease,.83*creaseWidth*gather+.45*smooth(.13,0,v));
    return {p:cap(a,y,d),c:shade,art:wool};
  },true);

  // Each row rolls farther out until the doubled fabric turns back in.
  const roll=[
    [.12,-1.41,seam],[-.075,-.17,seam],[-.041,.31,crease],[.056,.447,'#BB2130'],
    [.14,.53,'#CE2D32'],[.53,.602,'#C32A32'],[1.37,.617,'#C52A31'],
    [1.618,.571,'#CC2631'],[1.695,.546,'#EF443C'],[1.728,.53,'#7C1127'],
    [1.79,.507,'#490D21'],[1.861,.416,'#4C0F22'],[1.9,.311,seam],
    [1.937,.03,seam],[1.76,-.33,seam],
  ] as const;
  head.grid(224,roll.length-1,(u,v,_i,j)=>{
    const a=tau*u,[h,r,c]=roll[j],rib=28*a+.66*v+.12*Math.sin(4*a+v);
    const groove=Math.pow(.5+.5*Math.cos(rib),6);
    const turn=Math.sin(Math.PI*v);
    const d=r+turn*(.027*Math.sin(rib)-.137*groove);
    const dy=h*(.962+.051*Math.sin(a*2+.6))+.013*turn*Math.sin(9*a);
    const warm=dye(c,'#FF6751',.14*turn*smooth(1.787,1.671,h)*(.56+.44*Math.sin(rib))*(1-Math.sin(a)));
    return {p:cap(a,rim(a)+dy,d),c:dye(warm,seam,.691*turn*groove),art:wool};
  },true);
  // Broken fibres catch the light along a single stretched row.
  for(const i of [-6,-5,-4,-3,-1,2,3,4,8,10,13,14,19]){
    head.grid(11,2,(u,v)=>{
      const a=(i+.092+.579*u)*tau/28,y=rim(a)+1.59+.105*Math.sin(a*2+.6);
      const h=(v-.5)*Math.sin(Math.PI*u)*.096;
      return {p:cap(a,y+h,.629+.023*Math.sin(a*28)),c:'#F57463',art:wool};
    });
  }
};
