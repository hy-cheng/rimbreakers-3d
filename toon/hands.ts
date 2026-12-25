// CC0 MakeHuman/MPFB hand topology fitted offline to the exact wrist bind.
// Inputs and verification are in Art/Motion/FlowReview/ToonLive/BaseResearch.
import hand from './hand.json';
import {Tailor,armJoint,digitIndex,fingerPath,wristY} from './mesh';
import type {Body,Side} from './roster';

type Surface = ReturnType<Tailor['finish']>;
type Attribute = ReturnType<Surface['getAttribute']>;
const rgb = (hex:string)=>[1,3,5].map(i=>{
  const x=parseInt(hex.slice(i,i+2),16)/255;
  return x<.04045?x/12.92:Math.pow((x+.055)/1.055,2.4);
});

function replace(g:Surface,key:string,data:number[]){
  const attr=g.getAttribute(key);
  const Buffer=attr.constructor as new (a:number[],size:number)=>Attribute;
  g.setAttribute(key,new Buffer(data,attr.itemSize));
}
export function fittedHand(b:Body,side:Side) {
  const skin=rgb(b.skin),g=new Tailor().finish(),wrist=armJoint(side)+2;
  for(let i=0;i<5;i++)for(const [k,guide] of fingerPath(1,i).entries()){
    if(guide.distanceTo(guide.clone().fromArray(hand.guide[i][k]))>.001)
      throw Error('Changed hand bind. Regenerate hand.json using hands.py');
  }
  const count=hand.positions.length/3;
  const attributes:Record<string,number[]>={position:[],color:[],uv:[],tailoring:[],skinIndex:[],skinWeight:[]};
  const indices:number[]=[];
  const joint=hand.slots.map(offset=>offset<0?wrist:digitIndex(side,0)+offset);
  for(let j=0;j<count;j++){
    const x=hand.positions[3*j],y=hand.positions[3*j+1],z=hand.positions[3*j+2];
    attributes.position.push(side*(b.shoulder+x),y+wristY,z);
    const rose=Math.min(1,Math.max(0,(-y-5.41)*.4));
    attributes.color.push(skin[0],skin[1]*(1-rose*.083),skin[2]*(1-rose*.107));
    attributes.uv.push(0,0);
    attributes.tailoring.push(1,.017,.015,y<-3.8?.46:.64);
    for(let k=j*4;k<j*4+4;k++) {
      attributes.skinIndex.push(joint[hand.joints[k]]);
      attributes.skinWeight.push(hand.weights[k]/65535);
    }
  }
  for(let i=0;i<hand.quads.length;i+=4){
    const [a,b,c,d]=hand.quads.slice(i,i+4);
    if(side===1)indices.push(a,b,c,a,c,d);
    else indices.push(a,c,b,a,d,c);
  }
  for(const [k,data] of Object.entries(attributes))replace(g,k,data);
  g.deleteAttribute('normal');
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
