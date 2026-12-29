import type { BufferGeometry } from 'three';
import type { athleteKit } from './kit';
import { armJoint, digitIndex, elbowY, kneeY, legJoint, shoulderY, smooth, wristY } from './mesh';
import { isPro } from './roster';

type Kit = ReturnType<typeof athleteKit>;
const bell=(u:number)=>Math.exp(-u*u);

// Work from the final, dressed bind surface. A short edge falling away
// from the tangent marks a rolled lip. One rising toward the normal marks
// the valley underneath. Keep broad body curvature out of both masks.
function relief(g:BufferGeometry,body:boolean){
  const {position:p,normal:n,tailoring:f,color:c}=g.attributes;
  if(!g.index||!f||!n||!c)return;
  const index=g.index.array;
  const ridges=new Float32Array(p.count),valleys=new Float32Array(p.count);
  function sample(a:number,b:number){
    const x=p.getX(b)-p.getX(a),y=p.getY(b)-p.getY(a),z=p.getZ(b)-p.getZ(a);
    const d2=x*x+y*y+z*z;
    if(d2<.0001||d2>1.96)return;
    const bend=(x*(n.getX(a)-n.getX(b))+y*(n.getY(a)-n.getY(b))
      +z*(n.getZ(a)-n.getZ(b)))/Math.sqrt(d2);
    const depth=smooth((Math.abs(bend)-.18-.24*d2)/.69);
    const bank=bend>0?valleys:ridges;
    if(depth>bank[a])bank[a]=depth;
    if(depth>bank[b])bank[b]=depth;
  }
  for(let j=0;j<index.length;j+=3){
    const a=index[j],b=index[j+1],c=index[j+2];
    sample(a,b);sample(b,c);sample(c,a);
  }
  for(let i=0;i<p.count;i++){
    const skin=f.getX(i);
    // Limit the effect on polished hardware and avoid painting a
    // secondary highlight on the underlying skin of a cutout.
    const amount=(body?.55*skin:1-skin)*(1-smooth((f.getZ(i)-.18)/.21));
    const recess=amount*valleys[i],roll=amount*ridges[i]*(1-valleys[i]);
    const light=1+.145*roll-.135*recess;
    c.setXYZ(i,c.getX(i)*light,c.getY(i)*light,c.getZ(i)*light);
    f.setY(i,f.getY(i)+.119*recess);
    f.setZ(i,f.getZ(i)+.094*roll);
  }
}

// Taper the planes along the muscles rather than around a horizontal
// joint ring. Only the existing pigment and material channels change.
function anatomy({skin,profile,drive}:Kit){
  const {position:p,normal:n,tailoring:f,color:c,skinIndex:bones}=skin.geometry.attributes;
  const strength=profile.power?1.23:profile.mens?1.04:.81;
  const pro=isPro(profile.id);
  for(let i=0;i<p.count;i++){
    if(f.getX(i)<.95)continue;
    const x=p.getX(i),y=p.getY(i),s=x<0?-1:1;
    const outer=s*n.getX(i),front=n.getZ(i);
    const bone=drive[bones.getX(i)],arm=armJoint(s);
    let high=0,shade=0,flush=0;
    if(bone===arm+2||bone===arm+3||bone>=digitIndex(-1,0)){
      // Knuckles and webbing. Keep the palm flatter and the pads warmer.
      const down=wristY-y;
      const arch=bell((down-4.08+.18*outer)/.63);
      high=arch*Math.max(0,-front);
      flush=.73*arch+.61*smooth((down-5.77)/1.8);
      shade=.53*bell((down-3.16)/.43)*Math.max(0,front);
    }else if(bone===arm||bone===arm+1){
      const t=y-elbowY;
      const ridge=outer-.23-.067*(t+4);
      high=bell(ridge*2.64)*bell((t+5)/3.96)*Math.max(0,front);
      shade=bell((ridge+.49)*3.2)*bell((t+2.89)/2.81)*Math.max(0,front);
      shade+=.86*bell((t-.93*outer)/.77)*Math.max(0,front);
      flush=bell(t/2.42)*Math.max(0,-front);
      if(pro){
        // The deltoid narrows toward its insertion. The biceps peaks
        // higher than the lateral triceps, leaving a shallow diagonal.
        const cap=y-shoulderY+4.6+1.7*outer;
        const split=front-.37+.065*(t-5);
        high+=1.42*bell((cap-3)/2.35)*Math.max(0,outer+.32*front)
          +1.5*bell((t-5.5)/3.1)*Math.max(0,front)
          +.95*bell((t-4.1)/2.55)*Math.max(0,-front);
        shade+=2.05*bell(cap/1.32)*smooth(outer+.48)
          +2.3*bell(split*3.3)*bell((t-5.2)/3.55)*Math.max(0,outer);
        high*=1.28;
        shade*=1.28;
      }
    }else if(y>14&&y<40){
      const t=y-kneeY;
      const split=outer+.14-.086*(t+6);
      high=bell(split*3.1)*bell((t+8)/5.1)*Math.max(0,front);
      shade=bell((split+.42)*3.65)*bell((t+6.8)/4.27)*Math.max(0,front);
      flush=bell(t/2.12)*Math.max(0,front);
      if(pro&&(bone===legJoint(s)||bone===legJoint(s)+1)){
        // Inner quad descends toward the knee. Pick up the outside
        // of the calf with a softer, longer transition to the shin.
        const quad=outer+.38-.092*(t-3);
        const facing=Math.max(0,front);
        high+=1.4*bell((t-4.5)/2.85)*facing*bell((quad-.48)*2.1)
          +.95*bell((t+9)/4.6)*Math.max(0,outer);
        shade+=1.85*bell((t-3.7)/2.47)*facing*bell(quad*3.5)
          +1.2*bell((t+9)/4.2)*Math.max(0,outer)*bell((front-.46)*3.6);
        high*=1.45;
        shade*=1.45;
      }
    }else continue;
    const light=1+strength*(.097*high-.085*shade);
    c.setXYZ(i,c.getX(i)*(light+.035*flush),c.getY(i)*(light-.071*flush),c.getZ(i)*(light-.057*flush));
    f.setY(i,f.getY(i)+.064*shade*strength);
    f.setZ(i,f.getZ(i)+.055*high);
  }
}

export function finishSurfaces(kit:Kit){
  anatomy(kit);
  relief(kit.skin.geometry,true);
  for(const [name,part] of kit.garments){
    if(/ \/ (vest|collar|zip|belt|shorts|arm|cuff|sock|hood|strap|loops|drawstring)( \d+)?$/.test(name))
      relief(part.geometry,false);
  }
}
