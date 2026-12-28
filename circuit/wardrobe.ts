import {Color, type BufferGeometry} from 'three';
import fit from '../toon/cuts.json';
import {athleteKit} from '../toon/kit';
import {assembleModel, type Paint} from '../toon/rig';
import {bell, clamp, Joint, mix, smooth} from '../toon/mesh';
import {tint, type Body} from '../toon/roster';
import type {Uniform} from '../2d/teamUniform';
import {circuitPattern,type Pattern} from './fitting';
import {outfit} from './outfits';
import {boundHem, maps, prints, type Panel} from './prints';
import {createCircuitHead} from './heads';
import {pressTrousers,shapeSleeve} from './suit';
import {limbs} from './limbs';
import {alignHem,twoSides,waistAt} from './panels';
import {trainers} from './trainers';
import {accessories} from './accessories';
import type {OpponentId} from './lineup';

type Kit=ReturnType<typeof athleteKit>;
const twin=(id:OpponentId)=>id==='ren'||id==='rin';

function decal(g:BufferGeometry,panel:Panel,b:Body,id:OpponentId) {
  const {position:p,uv}=g.attributes,[hw,bottom,top]=maps[panel];
  const y0=panel==='shorts'?boundHem(id):undefined,hem=y0===undefined?undefined:alignHem(g,y0);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=hem?hem(i):p.getY(i),z=p.getZ(i),s=x<0?-1:1;
    let u=x;
    switch(panel){
      case 'belt':case 'vest':u=x*10/(b.shoulder*(b.mens?.9:.99));break;
      case 'shorts':case 'tights':u=x*5/b.hip;break;
      case 'shoe':u=z;break;
      case 'arm':case 'cuff':u=s*x-b.shoulder;break;
      case 'sock':u=x-s*b.hip;break;
    }
    // The racing inset crosses the waist as one cut.
    if(twin(id)&&(panel==='vest'||panel==='belt'||panel==='shorts'))u=x;
    uv.setXY(i,.5+u/(2*hw),(y-bottom)/(top-bottom));
  }
}

// Keep the animated seams, hem weights and split collar of the stock rig.
// Ease and resurface the actual cloth in its rest space, including the
// returns on the inside of each leg. No overlays on the court framebuffer.
function tailor(id:OpponentId,b:Body,k:Kit,f:Pattern){
  const slim=twin(id),retro=id.startsWith('unc-');
  const knit=id==='kahuna'||retro;
  const skin=new Color(b.skin),shirt=new Color(f.shirt),edge=new Color(f.edge);
  const pants=new Color(f.shorts),flash=new Color(f.accent),linen=new Color('#FFF1D6');
  const belt=new Color(tint(f.shorts,'#0E1628',.24));
  const cuff=id==='unc-towel'?flash:id==='specs'?linen:id==='streamer'?flash:slim?shirt:edge;
  limbs(k,b,id);
  for(const [name,m] of k.garments){
    const panel=name.split(' / ')[1] as Panel|'inset'|'lining'|'torso'|undefined;
    const g=m.geometry,{position:p,color,tailoring:finish}=g.attributes;
    const plate=(key:Panel)=>{if(k.textures.has(key))decal(g,key,b,id);};
    if(id==='landlord'){
      if(panel==='arm'){shapeSleeve(g,b);plate(panel);continue;}
      if(panel==='tights')pressTrousers(g,b);
    }
    if(panel==='cuff'||panel==='sock'||panel==='tights'||panel==='shoe'){
      plate(panel);
      if(id==='landlord'&&panel==='tights')twoSides(g);
      continue;
    }
    let reshape=false;
    const current=new Color();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      let dye:Color|undefined;
      let sx=1,sz=1,dy=0,dz=0,dx=0;
      const side=Math.sign(x),ax=Math.abs(x);
      if(panel==='vest'&&(knit||id==='specs')&&y>69){
        // Ease the V into a scoop between the sternum and the shoulder strap.
        const t=clamp(ax/(.26*b.shoulder));
        const lower=76.52+2.78*t;
        if(z>1)dy-=(knit?.98+2.78*t:1.92)*(1-t)*bell(y-lower,3.62);
        if(finish.getW(i)<.6)dye=edge;
      }
      if(panel==='torso'&&id==='specs'){
        if(z>1&&y>71.5&&ax<.43*b.shoulder){dye=skin;finish.setX(i,1);}
        else if(y<82.25&&(!finish.getX(i)||ax>.43*b.shoulder)){dye=shirt;finish.setX(i,0);}
      }
      if(panel==='vest'&&id==='landlord'){
        // Leave the shirt under the lapels, even when the chest turns.
        const lining=1-.143*smooth((81-y)/5.3);
        sx*=lining;sz*=lining;
      }
      if(panel==='vest'||panel==='belt'){
        const shape=bell(y-64.2,7.88)*(1-smooth((y-67)/7));
        if(id==='unc-brace'||id==='landlord'||id==='unc-towel'||id==='kahuna'){
          const ease=id==='unc-brace'?1.31:id==='landlord'?.42:id==='kahuna'?.67:.32;
          sx+=.347*ease*shape;sz+=.28*ease*shape;
          dz+=3.09*ease*shape*smooth((z+2)/7);
        }
        if(id==='specs'||id==='mimic'){
          sx+=.155*shape;sz+=.105*shape;
          if(id==='specs'){
            const drape=1-smooth((y-62.14)/11.6);
            sx+=.43*drape;sz+=.43*drape;
            dy-=(10.42-.54*Math.cos(x*.37)+.43*Math.sin(x*.46))*drape;
            dx+=.67*drape;
            dz+=drape*.42*Math.sin(x*1.52+.35*y)*smooth(Math.abs(z)/4);
            // The tee hangs below the hips. Weight its front edge into
            // the lifting legs and let the rear of the shirt hang loose.
            const h=y+dy,flex=smooth((60.7-h)/10.5)*(.22+.75*smooth((z+4)/8));
            if(flex>0){
              const {skinIndex:index,skinWeight:weight}=g.attributes;
              const left=smooth((x+3.02)/6.04);
              // Retain the shirt's original torso weights on the upper
              // seam. The hanging edge can now fold over either thigh.
              const base=weight.getX(i)+weight.getZ(i);
              index.setZ(i,k.slots[Joint.LThigh]);index.setW(i,k.slots[Joint.RThigh]);
              weight.setXYZW(i,(1-flex)*base,(1-flex)*(1-base),flex*left,flex*(1-left));
            }
            if(y<63.75)dye=shirt;
          }
        }
        if(id==='streamer'&&panel==='vest'&&y<69.75){
          // Hide the interpolated skin/cloth join under the printed binding.
          dye=y>69.03?shirt:skin;
          if(dye===skin)finish.setXYZW(i,1,.055*bell(y-68.5,.78),.047,.61);
        }
        if(panel==='belt'){
          dye=slim?shirt:id==='streamer'?edge:id==='landlord'?pants:retro?pants:belt;
          if(id==='specs'){dye=y<60.78?edge:shirt;sx+=.042;sz+=.087;}
          if(retro){
            const v=.013*Math.cos(3.8*x+3.87*z);
            sx+=v;sz+=v;
            dy-=.33*Math.cos(x*.36)+.17*Math.sin(z*.95);
          }
        } else if(slim){
          dye=shirt;
        }
      } else if(panel==='shorts'||panel==='inset'||panel==='lining'){
        if(panel==='shorts'){
          current.fromBufferAttribute(color,i);
          // The two rows of folded binding have their own return colour.
          const isTrim=current.r>.99&&current.g>.91&&current.b>.79;
          dye=isTrim?cuff:pants;
        }
        if(panel==='inset')dye=slim?shirt:belt;
        const down=smooth((55.5-y)/9);
        const out=clamp((ax-b.hip)/b.hip,-1,1);
        const exterior=panel==='shorts'&&Math.abs(y-48.17)>.002;
        if(exterior&&(retro||id==='blackout'||id==='streamer'||id==='mimic'||id==='specs')){
          const expand=id==='blackout'?.185:id==='streamer'?.12:id==='mimic'?.15:id==='specs'?.165:.078;
          dx+=side*ax*down*expand*smooth((out+.78)/1.65);
          sz+=down*expand*.69;
          const vent=bell(z-.22,.88)*smooth((out-.5)/.36);
          dy+=down*vent*(retro?1.48:.96);
          dy+=down*(.45*Math.sin(z*.76+.14*x)+.21*Math.cos(x*1.11));
          dz+=.24*Math.sin(x*1.44+.43*y)*smooth(Math.abs(z)/5.21)*down;
        }
        if(slim){
          if(exterior){
            // A straight, blind-stitched hem on the fitted leg.
            const t=1-smooth((y-45.8)/6.33);
            dx-=side*(ax-b.hip)*.049*t*smooth(ax/2.8);
            sz-=.031*t;
            dy-=t*(.42*out+.78*bell(out-1,.084));
            if(y<44.7)dye=shirt;
          }
          sz-=.016*smooth((57.5-y)/8);
        } else if(id==='kahuna'||id==='unc-brace'){
          const extend=smooth((y-51)/9)*(id==='unc-brace'?1:.57);
          sx+=.34*extend;sz+=.26*extend;dz+=2.86*extend*smooth((z+2)/7);
        }
      } else if(panel==='arm'&&id==='specs'){
        const out=ax-b.shoulder;
        const drape=smooth((78-y)/12);
        const turn=.16*Math.sin(out*1.45-.117*y);
        const fold=.134*bell(y-67.82-.85*out,.62);
        const ease=.53*drape+.27*smooth((66.5-y)/3.8)+turn*drape+fold;
        dx+=(out*ease+.59*drape)*side;
        sz+=ease*.84;dy-=(.88-.28*out)*drape;
        dye=edge;
        finish.setY(i,.27*bell(y-67.08-.85*out,.52));
      }
      if((slim||id==='streamer')&&(panel==='vest'||panel==='belt'||panel==='shorts'||panel==='inset')){
        // A close fit has no loose folds below the ribs. Give the bottom
        // of the shirt, waist facing and trunks a common cross section.
        const t=smooth((y-56.16)/2.93)*(1-smooth((y-67.51)/2.82));
        const {w,h,c}=waistAt(y);
        const ratio=clamp(1/Math.hypot(x/w,(z-c)/h),.62,1.36);
        if(t>0){
          sx=sz=mix(1,ratio,t);
          dz=c*(1-sz);
          if(slim){
            // Let both cut edges overlap within the same tapered waist.
            // Recess the rolled waistband inherited from the two-piece.
            if(panel==='belt'){
              const layer=g.attributes.uv.getX(i)===0?.974:1.003;
              sx*=layer;sz*=layer;
              dy+=.58*clamp(y-61)-.39*clamp(61-y);
            }else if(panel==='shorts'||panel==='inset'){
              dy+=.68*smooth((y-56.57)/3.35);
            }
          }
          finish.setY(i,.027);finish.setW(i,.17);
        }
      }
      if(sx!==1||sz!==1||dx||dy||dz){
        p.setXYZ(i,x*sx+dx,y+dy,z*sz+dz);reshape=true;
      }
      if(dye)color.setXYZ(i,dye.r,dye.g,dye.b);
    }
    if(reshape)g.computeVertexNormals();
    if(panel==='arm'&&id==='specs')plate(panel);
    if((panel==='vest'||panel==='shorts'||panel==='belt')&&k.textures.has(panel)){
      plate(panel);twoSides(g);
    }
  }
}

export function dress(id:OpponentId,b:Body,paint:Paint,club?:Uniform) {
  const f=circuitPattern(id,club),cut={...b,...outfit(id)};
  const k=athleteKit(cut,paint,{primary:f.shirt,secondary:f.edge},fit.dani,()=>prints(id,f));
  k.root.name=id+' • #'+b.number;
  tailor(id,b,k,f);
  accessories(k,id,b,paint);
  trainers(k,id,b,paint);
  const headPaint=paint.portrait();
  return assembleModel(k,createCircuitHead(id,b.skin,headPaint),headPaint,paint);
}
