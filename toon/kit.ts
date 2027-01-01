import type { Cut } from './mesh';
import { greenhouse } from '../greenhouse/active';
import type { Patch } from './courtDetail';
import { tailorMotion } from './clothMotion';
import { fitThigh } from './thigh';
import type { Air } from './heads/strands';
import type { Pose } from './rig';
// Fit each separately printed piece to the weighted limb surfaces and stitch
// the open skin rings to their actual cuffs before binding the skeleton.
import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, SkinnedMesh, type Vector3, Vector2, type ShaderMaterial,
  Uint16BufferAttribute } from 'three';
import { armJoint, digitIndex, Joint, legJoint, smooth, Tailor } from './mesh';
import { colors, sides, wears, type Body, type Side } from './roster';
import { jersey, type Fitting } from './uniform';
import { arm, leg } from './limbs';
import { fitForefoot, shoe } from './shoes';
import { wardrobe } from './fabric';
import { equipment, kenzoSeam, tallSockTop, teoCalfInk } from './wardrobe';
import type { Paint } from './rig';
import type { Uniform } from '../2d/teamUniform';
import { createBase, createMensLimbs, fitForearms, type Coverage } from './femaleBase';

type Athlete=ReturnType<typeof createBase>;

function guideSlots(source:Athlete){
  const slot:number[]=[];
  const id=(name:string)=>source.joints.findIndex(j=>j.name===name);
  slot[Joint.Hip]=id('root');
  slot[Joint.Spine]=id('spine03');
  // A clavicle is fixed in the chest frame, independent of the deltoid.
  slot[Joint.Chest]=id('clavicle.L');
  slot[Joint.Neck]=id('neck01');
  slot[Joint.Head]=id('head');
  for(const s of sides){
    const suffix=s===1?'.L':'.R';
    const a=armJoint(s),l=legJoint(s);
    slot[a]=id('upperarm01'+suffix);slot[a+1]=id('lowerarm01'+suffix);
    slot[a+2]=slot[a+3]=id('wrist'+suffix);
    slot[l]=id('upperleg01'+suffix);slot[l+1]=id('lowerleg01'+suffix);
    slot[l+2]=id('foot'+suffix);
    for(let j=0;j<19;j++)slot[digitIndex(s,0)+j]=source.drive.indexOf(digitIndex(s,0)+j);
  }
  if(slot.some(i=>i<0))throw Error('Unresolved garment joint');
  return slot;
}

// Compact the isolated cloth topology. Mesh vertices discarded under sleeves
// are physically absent from the new draw, including a legacy hand insert.
function piece(g:BufferGeometry,start:number,count:number,slots:number[],clothOnly=false,shoulder=false){
  const src=g.index!.array;
  const used=new Map<number,number>(),ids:number[]=[],tri:number[]=[];
  const removed:number[]=[];
  const skin=g.getAttribute('tailoring');
  for(let i=start;i<start+count;i+=3){
    if(clothOnly&&skin.getX(src[i])+skin.getX(src[i+1])+skin.getX(src[i+2])>1.5){
      const p=g.getAttribute('position');
      if(!shoulder||Math.min(p.getY(src[i]),p.getY(src[i+1]),p.getY(src[i+2]))<71.1){
        removed.push(i);
        continue;
      }
    }
    for(let j=0;j<3;j++){
      const index=src[i+j];
      let id=used.get(index);
      if(id===undefined){id=ids.length;used.set(index,id);ids.push(index);}
      tri.push(id);
    }
  }
  const geometry=new BufferGeometry().setIndex(tri);
  for(const k of Object.keys(g.attributes)){
    const attr=g.getAttribute(k),data:number[]=[];
    for(const id of ids)for(let j=0;j<attr.itemSize;j++){
      const value=attr.getComponent(id,j);
      data.push(k==='skinIndex'?slots[value]:value);
    }
    const Type=k==='skinIndex'?Uint16BufferAttribute:Float32BufferAttribute;
    geometry.setAttribute(k,new Type(data,attr.itemSize));
  }
  // A sleeve can follow a trimmed arm. Keep only complete patches and
  // account for any triangles removed earlier in the same panel.
  const patches:Patch[]=[];
  let skip=0;
  for(const patch of g.userData.patches as Patch[]){
    const end=patch.start+6*patch.width*patch.height;
    if(patch.start<start||end>start+count)continue;
    while(skip<removed.length&&removed[skip]<patch.start)skip++;
    if(skip<removed.length&&removed[skip]<end)continue;
    patches.push({...patch,start:patch.start-start-3*skip});
  }
  geometry.userData.patches=patches;
  // Filtered skin panels no longer have the original quad order.
  if(!clothOnly && g.userData.cuts)geometry.userData.cuts=g.userData.cuts
    .filter((cut:Cut)=>cut.start>=start && cut.start<start+count)
    .map((cut:Cut)=>({...cut,start:cut.start-start}));
  return geometry;
}

// The torso and the two open armholes are sampled separately. Collapse
// duplicate boundaries before skinning. A split wrapping UV still needs
// two vertices, both carrying the same normal, position and bone weights.
function sewShirt(g:BufferGeometry) {
  const a=g.attributes,p=a.position,n=a.normal,uv=a.uv;
  const edges=new Map<string,number[]>(),alias=new Map<number,number>();
  for(let i=0;i<p.count;i++){
    if(p.getY(i)<76 || uv.getY(i)===0)continue;
    const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*10000)).join('/');
    const group=edges.get(key);
    if(group)group.push(i);else edges.set(key,[i]);
  }
  for(const group of edges.values()){
    if(group.length<2)continue;
    const j=group[0];
    let x=0,y=0,z=0;
    for(const i of group){x+=n.getX(i);y+=n.getY(i);z+=n.getZ(i);}
    const length=Math.hypot(x,y,z)||1;
    for(const i of group){
      n.setXYZ(i,x/length,y/length,z/length);
      if(i===j)continue;
      for(const data of [p,a.skinIndex,a.skinWeight,a.tailoring])
        for(let k=0;k<data.itemSize;k++)data.setComponent(i,k,data.getComponent(j,k));
      if(Math.abs(uv.getX(i)-uv.getX(j))<.00001&&Math.abs(uv.getY(i)-uv.getY(j))<.00001)alias.set(i,j);
    }
  }
  const triangles=g.index!.array;
  for(let i=0;i<triangles.length;i++)triangles[i]=alias.get(triangles[i])??triangles[i];
}

// Stitch two bind-space rings, retaining the exact positions and all four
// skin influences on both sides. A sleeve uses upper-arm skin on the high
// side. A sock or pad uses the roll's innermost ring on the cloth side.
const seamY=69.38;
const shinJoin=2.06;
const kneeBottom=22.89,kneeTop=37.74;
const sockLevel=(val:boolean,s:Side)=>val?(s===1?11.88:15.48):14.87;
const pointKey=(x:number,y:number,z:number)=>[x,y,z].map(Math.fround).join('/');
type Join={bodyY:number,rimY:number,edge?:Set<string>,thigh?:number};
function bridge(skin:BufferGeometry,cap:BufferGeometry,b:Body,side:Side,leg?:Join,sleeveHem?:number) {
  const highSkin=leg&&leg.bodyY>leg.rimY;
  function loop(g:BufferGeometry,y:number,edge?:Set<string>){
    const p=g.getAttribute('position'),unique=new Set<string>();
    const points:{j:number,a:number}[]=[];
    let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
    for(let j=0;j<p.count;j++){
      if(edge){
        if(!edge.has(pointKey(p.getX(j),p.getY(j),p.getZ(j))))continue;
      }else if(Math.abs(p.getY(j)-y)>.001||p.getX(j)*side<(leg?0:4))continue;
      if(g===skin&&leg?.thigh!==undefined){
        const ids=g.getAttribute('skinIndex');
        if(![0,1,2,3].some(k=>ids.getComponent(j,k)===leg.thigh))continue;
      }
      const x=p.getX(j),z=p.getZ(j),id=x.toFixed(4)+'/'+z.toFixed(4);
      if(unique.has(id))continue;
      unique.add(id);
      minX=Math.min(minX,x);maxX=Math.max(maxX,x);
      minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
      points.push({j,a:0});
    }
    if(edge&&points.length!==edge.size)throw Error("Shorts lining lost a seam vertex");
    if(points.length<12)throw Error('Missing loop at '+y+' ('+points.length+' points)');
    const cx=leg?(minX+maxX)*.5:side*b.shoulder,cz=leg?(minZ+maxZ)*.5:.05;
    const rx=(maxX-minX)/2,rz=(maxZ-minZ)/2;
    for(const point of points)point.a=Math.atan2(p.getX(point.j)-cx,p.getZ(point.j)-cz);
    points.sort((a,b)=>a.a-b.a);
    return {g,points,cx,cz,rx,rz};
  }
  const body=loop(skin,leg?.bodyY??(sleeveHem===undefined?seamY:sleeveHem-1));
  const rim=loop(cap,leg?.rimY??sleeveHem??71.12,leg?.edge);
  // Blend the last three shin rows toward the tangent of the cuff. The
  // artist's sock ellipse sits forward of the donor Achilles. Spreading
  // this offset over the calf avoids a hard kink two units above the roll.
  if(leg&&highSkin&&leg.rimY<18){
    const p=skin.getAttribute('position'),gap=leg.bodyY-leg.rimY;
    const dx=(rim.cx-body.cx)*.78,dz=rim.cz-body.cz-.087*gap;
    const sx=(rim.rx+.133*gap)/body.rx-1,sz=(rim.rz+.112*gap)/body.rz-1;
    for(let j=0;j<p.count;j++){
      const h=p.getY(j)-leg.bodyY;
      if(h<-.001||h>5.86||p.getX(j)*side<=0)continue;
      const t=Math.min(1,Math.max(0,h/5.86)),k=1-t*t*(3-2*t);
      p.setX(j,p.getX(j)+k*(dx+(p.getX(j)-body.cx)*sx));
      p.setZ(j,p.getZ(j)+k*(dz+(p.getZ(j)-body.cz)*sz));
    }
  }
  // Carry the rim into the exposed shin below the compressed lower edge.
  // Leave the pad, sock boundary and every original skin weight untouched.
  if(leg?.bodyY===kneeBottom){
    const p=skin.getAttribute('position'),n=skin.getAttribute('normal');
    const dx=.92*(rim.cx-body.cx),dz=.84*(rim.cz-body.cz);
    const sx=(rim.rx-.052)/body.rx-1,sz=(rim.rz-.034)/body.rz-1;
    for(let j=0;j<p.count;j++){
      const depth=leg.bodyY-p.getY(j);
      if(depth<-.001||depth>4.86||p.getX(j)*side<=0)continue;
      const t=Math.max(0,depth/4.86),blend=1-smooth(t);
      const x=dx+sx*(p.getX(j)-body.cx),z=dz+sz*(p.getZ(j)-body.cz);
      p.setX(j,p.getX(j)+blend*x);
      p.setZ(j,p.getZ(j)+blend*z);
      // Transform the existing smooth normal by the same taper.
      const nx=n.getX(j)/(1+blend*sx),nz=n.getZ(j)/(1+blend*sz);
      const ny=n.getY(j)-6*t*(1-t)*(x*nx+z*nz)/4.86;
      const length=Math.hypot(nx,ny,nz);
      if(length>0)n.setXYZ(j,nx/length,ny/length,nz/length);
    }
  }
  const rows=highSkin?[rim,body]:[body,rim];
  const lo=rows[0].points,hi=rows[1].points;
  const a=lo.length,d=hi.length;
  const tri:number[]=[];
  for(let i=0,j=0;i<a||j<d;){
    const low=i%a,high=a+j%d;
    const ln=i===a?Infinity:lo[(i+1)%a].a+(i+1===a?2*Math.PI:0);
    const hn=j===d?Infinity:hi[(j+1)%d].a+(j+1===d?2*Math.PI:0);
    if(ln<=hn)tri.push(low,++i%a,high);
    else tri.push(low,a+(++j%d),high);
  }
  const out=new BufferGeometry().setIndex(tri);
  for(const key of Object.keys(cap.attributes)){
    const data:number[]=[];
    const width=cap.getAttribute(key).itemSize;
    for(const row of rows){
      const attr=row.g.getAttribute(key);
      for(const {j} of row.points){
        if(sleeveHem!==undefined&&row===rim){
          // Skin ends under the turned cuff. Carry its own normal and
          // albedo to the cloth edge, never the sleeve dye or rib contour.
          if(key==='normal'){
            const p=row.g.getAttribute('position');
            const x=(p.getX(j)-row.cx)/row.rx,z=(p.getZ(j)-row.cz)/row.rz;
            const length=Math.hypot(x,z);
            data.push(x/length,0,z/length);continue;
          }
          if(key==='tailoring'){data.push(1,.12,0,0);continue;}
        }
        if(!leg&&b.shortSleeve&&row===rim&&(key==='color'||key==='tailoring')){
          const bare=skin.getAttribute(key);
          for(let k=0;k<width;k++)data.push(bare.getComponent(body.points[0].j,k));
          continue;
        }
        if(leg&&row===rim){
          // The underside of a turned hem faces inward. Continue the
          // outside leg's normal, albedo and unprinted material instead.
          if(key==='normal'){
            const p=row.g.getAttribute('position');
            const x=(p.getX(j)-row.cx)/row.rx,z=(p.getZ(j)-row.cz)/row.rz;
            const y=highSkin?-.117:.05,r=Math.hypot(x,y,z);
            data.push(x/r,y/r,z/r);continue;
          }
          if(key==='color'||key==='tailoring'||key==='uv'){
            const donor=skin.getAttribute(key);
            for(let k=0;k<width;k++)data.push(donor.getComponent(body.points[0].j,k));
            continue;
          }
        }
        for(let k=0;k<width;k++)data.push(attr.getComponent(j,k));
      }
    }
    const Type=key==='skinIndex'?Uint16BufferAttribute:Float32BufferAttribute;
    out.setAttribute(key,new Type(data,width));
  }
  return out;
}

export function athleteKit(b:Body,paint:Paint,kit:Uniform,fit:Fitting,print=wardrobe){
  const val=!!b.jacket;
  const gear=(b.outfit??equipment(b.id));
  const sleeveTop=gear?.sleeveTop??(b.id==='mina'?68.94:b.id==='soraia'?66.7:0);
  const wristbands=gear?.cuffSide==='left'?1:gear?.cuffSide==='right'?-1:gear?!!gear.cuff:!val;
  const sleeveBase=gear?.sleeveBase??(wristbands?54.29:50.82);
  const sleeveHem=b.mens&&b.shortSleeve?sleeveBase:undefined;
  const thighCut=val?45.4:47.58;
  const cover:Coverage[]=[{zone:'torso'}];
  // A paint boundary on the donor adds no second surface or joint. Keep
  // the exposed fingertips and the end of a sleeve on true cross sections.
  const ring=(zone:Coverage['zone'],side:Side,y:number)=>{
    cover.push({zone,side,from:y,to:y},{zone,side,from:y+.04,to:y+.04});
  };
  const wrist=(side:Side,y:number)=>{ring('arm',side,y);ring('hand',side,y);};
  for(const side of sides){
    if(wears(b.tight,side))cover.push({zone:'leg',side});
    else{
      const sock=sockLevel(val,side);
      cover.push({zone:'leg',side,to:sock+shinJoin},{zone:'leg',side,from:thighCut});
      if(wears(b.pad,side))cover.push({zone:'leg',side,from:kneeBottom,to:kneeTop});
      else if(val)cover.push({zone:'leg',side,from:41.61,to:43.18});
    }
    cover.push({zone:'arm',side,from:sleeveHem===undefined?seamY:sleeveHem-1});
    if(sleeveTop&&wears(b.sleeve,side)){
      // Zero-width cuts keep both fabrics on a shared ring. Form the
      // little rolled edge on the donor itself so that it cannot slip.
      for(const y of [sleeveTop-1,sleeveTop-.81,sleeveTop-.54,sleeveTop-.19,sleeveTop,sleeveTop+.04])
        cover.push({zone:'arm',side,from:y,to:y});
      if(!wristbands)wrist(side,sleeveBase-.04);
    }
    if(wears(b.glove,side)){
      ring('hand',side,44.46);
      ring('hand',side,46.79);
    }
    if(b.id==='luana'&&side===1){wrist(side,51.36);wrist(side,52.14);}
    if(gear?.roll){ring('leg',side,tallSockTop-1.33);ring('leg',side,tallSockTop);}
    // Keep the lower cut below every triangle contributing to the 22.89
    // shin join. Cutting one twice changes its interpolated skin weights.
    if(b.id==='roxy'&&side===-1){ring('leg',side,20.02);ring('leg',side,40.14);}
    if(b.id==='teo'&&side===-1){
      // Sample the ink on this shin alone, clear of the sock and pad.
      for(const y of [17.28,17.7,18.15,18.54,19.06,19.66,20.24,20.84,21.34,21.75,22.19,22.65])
        cover.push({zone:'leg',side,from:y,to:y});
    }
    if(val&&side===1)cover.push({zone:'arm',side,from:60.98});
  }
  const bands=gear?.cuff?{leftBand:gear.cuff[0],rightBand:gear.cuff[0]}:undefined;
  const material={fill:paint.fill,ink:paint.bodyInk};
  const base=b.mens?createMensLimbs(b,material,{cover,wristbands,colors:bands}):
    createBase(b,material,{cover,wristbands,colors:bands,sleeve:88,socks:-2,shorts:59,trim:false});
  const slots=guideSlots(base),c=colors(kit);
  const textures=print(b,c);
  const surfaces=new Map<string,ShaderMaterial>();
  const surface=(label:string)=>{
    if(!surfaces.has(label)){
      const mat=label==='skin'?paint.cloth(label,textures.get('calf'),textures.get('forearm'),new Vector2(b.hip,b.shoulder)):
        paint.cloth(label,textures.get(label));
      surfaces.set(label,mat);
    }
    return surfaces.get(label)!;
  };
  const garments=new Map<string,SkinnedMesh>();
  for(const side of ['Left','Right'] as const){
    const band=base.parts.get(side==='Left'?'leftBand':'rightBand');
    if(!band)continue;
    band.material=surface('cuff');
    band.name=side+' arm gear / cuff';
    garments.set(band.name,band);
  }
  const skin=base.parts.get('athlete')!;
  skin.material=surface('skin');
  const body=skin.geometry;
  const position=body.getAttribute('position'),finish=body.getAttribute('tailoring');
  const ids=body.getAttribute('skinIndex'),weights=body.getAttribute('skinWeight');
  const color=body.getAttribute('color');
  // Compression knit replaces the cut donor forearm's albedo up to the
  // biceps. The original wrist seam and elbow weights travel together.
  const sleeve=sleeveTop?new Color(gear?.sleeveColor??b.gear!):undefined;
  const tape=gear?.tape?new Color(gear.tape):undefined;
  const sock=b.socks==='tall'&&gear?new Color(gear.sock[0]):undefined;
  const roll=gear?.roll?new Color(gear.roll):undefined;
  const support=b.id==='roxy'?new Color(b.gear!):undefined;
  const bracelet=b.id==='luana'?new Color('#17504A'):undefined;
  const bell=(x:number,w:number)=>Math.exp(-(x*x)/(w*w));
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const side=x<0?-1:1;
    if(sleeve&&y>=sleeveBase-.01&&y<=sleeveTop+.001&&wears(b.sleeve,side)){
      const u=sleeveTop-y;
      const k=u<.1?.53:u<.84?1.54:1+.088*Math.cos((y-.37*z)*3.1);
      if(u<1){
        const center=Math.sign(x)*b.shoulder;
        const thick=1+.047*Math.sin(Math.PI*u);
        position.setXYZ(i,center+thick*(x-center),y,thick*z);
      }
      const dye=tape&&u>.09&&u<.86?tape:sleeve;
      const shade=dye===sleeve?k:1;
      color.setXYZ(i,dye.r*shade,dye.g*shade,dye.b*shade);
      finish.setXYZW(i,0,.104*bell(y-62,.56),.073,.84);
    }
    const a=(Math.abs(x)-b.hip)/2.77;
    if(y>12&&y<39.75){
      const front=Math.max(0,Math.min(1,(z+.35)/2.49));
      const patella=bell(y-31.69,1.4);
      const inner=bell(a+.45-.065*(y-32),.22);
      const outer=bell(a-.51+.109*(y-32),.2);
      const ridge=bell(y-30.69-.89*a*a,.47)*bell(a,.64);
      const plane=(.14*inner+.078*outer)*patella+.17*ridge;
      const shin=.056*bell(y-24.1,5.31)*bell(a+.32-.051*(y-25),.16);
      const tone=(greenhouse?.52:1)*(front*(plane+shin)+(1-front)*(.122*bell(y-32.39-.23*a,1.6)+.05*bell(y-22.6,5.43)));
      color.setY(i,color.getY(i)*(1-tone));
      color.setZ(i,color.getZ(i)*(1-tone*.97));
      finish.setY(i,tone+.07*bell(y-31.59,2.57)+.031*bell(y-21,4));
      if(b.id==='teo'&&x<0)teoCalfInk(color,i,x,y,z,b.hip);
    }
    // Fade pelvic influences out before the new cut. The inside of a
    // raised thigh follows the femur all the way to the rolled binding.
    if(y>thighCut-4.8&&y<=thighCut+.001){
      const bone=slots[legJoint(x<0?-1:1)];
      const amount=smooth((y-thighCut+4.8)/4.78);
      let sum=0,pivot=-1;
      for(let k=0;k<4;k++)if(ids.getComponent(i,k)===bone)pivot=k;
      // Fingers and palms can occupy the same bind-space height.
      if(pivot>=0){
        for(let k=0;k<4;k++){
          if(k===pivot)continue;
          const w=weights.getComponent(i,k)*(1-amount);
          weights.setComponent(i,k,w);sum+=w;
        }
        weights.setComponent(i,pivot,1-sum);
      }
    }
    if(y>40&&y<51&&Math.abs(x)>b.shoulder-2.45){
      const warm=.085*bell(y-42.73,2.23);
      color.setY(i,color.getY(i)*(1-warm));
      color.setZ(i,color.getZ(i)*(1-warm*1.04));
    }
    if(!gear)continue;
    let knit:Color|undefined;
    if(sock&&y<=tallSockTop+.001)knit=roll&&y>tallSockTop-1.31?roll:sock;
    if(support&&side===-1&&y>=20.05&&y<=40.15)knit=support;
    if(bracelet&&side===1&&y>=51.39&&y<=52.15)knit=bracelet;
    if(sleeve&&wears(b.glove,side)&&y<=50.83&&y>=44.49){
      // A loaded palm overlaps the thigh even in bind space. Classify it
      // by its actual bone, including the thumb's higher, shorter opening.
      const slot=base.drive[ids.getX(i)],arm=armJoint(side);
      if(slot===arm+1||slot===arm+2||slot>=digitIndex(-1,0)){
        if(slot<digitIndex(side,4)||y>=46.82)knit=sleeve;
      }
    }
    if(knit){
      color.setXYZ(i,knit.r,knit.g,knit.b);
      finish.setXYZW(i,0,.035,.076,.85);
    }
  }
  body.setAttribute('uv1',body.getAttribute('uv'));
  body.setAttribute('uv',new Float32BufferAttribute(new Float32Array(2*body.attributes.position.count),2));
  const addPiece=(name:string,g:BufferGeometry,panel="skin",skeleton=base.skeleton)=>{
    for(const [j,mat] of [surface(panel),paint.bodyInk].entries()){
      const mesh=new SkinnedMesh(g,mat);
      mesh.name=j?'Contour':name;
      mesh.frustumCulled=false;mesh.renderOrder=2*j;
      mesh.bind(skeleton,new Matrix4());
      base.root.add(mesh);
      if(!j){
        if(garments.has(name))throw Error('Duplicate garment '+name);
        garments.set(name,mesh);
      }
    }
  };
  const part=(name:string,make:(shape:Tailor)=>void,clothOnly=false,shoulder=false)=>{
    const builder=new Tailor();make(builder);
    const source=builder.finish();
    const panels=new Map<string,BufferGeometry>();
    for(const [j,{start,count,materialIndex}] of source.groups.entries()){
      const panel=source.userData.panels[materialIndex??0] as string;
      const g=piece(source,start,count,slots,clothOnly,shoulder);
      if(!g.index?.count){g.dispose();continue;}
      if(panel==='vest')sewShirt(g);
      addPiece(name+' / '+panel+(panels.has(panel)?' '+j:''),g,panel);
      panels.set(panel,g);
    }
    source.dispose();
    return panels;
  };
  let rims!:Map<number,Vector3[]>;
  const shorts=part('Jersey and shorts',m=>{rims=jersey(m,b,c,fit);});
  const forefeet:((pose:Pose,originY:number)=>void)[]=[];
  for(const side of sides){
    const label=side===1?'Left ':'Right ';
    const open=!val||side===-1;
    const cap=part(label+'arm gear',m=>arm(m,b,side,c,false),true,open);
    if(open)addPiece(label+'shoulder join',bridge(body,cap.get('arm')!,b,side,undefined,sleeveHem));
    const legs=part(label+'leg gear',m=>leg(m,b,side,thighCut,c),!(b.mens&&wears(b.tight,side)));
    fitThigh(b,side,thighCut,base.drive,body,legs.get('tights'));
    if(!wears(b.tight,side)){
      const sock=sockLevel(val,side);
      const join=(name:string,bodyY:number,rimY:number)=>
        addPiece(label+name,bridge(body,legs.get(name==='sock join'?'sock':'tights')!,b,side,{bodyY,rimY}));
      join('sock join',sock+shinJoin,sock+.02);
      if(wears(b.pad,side)){
        join('shin join',kneeBottom,24.346);
        join('knee join',kneeTop,35.98);
      }
    }
    const boot=part(label+'shoe',m=>shoe(m,b,side,c));
    forefeet.push(fitForefoot(boot.get('shoe')!,side,b,base.joints,base.bind));
  }
  // Form the seams before redistributing the wrist twist. This includes
  // both copies of each edge as well as the low ends of long sleeves.
  const twist=b.mens?fitForearms(b,[
    ...Array.from(base.parts.values(),m=>m.geometry),
    ...Array.from(garments,([name,m])=>name.endsWith(' / arm')||name.endsWith('shoulder join')?m.geometry:null)
      .filter(g=>g!==null),
  ]):undefined;
  const motion=tailorMotion(b,base.root,base.skeleton,garments);
  // The skin stops below the lowest part of each rolled hem. Join that
  // ring to the exact lining vertices after fitting the independent cloth
  // pivots. Follow the same thigh, root and hem bones, even in a split.
  for(const side of sides){
    const label=side>0?'Left ':'Right ';
    const tight=wears(b.tight,side);
    const tube=tight?garments.get(label+'leg gear / tights')!.geometry:body;
    let edgeY=thighCut;
    if(tight){
      const p=tube.getAttribute('position');
      edgeY=-Infinity;
      for(let j=0;j<p.count;j++)edgeY=Math.max(edgeY,p.getY(j));
    }
    const rim=rims.get(side)!;
    const edge=new Set(rim.map(p=>pointKey(p.x,p.y,p.z)));
    const rimY=Math.min(...rim.map(p=>p.y));
    if(rimY<=edgeY||edge.size!==rim.length)throw Error("Invalid shorts lining");
    const g=bridge(tube,shorts.get('shorts')!,b,side,{bodyY:edgeY,rimY,edge,thigh:slots[legJoint(side)]});
    if(b.id==='kenzo'&&c.signature)kenzoSeam(b,side,g,shorts.get('shorts')!);
    addPiece(label+'leg gear / lining',g,tight?'lining':'skin',motion.skeleton);
  }
  function apply(pose:Pose,cloth?:Air){
    base.apply(pose);
    for(const flex of forefeet)flex(pose,base.root.position.y);
    twist?.(pose);
    motion.apply(pose,cloth);
  }
  const dispose=()=>{
    motion.dispose();
    for(const mesh of garments.values()){
      if(![...base.parts.values()].includes(mesh))mesh.geometry.dispose();
    }
    for(const mat of surfaces.values())mat.dispose();
    for(const tex of textures.values()){
      tex.dispose();
      // Retire the backing store immediately, even if GC lags a lineup swap.
      tex.image.width=tex.image.height=1;
    }
    textures.clear();
    base.dispose();
  };
  return {...base,skin,slots,garments,textures,apply,dispose,profile:b,
    joints:motion.bones,skeleton:motion.skeleton,attachments:motion.pins};
}
