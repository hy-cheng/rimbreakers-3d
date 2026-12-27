import { metal } from '../../heads/styles';
import { reflect } from '../../../toon/heads/mane';
import { type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, gold, line, smooth, type Sculpt } from '../../../toon/heads/sculpt';
import { eyepiece } from './optics';

const brass=dye(gold,'#5A2219',.849),gleam='#FFFBF0';
const fit={
  len:{cx:2.313,cy:-3.347,rx:1.811,ry:1.046,angle:-.011,z:6.243,bend:.911},
  chuck:{cx:2.423,cy:-2.107,rx:2.039,ry:1.464,angle:.033,z:6.113,bend:.767},
  vera:{cx:2.284,cy:-3.674,rx:1.867,ry:1.177,angle:.054,z:6.307,bend:1.01},
};

// Two metal bridges carry a pair of deep, rounded teardrops. The rim
// follows the local bow of the glass all the way to the hinged temples.
export function aviators(head:Sculpt,wearer:keyof typeof fit){
  const {cx,cy,rx,ry,angle,z,bend}=fit[wearer],high=wearer==='chuck';
  const tube=(path:Knot[],inset=.031)=>{
    head.tube(path,brass,metal,undefined,3,9);
    head.tube(path.map(([x,y,d,r])=>[x,y+inset,d+inset,r*.786]),gold,metal,undefined,3,9);
  };
  for(const s of [-1,1]){
    const lens=(u:number,v:number):Point=>{
      const x=cx+rx*u*(1+.104*v)-.12*v;
      const y=cy+ry*v+angle*u-.123*u*(1-v);
      return [s*x,y,z-.056*x*x-bend*(x/4.46)**5-(high?.126:.293)*v+.128*(1-u*u-v*v)];
    };
    const arc=eyepiece(head,s,{
      map:lens,gauge:high?.105:.097,rim:gold,polish:gleam,corner:wearer==='vera'?.846:.792,
      pane:(u,v)=>{
        const x=u*s,k=v-.077*x+.043*u*u;
        const bars=.069*Math.sin(18*x+.84*v)+.039*Math.sin(27*x-1.107*v);
        const sky=smooth(.094,.337,k+bars);
        const black=dye('#111423','#353B48',smooth(-.044,-.946,v));
        const bounce=dye(black,'#808D99',.267*smooth(.726,1,Math.abs(Math.cos(3.04*x+1.18*v))));
        const goldBand=dye(brass,gold,.313+.681*smooth(.216,.673,k));
        const mirror=dye(bounce,goldBand,sky);
        return dye(mirror,gleam,.574*smooth(.524,.931,v-.437*x));
      },
      glints:[[-.374*s,.563,.271,.103,-.666*s],[.006,.589,.076,.089,.066],
        [-.693*s,.291,.063,.063,.073]],
    });
    const pad=arc(-1.986),corner=arc(1.444);
    head.oval([pad[0],pad[1],pad[2]-.284],[.173,.272,.363],brass,metal,12,7);
    head.oval(corner,[.164,.159,.161],brass,metal,14,8);
    head.oval([corner[0]+s*.063,corner[1]+.024,corner[2]+.054],[.127,.129,.126],gold,metal,12,7);
    const arm:Knot[]=[[...corner,.137],...reflect([
      [high?4.684:4.431,cy+.297,4.331,.134],
      [high?4.963:4.74,high?-1.626:-2.933,3.36,.123],
      [high?5.027:4.843,high?-1.409:-2.206,1.986,.114],
      [wearer==='len'?5.248:4.996,high?-1.313:-1.406,.539,.111],
      [wearer==='len'?5.287:4.92,-1.572,-.297,.103],
      [4.673,-2.193,-.918,.076],
    ],s)];
    tube(arm);
    const gleamPath:Knot[]=arm.slice(0,4).map(([x,y,d],j)=>[x+s*.074,y+.098,d+.046,j===0||j===3?.006:.042]);
    head.tube(gleamPath,gleam,line,undefined,3,6);
  }
  const y=cy+ry-.147,frameZ=z-(high?.027:.197);
  tube([[-1.357,y-.063,frameZ-.147,.108],[-.843,y+.093,frameZ-.051,.097],
    [0,y+.146,frameZ+.063,.107],[.843,y+.093,frameZ-.051,.097],[1.357,y-.063,frameZ-.147,.108]]);
  tube([[-.578,cy+.309,z-.047,.112],[-.331,cy+.547,z+.068,.097],
    [0,cy+.601,z+.137,.092],[.331,cy+.547,z+.068,.097],[.578,cy+.309,z-.047,.112]]);
}
