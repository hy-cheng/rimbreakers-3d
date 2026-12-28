import { BufferAttribute, Vector3, type BufferGeometry } from 'three';
import { Tailor, type Cut } from '../mesh';

// Raised, folded seam tape. Follow the dressed pattern including side vents
// and custom lengths. Carry club pigment through the roll with the same UV.
export function bindings(g:BufferGeometry,id:string){
  const cuts:Cut[]|undefined=g.userData.cuts;
  if(!cuts?.length||!g.index)return;
  const {position:p,normal:n,uv,color,skinWeight,skinIndex,tailoring}=g.attributes;
  const index=g.index;
  const work=/^(mack|bram|koa|chief|ember|cruz|riggs|zola|dash|len|vera|chuck|super|buzzer)$/.test(id);
  const jacket=/^(kitt|leni|remy|teo|hana|lux|tess|bly|indy|drew|jace|andre)$/.test(id);
  const flat=/^(sami|nico|yori|blackout|streamer|mimic|ren|rin)$/.test(id);
  const suit=/^(slim|brick|landlord|kenji|toshi|goro)$/.test(id);
  const weight=flat?.56:suit?.68:work?1.16:jacket?1.12:1;
  const m=new Tailor(),anchors:number[]=[];
  const source=new WeakMap<Vector3,[number,number]>();
  const roll=[[-1,-.04],[-.84,.29],[-.36,.71],[.32,.84],[.78,.51],[1,-.07]];
  const shade=[.43,.16,.012,.04,.25,.46];
  m.bind=q=>{anchors.push(source.get(q)![0]);return 0;};
  m.finishMask=q=>{
    const k=source.get(q)![1];
    return [0,shade[k],k===2?.235:.081,.16];
  };
  const position=(i:number)=>new Vector3().fromBufferAttribute(p,i);
  function lay(path:number[],width:number){
    let rows:Vector3[][]=[];
    function flush(){
      if(rows.length>2)m.grid(rows,'#ffffff',false);
      rows=[];
    }
    for(let j=0;j<path.length;j++){
      const i=path[j],q=position(i);
      const prior=position(path[Math.max(0,j-1)]),next=position(path[Math.min(path.length-1,j+1)]);
      // A mirrored atlas can assign the same side vertex two UVs.
      // Split there rather than sampling across the other print half.
      if(j&&Math.abs(uv.getX(i)-uv.getX(path[j-1]))>.2)flush();
      if(tailoring.getX(i)>.4||prior.distanceToSquared(q)>2.56||next.distanceToSquared(q)>2.56){
        flush();continue;
      }
      const normal=new Vector3().fromBufferAttribute(n,i).normalize();
      const across=next.sub(prior).cross(normal);
      if(across.lengthSq()<.00001)continue;
      across.normalize();
      rows.push(roll.map(([side,lift],k)=>{
        const point=q.clone().addScaledVector(across,width*side).addScaledVector(normal,width*lift);
        source.set(point,[i,k]);
        return point;
      }));
    }
    flush();
  }
  for(const {name,start,width:w,height:h} of cuts){
    const at=(x:number,y:number)=>{
      const last=x===w;
      const offset=start+6*(Math.min(y,h-1)*w+Math.min(x,w-1));
      return index.getX(offset+(y===h?(last?2:5):last?1:0));
    };
    const row=(y:number,a:number,b:number,r:number)=>
      lay(Array.from({length:b-a+1},(_,j)=>at(j+a,y)),r*weight);
    const col=(x:number,a:number,b:number,r:number)=>
      lay(Array.from({length:b-a+1},(_,j)=>at(x,j+a)),r*weight);
    if(name==='hem'){
      // Stop short of the open vent and gusset.
      if(!/^(sami|nico|yori|kitt|jun|mei|odette|brick|slim|chief|cruz|ember|goro|kenji|toshi|riggs|zola|dash|landlord|della|paz|buzzer|super|fader)$/.test(id)){
        for(const x of [3,37]){
          row(2,x,x+24,.118);
          row(3,x,x+24,.046);
        }
      }
      if(!suit&&!flat)for(const x of [25,39])col(x,4,h-3,.078);
    }else if(name==='rib'){
      row(2,0,w,.061);
      row(h-2,0,w,.064);
    }else if(name==='shell'){
      for(const x of [10,54,74,118])col(x,5,58,jacket?.125:.083);
      if(!flat){
        row(55,75,117,.107);
        if(work||jacket)row(53,75,117,.05);
      }
    }else if(name.endsWith('strap')){
      const x=name==='left strap'?w:0;
      col(x,0,h,.134);
      col(x===0?2:w-2,0,h,.052);
    }else{
      const edge=name.endsWith('reverse')?0:w,dir=edge===0?1:-1;
      if(name.startsWith('body')){
        col(edge+dir*5,3,h,.094);
        if(jacket||work)col(edge+dir*6,3,h,.05);
      }else if(name.startsWith('bib')){
        col(edge+dir*5,0,h,.094);
        if(jacket||work)col(edge+dir*6,0,h,.05);
        if(name.includes('rear')&&!flat)row(14,0,w,.097);
      }else if(name.startsWith('shoulder')){
        col(edge+dir*5,0,h,.094);
        col(edge+dir*2,0,h,.059);
      }
    }
  }
  if(!anchors.length)return;
  const tape=m.finish(),a=tape.attributes;
  for(let j=0;j<anchors.length;j++){
    const i=anchors[j];
    a.color.setXYZ(j,color.getX(i),color.getY(i),color.getZ(i));
    a.uv.setXY(j,uv.getX(i),uv.getY(i));
    // The last two weights include secondary cloth motion.
    for(const attr of [skinIndex,skinWeight]){
      const dest=attr===skinIndex?a.skinIndex:a.skinWeight;
      dest.setXYZW(j,attr.getX(i),attr.getY(i),attr.getZ(i),attr.getW(i));
    }
  }
  // One draw and one contour, without a second JS copy of the whole kit.
  for(const [key,attr] of Object.entries(a)){
    const original=g.attributes[key];
    const Type=key==='skinIndex'?Uint16Array:Float32Array;
    const data=new Type(original.array.length+attr.array.length);
    data.set(original.array);
    data.set(attr.array,original.array.length);
    g.setAttribute(key,new BufferAttribute(data,original.itemSize));
  }
  const Type=p.count+anchors.length>=65535?Uint32Array:Uint16Array;
  const triangles=new Type(index.count+tape.index!.count);
  triangles.set(index.array);
  for(let i=0;i<tape.index!.count;i++)triangles[index.count+i]=p.count+tape.index!.getX(i);
  g.setIndex(new BufferAttribute(triangles,1));
  tape.dispose();
  g.boundingBox=g.boundingSphere=null;
}
