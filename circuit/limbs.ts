import {Color, type BufferGeometry} from 'three';
import {armJoint,bell,clamp,legJoint,smooth} from '../toon/mesh';
import type {athleteKit} from '../toon/kit';
import type {Body} from '../toon/roster';
import type {OpponentId} from './lineup';
import {twoSides} from './panels';
import {patterns} from './fitting';
type Kit=ReturnType<typeof athleteKit>;

// Separate the four limb charts. The bind-space height is shared by the
// body, the upper-arm piece, and both rings around an articulated seam.
export function limbs(k:Kit,b:Body,id:OpponentId){
  const stocking=new Color('#FFF1D6');
  const paint=patterns[id],twin=id==='rin'||id==='ren';
  const gus=id==='unc-brace',towel=id==='unc-towel';
  const short=id==='specs'||id==='landlord';
  const accent=new Color(paint.accent);
  const armband=id==='streamer'||id==='blackout';
  function limb(g:BufferGeometry,kind:'skin'|'arm'|'leg'){
    const {position:p,color,skinIndex:bone,tailoring:cloth,uv}=g.attributes;
    let changed=false;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),s=x<0?-1:1;
      const joint=k.drive[bone.getX(i)];
      const thigh=legJoint(s);
      const leg=kind==='leg'||(kind==='skin'&&(joint===thigh||joint===thigh+1||joint===thigh+2||y<38));
      const a=Math.abs(x)-(leg?b.hip:b.shoulder);
      const radius=leg?1+(b.build-1)*.45:b.muscle;
      const u=a/radius;
      // Palms and the wrist seam always use the untouched paper corner.
      if(!leg&&(y<50.3||kind==='skin'&&joint>armJoint(s)+1)){
        uv.setXY(i,0,0); continue;
      }
      const chart=(leg?0:2)+(s===1?1:0);
      uv.setXY(i,(chart+clamp(.5+u/14,.01,.99))*.25,clamp((y-14)/67));
      if(leg){
        if((gus||towel||id==='unc-afro'||id==='specs'||twin||id==='streamer')&&y<(id==='streamer'||id==='specs'?17.62:20.36)){
          color.setXYZ(i,stocking.r,stocking.g,stocking.b);
          cloth.setX(i,0);uv.setXY(i,0,0);
        }
        const bulk=gus?.23:towel?.14:id==='kahuna'?.082:0;
        const upper=bell(y-40.9,4.58)*smooth((47.58-y)/2.46);
        const calf=bell(y-25,3.5);
        const lining=twin?.164*smooth((y-42.9)/2.6):0;
        // Leave a paper-thick clearance under the brace and fitted lining.
        const brace=gus&&s<0?smooth((y-23.98)/2.11)*smooth((41.91-y)/3.77):0;
        const q=bulk*(upper+.45*calf)*(1-brace)-lining-.214*brace;
        if(Math.abs(q)>.001){
          p.setXYZ(i,x+s*a*q,y,z+(z-.5)*q*.83);
          changed=true;
        }
        continue;
      }
      // No broken bicep bands across the bind and shoulder panels.
      if(twin&&s===(id==='ren'?-1:1)&&y>50.25&&y<72.08){
        const rim=y>71.07?.7:y>70.65?1.28:1;
        color.setXYZ(i,accent.r*rim,accent.g*rim,accent.b*rim);
        cloth.setXYZW(i,0,.04,.053,.63);
      }else if(armband&&s===-1&&y>=66.52&&y<=69.54){
        cloth.setXYZW(i,0,.024,.061,.5);
      }
      if(short)continue;
      const bulk=gus?.24:towel?.13:id==='kahuna'?.06:0;
      const bulge=(id==='kahuna'||towel)?.113*bell(y-75.44,2.51):0;
      // The band is a small ridge on the moving upper arm. The two
      // meshes sharing the shoulder seam must expand by the same amount.
      const wrap=armband&&s<0?.032*smooth((y-66.25)/.6)*smooth((69.96-y)/.6):0;
      const q=wrap+(bulk*(.93*bell(y-58.9,4.06)+1.12*bell(y-69.23,5.35))-bulge)*smooth((y-54.29)/2.8);
      if(Math.abs(q)>.001){
        p.setXYZ(i,x+s*a*q,y,z*(1+q));
        changed=true;
      }
    }
    if(changed)g.computeVertexNormals();
    if(k.textures.has('calf'))twoSides(g);
  }
  limb(k.skin.geometry,'skin');
  for(const [name,m] of k.garments){
    if((name.endsWith(' / arm')||name.endsWith('shoulder join'))&&!short){
      m.material=k.skin.material;
      limb(m.geometry,'arm');
    }
    if(name.endsWith(' / lining')||name.endsWith('sock join'))limb(m.geometry,'leg');
  }
}
