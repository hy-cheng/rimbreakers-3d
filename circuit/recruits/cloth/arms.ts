import {Color,Vector3,type BufferGeometry} from 'three';
import {armJoint,bell,clamp,digitIndex,legJoint,smooth} from '../../../toon/mesh';
import {wears,type Body} from '../../../toon/roster';
import type {athleteKit} from '../../../toon/kit';
import {fitForearms} from '../../../toon/femaleBase';
import {twoSides} from '../../panels';
import {is,type Pattern} from './design';
import {gold} from './ink';

type Kit=ReturnType<typeof athleteKit>;
type Piece='skin'|'arm'|'leg'|'join';

// These sleeves continue across the upper-arm bridge. Use the same
// tangent on both sides, including any duplicates along the printed cut.
function joinSleeve(pieces:BufferGeometry[]){
  type Row={normal:Vector3;points:[BufferGeometry,number][]};
  const seam=new Map<string,Row>(),tmp=new Vector3();
  for(const g of pieces){
    const {position:p,normal:n}=g.attributes;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i);
      if(y<68.99||y>71.34)continue;
      const key=[p.getX(i),y,p.getZ(i)].map(x=>Math.round(x*10000)).join();
      let row=seam.get(key);
      if(!row){
        row={normal:new Vector3(),points:[]};seam.set(key,row);
      }
      row.normal.add(tmp.fromBufferAttribute(n,i));row.points.push([g,i]);
    }
  }
  for(const {normal,points} of seam.values()){
    if(points.length===1||normal.lengthSq()<1e-6)continue;
    normal.normalize();
    for(const [g,i] of points)g.attributes.normal.setXYZ(i,normal.x,normal.y,normal.z);
  }
}

// Put a sleeve on the existing moving arm and stitch its open cuff back to
// the wrist. Each side gets its own chart. Keep fingers off the calf sheet.
export function fitLimbs(id:string,b:Body,k:Kit,f:Pattern){
  const split:BufferGeometry[]=[];
  const bare=new Color(b.skin);
  const tape=id==='hana'||id==='riggs'||id==='dash',start=id==='hana'?51:61.72;
  const glove=new Color(f.gloves),flash=new Color(gold),dye=new Color(f.shirtSleeve?.[0]);
  function fit(g:BufferGeometry,kind:Piece){
    const {position:p,tailoring:mask,skinIndex:bone,color,uv}=g.attributes;
    let shaped=false;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),s=x<0?-1:1;
      const joint=k.drive[bone.getX(i)],thigh=legJoint(s);
      const leg=kind==='leg'||kind==='skin'&&(y<39||joint===thigh||joint===thigh+1||joint===thigh+2);
      const radius=leg?b.hip/5:b.muscle;
      const off=Math.abs(x)-(leg?b.hip:b.shoulder);
      // An angular chart keeps Pip's twin stripes parallel and Hana's
      // single stripe centred over the outside of the gathered sleeve.
      const unrolled=(tape&&y>=start||id==='pip')&&!leg?2.9*Math.atan2(off,Math.abs(z)+.06):off/radius;
      const u=clamp(.5+unrolled/14,.02,.98);
      const tile=(leg?0:2)+(s===1?1:0);
      uv.setXY(i,(tile+u)*.25,clamp((y-14)/68));
      if(leg){
        if(id==='seoyun'&&y>14.9&&y<24.55){
          const roll=.13+.16*bell(y-16.69+.38*off,1.16)+.11*bell(y-22.61,.88);
          const fit=roll*smooth((y-14.9)/1.6)*smooth((24.55-y)/1.04);
          p.setXYZ(i,x+s*off*fit,y,z+(z+.29)*fit);
          shaped=true;
        }
        if(id==='ren'||id==='vivi'||id==='zia'){
          // Keep the skin bridge and its donor on the same tapered
          // section under the blind hem. The second end of the bridge
          // is sewn to the shorts, so that rim must stay untouched.
          const tuck=id==='zia'?.079:id==='ren'?.084:.023+.058*smooth(z/3.71);
          const fit=tuck*smooth((y-42.68)/1.81)*smooth((48.17-y)/.56);
          if(fit>0){
            p.setXYZ(i,x-s*off*fit,y,z-(z-.24)*fit);
            shaped=true;
          }
        }
        continue;
      }
      // Keep the same height on both palm and forearm vertices so the
      // printed wrist piping stays level through the turn.
      if(f.gloves&&kind==='skin'&&y<=52.44){
        const hand=joint===armJoint(s)+1||joint===armJoint(s)+2||joint>=digitIndex(-1,0);
        const fingerless=id==='jun'||id==='dash'||id==='zola';
        const stop=joint>=digitIndex(s,4)?46.82:44.47;
        if(hand&&(!fingerless||y>stop)){
          const knuckle=y>46.19&&y<46.82&&off>.36;
          const c=id==='ember'&&(y>50.16&&y<51.14||knuckle)?flash:glove;
          const crossed=bell(y-48.15-z*.67,.146)+bell(y-48.49+z*.62,.137);
          const shade=id==='jun'?1-.34*crossed:1;
          color.setXYZ(i,c.r*shade,c.g*shade,c.b*shade);mask.setXYZW(i,0,.063,.089,.74);
        }
      }

      if(!f.shirtSleeve)continue;
      const hem=b.outfit?.sleeveBase??f.shirtSleeve[1],h=y-hem;
      if(h<-.01)continue;
      color.setXYZ(i,dye.r,dye.g,dye.b);
      const dropShoulder=(id==='leni'&&s>0)||(id==='indy'&&s>0)||(id==='bly'&&s<0);
      const roll=bell(h-1.96,.43),elbow=bell(y-62.89+.32*off,.61);
      mask.setXYZW(i,0,.043+.18*elbow+.15*roll,.076,.66-.47*smooth((y-75)/5));
      if(dropShoulder&&y>=74.45){
        color.setXYZ(i,bare.r,bare.g,bare.b);
        mask.setXYZW(i,1,.04,.025,.31);
      }
      const square=is.suit(id)?.089*bell(y-78.62,1.34):0;
      const baggy=id==='leni'||id==='kitt',knit=id==='indy'||id==='bly';
      const blouson=baggy||is.pit(id)||id==='hana'||id==='pip';
      const cuff=(baggy?.47:knit?.39:is.gi(id)?.77:is.ninja(id)||id==='paloma'?0:id==='hana'?.56:blouson?.34:.156);
      const gather=blouson?(id==='hana'?.42:.17)*bell(h-3.1,id==='hana'?3.4:1.37):0;
      const slack=cuff*(.66+.34*smooth((70-y)/9))+.11*cuff*Math.cos(1.68*off+.51*y);
      let pleat=cuff*(.13*roll-.07*elbow+.11*bell(y-65.32-.57*off,1));
      if(id==='hana'||baggy){
        // A snug knitted wrist pushes the facing up into a broad roll.
        // Stagger the next two folds around the bend in her elbow.
        const q=h-.31*off-.19*z;
        const tuck=bell(q-6.48,.84)+(baggy?.31:1)*bell(q-10.38,.82);
        const drape=smooth((h-2.17)/1.32)*smooth((20.14-h)/3.21);
        const puff=.15+.5*bell(q-4.19,1.43)+.28*bell(q-8.26,1.29)+.31*bell(q-13.57,1.48);
        pleat+=drape*((.73+.27*smooth((off+.53)/1.4))*puff-(baggy?.08:.23)*tuck)-.24*smooth((2.97-h)/.93);
        mask.setY(i,mask.getY(i)+.154*tuck+.2*bell(h-2.69,.51));
      }
      if(id==='kitt'){
        const swing=.66+.34*smooth((off+.55)/1.42);
        const q=y+.52*off-.35*z;
        pleat+=swing*(.317*bell(y-71.02,4.4)+.25*bell(q-62.11,1.49)
          -.14*bell(q-64.22,.96)+.243*bell(q-67.73,1.72)+.116*bell(q-57.69,1.26));
        pleat-=.13*bell(y-57.1+.3*z,1.9);
      }
      const shoulder=dropShoulder?smooth((74.44-y)/2.49):is.gi(id)?smooth((79.83-y)/9.45):smooth((80.18-y)/6.41);
      // Hang the shell between elbow and elastic instead of scaling
      // the joint's angular anatomy into the outside of each fold.
      if(id==='kitt'){
        const drape=smooth((h-1.6)/2.8)*smooth((13.3-h)/3.5);
        const envelope=3.32+.39*bell(h-4.7+.3*z,1.64)+.48*bell(h-9.4-.33*off,2.25);
        const target=(envelope/Math.max(1.15,Math.hypot(off,z))-1-square)/1.31;
        pleat+=.72*drape*(target-slack-pleat-gather);
      }
      const fullness=id==='kitt'?1.31:baggy?1.24:knit?1.69:1;
      const scale=1+square+(slack+pleat+gather)*fullness*smooth(h/(b.mens?.51:.96))*shoulder;
      const jersey=id==='goro'||is.cop(id)||is.rescue(id);
      const settle=id==='kitt'?.52:is.cop(id)?b.mens?.53:.22:is.rescue(id)?id==='chief'?.94:.72:id==='goro'?1.07:is.gi(id)?.24:b.mens?.65:.2;
      const drop=smooth((y-70.76)/7.03)*settle;
      const outer=smooth((off/b.muscle+.56)/3.27);
      if(scale!==1||drop){
        const rollBack=drop*(.58+(jersey?1.11:.91)*outer);
        p.setXYZ(i,x+s*(off*(scale-1)-rollBack),y+drop*(.22-(jersey?2.39:2.02)*outer),z*(scale-.052*drop));shaped=true;
      }
    }
    if(shaped)g.computeVertexNormals();
    // The bare shoulder fitter keeps direct references to its attributes.
    // Keep one continuous chart there so its moving normal is retained.
    if(kind!=='arm'||b.shortSleeve){
      twoSides(g);
      if(tape&&kind!=='leg'){
        // A triangle at the side fold can straddle the front and back
        // charts. Continue its signed angle past the cut on both copies
        // so the narrow gold tape crosses the elbow without a break.
        const {position,uv}=g.attributes;
        for(let i=0;i<position.count;i++){
          const x=position.getX(i),y=position.getY(i),off=Math.abs(x)-b.shoulder;
          if(y<start||off<.19)continue;
          const rear=uv.getX(i)>=.5,tile=x<0?2:3;
          const angle=Math.atan2(off,(rear?-1:1)*position.getZ(i)+.01);
          const u=.5+Math.min(6.51,2.9*angle)/14;
          uv.setX(i,(rear?.5:0)+(tile+u)/8);
        }
      }
      if(kind!=='leg')split.push(g);
    }else for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*.5);
  }
  fit(k.skin.geometry,'skin');
  for(const [name,m] of k.garments){
    if(name.endsWith(' / arm')||name.endsWith('shoulder join')){
      m.material=k.skin.material;
      fit(m.geometry,name.endsWith(' / arm')?'arm':'join');
    }else if(name.endsWith('sock join')||name.endsWith('knee join')||name.endsWith('shin join')||
      name.endsWith(' / lining')&&!wears(b.tight,name.startsWith('Left')?1:-1))fit(m.geometry,'leg');
  }
  if(!b.mens&&b.shortSleeve)joinSleeve(split);
  // UV cuts allocate fresh position buffers. Rebind the rig's radial
  // correction on both copies, using the final sleeve width at the wrist.
  const turn=fitForearms(b,split),apply=k.apply;
  k.apply=(pose,cloth)=>{apply(pose,cloth);turn(pose);};
}
