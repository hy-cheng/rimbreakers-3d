import {CanvasTexture,Color,SRGBColorSpace,type BufferGeometry} from 'three';
import {mobileBudget} from '../../../mobileBudget';
import type {athleteKit} from '../../../toon/kit';
import {clamp,smooth} from '../../../toon/mesh';
import type {Paint} from '../../../toon/rig';
import type {Body} from '../../../toon/roster';
import {linen} from '../../../toon/trim';
import {chart,front,polished} from './leather';
import {oxfordSole} from './oxford';
import {design,type Pair} from './pairs';
import {knit} from './socks';
import {sidewall} from './soles';
import {additionalLook} from '../profiles';
import {lasts,signature} from './signature';
import {upper} from './uppers';

export {footwear} from './pairs';

function print(d:Pair,id:string){
  const {width,height,left,top}=chart;
  const unit=mobileBudget()?8:16;
  const canvas=document.createElement('canvas');
  canvas.width=width*unit;canvas.height=height*unit;
  const c=canvas.getContext('2d');
  if(!c)return;
  c.setTransform(unit,0,0,-unit,left*unit,top*unit);
  c.lineCap='round';c.lineJoin='round';
  if(additionalLook(id))signature(c,d,id);
  else upper(c,d,id);
  front(c,d,id);
  if(d.cut!=='oxford')sidewall(c,d,id);
  if(d.cut==='rescue'||d.cut==='oxford')polished(c,d,id);
  const texture=new CanvasTexture(canvas);
  texture.name=id+' / trainers';
  texture.colorSpace=SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

function last(d:Pair,id:string){
  // Collar rise and padding, above the fixed metatarsal and heel.
  switch(d.cut){
    case 'work':return [id==='mack'?.4:.61,.055];
    case 'rescue':return [id==='chief'?.84:.66,.061];
    case 'oxford':return [-1.76,id==='slim'?-.081:-.047];
    case 'office':return [-1.14,-.031];
    case 'pit':return [id==='zola'?.4:.67,.034];
    case 'track':case 'idris':case 'rhea':return [-.68,-.048];
    case 'gi':return [.22,.029];
    case 'paloma':case 'reina':case 'kat':return [.54,.03];
    case 'splash':case 'ninja':return [-.19,-.021];
    case 'vivi':case 'lux':case 'paz':return [-.41,-.023];
    default:return [.08,0];
  }
}

function bow(d:Pair,id:string){
  switch(d.cut){
    case 'splash':case 'gi':case 'ninja':case 'sol':case 'cheer':
    case 'track':case 'rhea':case 'kat':return .32;
    case 'rescue':case 'paloma':return -.41;
    case 'work':return id==='bram'?-.07:-.23;
    case 'witch':case 'reina':case 'office':case 'highLow':return -.22;
    default:return .08;
  }
}

// Each eyestay has five separate pressed rings. Measure their actual
// centers so the flare around each lace hole follows the curved vamp.
function eyelet(a:number,y:number){
  return (a<0?0:5)+(y<4.86?0:y<5.51?1:y<6.39?2:y<7.41?3:4);
}

// toon/shoes carries a different finish mask on each overlapping panel.
// It is stable across bind slots and both feet. Keep the existing topology,
// normals along the cut edges, traction islands and all four skin weights.
function fit(g:BufferGeometry,b:Body,d:Pair,id:string){
  const {position:p,normal:n,tailoring:t,uv,color,skinWeight:weight}=g.attributes;
  const mask=(i:number)=>Math.round(t.getY(i)*1000);
  const stations=new Map<number,{floor:number;rim:number}>();
  const rescue=d.cut==='rescue',oxford=d.cut==='oxford';
  const rings=rescue||d.cut==='work'?Array.from({length:10},()=>({x:0,y:0,z:0,count:0})):undefined;
  for(let i=0;i<p.count;i++){
    const kind=mask(i);
    if(rings&&kind===60){
      const x=p.getX(i),y=p.getY(i),r=rings[eyelet(x-Math.sign(x)*b.hip,y)];
      r.x+=x;r.y+=y;r.z+=p.getZ(i);r.count++;
    }
    if(kind!==58)continue;
    const z=p.getZ(i),y=p.getY(i),s=stations.get(z);
    if(!s)stations.set(z,{floor:y,rim:y});
    else{ s.floor=Math.min(s.floor,y);s.rim=Math.max(s.rim,y); }
  }
  if(rings)for(const r of rings){
    if(!r.count)continue;
    r.x/=r.count;r.y/=r.count;r.z/=r.count;
  }
  const [rise,bulk,tie,foamLift]=additionalLook(id)?lasts[id]:[...last(d,id),bow(d,id),0];
  const office=d.cut==='office';
  const [dark,base,trim,lace]=d.shoe.map(hex=>new Color(hex));
  const crest=new Color(b.outfit?.crest??linen);
  const foam=new Color(d.midsole),rubber=new Color(d.outsole);
  const highlight=lace.clone().lerp(new Color('#FFF8E4'),oxford?.061:rescue?.65:.23);
  const shade=lace.clone().multiplyScalar(rescue?.113:.33).lerp(dark,.22);
  const tread=rubber.clone().lerp(trim,d.cut==='work'||d.cut==='rescue'||d.cut==='oxford'?.055:.32);
  const edge=d.cut==='work'||d.cut==='reina'||d.cut==='splash'?base:dark;
  const brass=new Color(d.hardware),nickel=new Color('#8C8188'),shine=new Color('#E2DAD7');
  const eye=oxford?dark:base;
  const matches=(i:number,c:Color)=>Math.abs(color.getX(i)-c.r)+Math.abs(color.getY(i)-c.g)+Math.abs(color.getZ(i)-c.b)<.00001;
  const dye=(i:number,c:Color)=>color.setXYZ(i,c.r,c.g,c.b);
  for(let i=0;i<p.count;i++){
    const kind=mask(i),x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const a=x-Math.sign(x)*b.hip;
    // Project in the original last before reshaping. Turn around the
    // counter to allow a stitched rear tab on the curved heel.
    let u=z-2.18*smooth((-z-1.11)/2.28)*(1-clamp(Math.abs(a)/2.43)),v=y;
    // Roll the foam up into the toe without moving the contact patch.
    if(foamLift&&y>.36&&y<4.45){
      const roll=smooth((y-.36)/1.42)*smooth((4.45-y)/2.37);
      p.setXYZ(i,x+a*foamLift*.042*roll,y+foamLift*roll,z);
    }
    if(kind!==58&&kind!==31&&y>4.45){
      const h=clamp((y-4.45)/4.11),k=smooth(h),slope=6*h*(1-h)/4.11;
      const wide=1+bulk*k;
      p.setXYZ(i,x+a*(wide-1),y+rise*k,z);
      // Inverse transpose of the padding taper. Recomputing normals
      // would introduce a hard ridge along every painted color boundary.
      const nx=n.getX(i)/wide,ny=(n.getY(i)-a*bulk*slope*nx)/(1+rise*slope),nz=n.getZ(i);
      const len=Math.hypot(nx,ny,nz)||1;
      n.setXYZ(i,nx/len,ny/len,nz/len);
    }
    switch(kind){
      case 58:{
        const s=stations.get(z)!;
        u=z;
        if(s.rim-s.floor<.5||y-s.floor<.067){
          // Keep unprinted tread and the two concentric grip patches.
          v=-4.31;
          if(matches(i,trim))dye(i,tread);
        }else v=-3.64+3.01*(y-s.floor)/(s.rim-s.floor);
        break;
      }
      case 31:u=z;v=-1.24;break;
      case 37:
        if(d.cut==='ninja'){
          const lip=Math.hypot(a/2.94,(z+.28)/3.37);
          dye(i,lip>.917?trim:lip>.825?base:dark);
        }else if(matches(i,dark))dye(i,edge);
        uv.setXY(i,1,0);continue;
      case 64:case 117:
        if(oxford||office){
          // The dress shoe and office trainer sit under a trouser hem.
          // Recess the tongue behind it, keeping the top of the lacing
          // in place and folding the lining with the face of the leather.
          const height=p.getY(i),above=height-(oxford?6.44:7.12);
          if(above>0){
            const fold=oxford?.65:.44,recess=oxford?1.16:.93;
            const start=clamp(above/.44),h=clamp(above/1.61);
            const drop=fold*(above-.22*start)*start;
            p.setXYZ(i,p.getX(i),height-drop,z-recess*smooth(h));
            const nx=n.getX(i),nz=n.getZ(i);
            const ny=(n.getY(i)+nz*recess*6*h*(1-h)/1.61)/(1-fold*start);
            const len=Math.hypot(nx,ny,nz)||1;
            n.setXYZ(i,nx/len,ny/len,nz/len);
          }
        }
        // Leave the padded gusset and reverse of the tongue unprinted.
        // Select complete dyed strips. A depth test can split a triangle
        // on its way around the crest and streak the print into the lining.
        if(kind===64?!matches(i,dark):!matches(i,trim)&&!matches(i,crest)){
          uv.setXY(i,1,0);continue;
        }
        u=chart.tongue+a;break;
      case 25:{
        if(rings&&y>4.45){
          // Pad the leather under the hooks, turning from the nearly
          // horizontal toe to the straight face of the ankle.
          const pad=(rescue?.155:.089)*(1-smooth((Math.abs(a)-1.76)/.73))*smooth((y-4.45)/.29);
          const tilt=smooth((6.71-y)/2.1);
          p.setY(i,p.getY(i)+pad*(.37+.57*tilt));
          p.setZ(i,z+pad*(.87-.59*tilt));
        }
        u=chart.stay+Math.abs(a);break;
      }
      case 15:case 45:{
        // A flat ribbon has a face, a lit selvedge and a shaded underside.
        dye(i,matches(i,lace)?lace:matches(i,foam)?highlight:shade);
        t.setW(i,oxford?.17:rescue?.52:.34);
        if(rescue)t.setZ(i,.18);
        // Only the free loops and ends have the fixed knot weight.
        // Keep each end anchored to the last pair of eyelets.
        if(kind===45||Math.abs(weight.getY(i)-.756)<.00001){
          if(oxford){
            p.setXYZ(i,x-a*.61,p.getY(i)-.29,z-1.81);
          }else{
            const loose=smooth((z-3.26)/.52)*smooth((Math.abs(a)-.13)/2.36);
            const side=Math.sign(x),fall=a*side>0?1:-.6;
            const dy=tie*.57*(y-8.04)+fall*(tie>0?.16:.074);
            // A long bow falls away from the knot, turning its tips
            // back in over the vamp. Keep the outside loop a little lower.
            const loop=tie>.3?smooth((z-3.37)/.48)*smooth((Math.abs(a)-.21)/2.01):0;
            const tail=loop*smooth((7.44-y)/.63);
            p.setXYZ(i,p.getX(i)+loose*(tie*Math.sign(a)+.07*side)-tail*.57*Math.sign(a),
              p.getY(i)+loose*dy-loop*(.82+.27*fall)-tail*.21,z+loose*tie*.32+loop*.61+tail*.28);
          }
        }
        uv.setXY(i,1,0);continue;
      }
      case 60:{
        if(rings){
          const r=rings[eyelet(a,y)],dx=x-r.x,dy=y-r.y,dz=z-r.z;
          const flare=rescue?id==='chief'?.65:.55:.28;
          p.setXYZ(i,p.getX(i)+dx*flare+.05*Math.sign(a),p.getY(i)+dy*flare+.023,z+dz*flare+.01);
          const radius=Math.hypot(dx,dy,dz);
          dye(i,radius<.094||radius>.219?dark:!rescue||y>7.61?brass:dy>0?shine:nickel);
        }else if(matches(i,trim)||matches(i,foam))dye(i,eye);
        t.setZ(i,oxford?.12:rings?.45:.35);
        uv.setXY(i,1,0);continue;
      }
      default:
        if(kind===26&&(oxford||d.cut==='rescue')){
          u=chart.toe+a+Math.sign(x)*.31;
          v=.86*y+.52*(8-z)-3;
          t.setZ(i,oxford?.36:.24);
          break;
        }
        // At the crown of the toe a side projection would run back
        // through the same stitch twice. Unroll the dome toward the
        // throat, leaving the profile and the welt on their own path.
        if(z>4.51&&z<8.92&&y>2.8){
          const center=a+Math.sign(x)*.37*smooth((z-2.4)/7.6);
          v+=1.2*smooth((3.26-Math.abs(center))/2.35)*smooth((8.92-z)/2.28)*
            smooth((z-4.51)/1.11)*smooth((y-2.8)/1.14);
        }
        if(oxford)t.setZ(i,.31);
        else if(d.cut==='rescue')t.setZ(i,.16);
    }
    uv.setXY(i,(u+chart.left)/chart.width,1-(chart.top-v)/chart.height);
  }
  if(oxford)oxfordSole(g,b,stations);
}

export function fitFootwear(id:string,b:Body,k:ReturnType<typeof athleteKit>,paint:Paint):void {
  const d=design(id),texture=print(d,id);
  const material=texture?paint.cloth('shoe',texture):undefined;
  if(texture&&material){
    k.textures.set('trainers',texture);
    const release=k.dispose;
    k.dispose=()=>{material.dispose();release();};
  }
  for(const [name,m] of k.garments){
    if(name.endsWith(' / shoe')){
      fit(m.geometry,b,d,id);
      if(material)m.material=material;
    }else if(name.endsWith(' / sock'))knit(m.geometry,b,d,id);
    else if(name.endsWith('sock join')&&d.socks==='tall'){
      const {color,tailoring:t}=m.geometry.attributes;
      const dye=new Color(d.sock[0]);
      for(let i=0;i<color.count;i++){
        color.setXYZ(i,dye.r,dye.g,dye.b);t.setX(i,0);
      }
    }
  }
}
