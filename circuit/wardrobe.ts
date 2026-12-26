import {Color, type BufferGeometry} from 'three';
import fit from '../toon/cuts.json';
import {athleteKit} from '../toon/kit';
import {assembleModel, type Paint} from '../toon/rig';
import {bell, clamp, mix, smooth} from '../toon/mesh';
import {tint, type Body} from '../toon/roster';
import {patterns} from './fitting';
import {outfit} from './outfits';
import {maps, prints, type Panel} from './prints';
import {createCircuitHead} from './heads';
import {accessories} from './accessories';
import type {OpponentId} from './lineup';

type Kit=ReturnType<typeof athleteKit>;
const twin=(id:OpponentId)=>id==='ren'||id==='rin';

function decal(g:BufferGeometry,panel:Panel,b:Body) {
  const {position:p,uv}=g.attributes,[hw,bottom,top]=maps[panel];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),s=x<0?-1:1;
    let u=x;
    switch(panel){
      case 'belt':case 'vest':u=x*10/(b.shoulder*(b.mens?.9:.99));break;
      case 'shorts':case 'tights':u=x*5/b.hip;break;
      case 'shoe':u=z;break;
      case 'arm':case 'cuff':u=x-s*b.shoulder;break;
      case 'sock':u=x-s*b.hip;break;
      case 'calf':
        // The arm and leg atlas is only inked on three limbs.
        u=x-s*(y<40?b.hip:b.shoulder);
        // Never interpolate across a different tattoo when the arm bends.
        uv.setXY(i,.5+u/(2*hw),((s<0?Math.max(63,y):Math.min(62,y))-bottom)/(top-bottom));
        continue;
    }
    uv.setXY(i,.5+u/(2*hw),(y-bottom)/(top-bottom));
  }
}

// Keep the animated seams, hem weights and split collar of the stock rig.
// Ease and resurface the actual cloth in its rest space, including the
// returns on the inside of each leg. No overlays on the court framebuffer.
function tailor(id:OpponentId,b:Body,k:Kit){
  const f=patterns[id],slim=twin(id),retro=id.startsWith('unc-');
  const skin=new Color(b.skin),shirt=new Color(f.shirt),edge=new Color(f.edge);
  const pants=new Color(f.shorts),flash=new Color(f.accent),linen=new Color('#FFF1D6');
  const belt=new Color(tint(f.shorts,'#0E1628',.24));
  const cuff=id==='unc-towel'?flash:id==='specs'?linen:id==='streamer'?flash:slim?shirt:edge;
  if(k.textures.has('calf'))decal(k.skin.geometry,'calf',b);
  for(const [name,m] of k.garments){
    const panel=name.split(' / ')[1] as Panel|'inset'|'lining'|'torso'|undefined;
    const g=m.geometry,{position:p,color,tailoring:finish}=g.attributes;
    const right=name.startsWith('Right');
    const plate=(key:Panel)=>{if(k.textures.has(key))decal(g,key,b);};
    if(id==='kahuna'&&name.endsWith('shoulder join'))plate('calf');
    if(panel==='cuff'||panel==='sock'||panel==='tights'||panel==='shoe'){plate(panel);continue;}
    if(panel==='arm'&&id==='kahuna'&&right)plate('arm');
    let reshape=false;
    const current=new Color();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      let dye:Color|undefined;
      let sx=1,sz=1,dy=0,dz=0;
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
            const drape=1-smooth((y-62.74)/6.6);
            sx+=.14*drape;sz+=.16*drape;dy-=3.72*drape;
          }
        }
        if(id==='streamer'&&panel==='vest'&&y<69.75){
          dye=y>68.65?shirt:skin;
          if(dye===skin)finish.setXYZW(i,1,.055*bell(y-68.5,.78),.047,.61);
        }
        if(panel==='belt'){
          dye=slim?shirt:id==='streamer'?edge:id==='landlord'?pants:retro?pants:belt;
          if(id==='specs'&&y<60.74)dye=edge;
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
        if(panel==='inset')dye=belt;
        if(slim){
          const snap=smooth((57.5-y)/8)*smooth((y-47.58)/1.02);
          sx-=.035*snap;sz-=.108*snap;
        } else if(id==='kahuna'||id==='unc-brace'){
          const extend=smooth((y-51)/9)*(id==='unc-brace'?1:.57);
          sx+=.34*extend;sz+=.26*extend;dz+=2.86*extend*smooth((z+2)/7);
        }
      } else if(panel==='arm'&&id==='specs'){
        dye=y<67.4||y>76.41?shirt:edge;
        const ease=.245*smooth((76.1-y)/6.3);
        const axis=Math.sign(x)*b.shoulder;
        p.setXYZ(i,x+(x-axis)*ease,y,z*(1+ease));
        reshape=true;
      }
      if((slim||id==='streamer')&&(panel==='vest'||panel==='belt'||panel==='shorts'||panel==='inset')){
        // A close fit has no loose folds below the ribs. Give the bottom
        // of the shirt, waist facing and trunks a common cross section.
        const t=smooth((y-57.12)/2.62)*(1-smooth((y-67.51)/2.82));
        const curve=bell(y-65,4.65);
        const w=7.92-1.73*curve,h=5.53-1.04*curve,c=mix(-.32,.44,smooth((y-60)/10));
        const ratio=clamp(1/Math.hypot(x/w,(z-c)/h),.62,1.36);
        if(t>0){
          sx=sz=mix(1,ratio,t);
          dz=c*(1-sz);
          finish.setY(i,.027);finish.setW(i,.17);
        }
      }
      if(sx!==1||sz!==1||dy||dz){
        p.setXYZ(i,x*sx,y+dy,z*sz+dz);reshape=true;
      }
      if(dye)color.setXYZ(i,dye.r,dye.g,dye.b);
    }
    if(reshape)g.computeVertexNormals();
    if(panel==='vest'||panel==='shorts'||panel==='belt')plate(panel);
  }
}

export function dress(id:OpponentId,b:Body,paint:Paint) {
  const f=patterns[id],cut={...b,...outfit(id)};
  const k=athleteKit(cut,paint,{primary:f.shirt,secondary:f.edge},fit.dani,()=>prints(id));
  k.root.name=id+' • #'+b.number;
  tailor(id,b,k);
  accessories(k,id,b,paint);
  const headPaint=paint.portrait(id);
  return assembleModel(k,createCircuitHead(id,b.skin,headPaint),headPaint,paint);
}
