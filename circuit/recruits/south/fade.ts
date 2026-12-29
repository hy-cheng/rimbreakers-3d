import { mix } from '../../../toon/heads/mesh';
import type { Form } from '../../../toon/heads/portrait';
import { dye, smooth, type Sculpt } from '../../../toon/heads/sculpt';
import { scalp } from './scalp';

// The two razor lines actually uncover the right temple. Their intervals
// taper to zero before the back of the head, preserving the opposite fade.
export function fade(head:Sculpt,form:Form,flared:boolean) {
  const depth=flared?'#251B1D':'#170F14',shadow=flared?'#654037':'#543327';
  for(const s of [-1,1]){
    for(let row=0;row<3;row++){
      head.grid(60,row===0?14:8,(u,v)=>{
        const a=mix(flared?1.009:1.039,Math.PI,u),c=Math.cos(a);
        const floor=-1.217-.877*smooth(.127,.48,c)-3.069*smooth(-.126,-.911,c);
        const top=2.819+1.306*c+(flared?.412:0);
        const bend=smooth(0,.527,u);
        const edge=top-(flared?.794:1.007)-.984*bend;
        const gap=s===-1?(flared?.174:.129)*smooth(.482,.218,u):0;
        const bottom=edge-(flared?1.097:.852)-.187*Math.sin(bend*Math.PI);
        const y=mix([floor,bottom+gap,edge+gap][row],[bottom-gap,edge-gap,top][row],v);
        const t=(y-floor)/(top-floor);
        const taper=(.142*smooth(.417,.024,t)-.046*smooth(.51,.73,t))*(1-u);
        const grain=.526+.193*Math.sin(418*a+29*y)+.217*Math.sin(232*a+13*y);
        const c0=dye(shadow,depth,.116+.921*smooth(-.039,.827,t)+.182*(grain-.5));
        // Zola's lower fade crosses the turn from the eye socket to the
        // temple. Clear the cheekbone below the two cut lines.
        const temple=flared?smooth(.26,.031,u)*smooth(.65,-.55,y):0;
        const d=.053+.112*t+.016*grain+.23*temple;
        return {p:scalp(form,s*(a+taper),y,d),c:c0,art:[.342,0,.053]};
      },false,s<0);
    }
  }
}
