import type { Vector3 } from 'three';
import { pattern } from './fabric';
import { bell, blend, Joint, legJoint, mix, sculpt, smooth, tau, v, type Tailor } from './mesh';
import { chalk, isPro, sides, tint, type Body, type Colors, type Side } from './roster';
import { piping, station } from './trim';
import { equipment, shortsDye } from './wardrobe';

const arc=Math.PI/2;
const steps=(n:number,fn:(u:number)=>Vector3)=>Array.from({length:n+1},(_,i)=>fn(i/n));
const sheet=(h:number,w:number,fn:(t:number,u:number)=>Vector3)=>
  Array.from({length:h+1},(_,j)=>steps(w,u=>fn(j/h,u)));
const tube=(h:number,fn:(t:number,a:number)=>Vector3,n=112)=>
  Array.from({length:h+1},(_,j)=>Array.from({length:n},(_,i)=>fn(j/h,tau*i/n-arc)));

// Let the belt ride on the pelvis. The folds pick up the spine, the yoke
// follows the clavicles and the last few rings of the throat turn with the head.
const bind=(p:Vector3)=>p.y<65.5?blend(Joint.Hip,Joint.Spine,p.y,64,1.5):
  p.y<79.3?blend(Joint.Spine,Joint.Chest,p.y,69,3.5):blend(Joint.Chest,Joint.Neck,p.y,82.2,2.9);
const beltLow=59.64,beltTop=61.68;

export function mensUniform(m:Tailor,b:Body,c:Colors) {
  const kit=(b.outfit??equipment(b.id))!;
  const shorts=shortsDye(c,kit);
  const varsity=c.signature&&b.id==='teo',windbreaker=c.signature&&b.id==='rio';
  const hood=c.signature&&b.id==='bo',track=c.signature&&b.id==='kenzo';
  const open=varsity||windbreaker,street=open||hood||track;
  const sleeve=b.shortSleeve?kit.sleeveColor:undefined;
  const trim=c.signature?kit.neck??c.secondary:c.secondary;
  const light=c.signature?kit.piping??chalk:c.print;
  const pro=isPro(b.id),wideArmhole=b.id==='malik';
  const width=b.shoulder,scale=b.hip/5,neck=1+(b.build-1)*.53+(b.power?.045:0);
  // The rib cage and trapezius are measured independently of the hip.
  // The extremity of the clavicle sits *inside* the moving upper arm.
  const rows=sculpt([
    [59.4,7.99*scale,5.39*scale,-.3],[61.75,7.59*scale,5.07*scale,-.19],
    [64.8,7.48*scale,4.96*scale,-.12],[67.7,.755*width,5.18*scale,-.04],
    [71.2,.824*width,5.48*scale,.09],[74.7,.89*width,5.75*scale,.21],
    [76.8,.931*width,5.62*scale,.16],[78.38,.942*width,5.15*scale,.03],
    [79.43,.89*width,4.66*scale,-.09],[80.18,.762*width,4.01*scale,-.13],
    [81.18,.517*width,3.39*neck,-.19],[82.27,3.28*neck,2.87*neck,-.16],
    [83.72,2.49*neck,2.58*neck,.02],[85.7,2.38*neck,2.63*neck,.28],
    [88.97,2.58*neck,2.78*neck,.54]
  ],.33);
  function anatomy(y:number,a:number,d:number) {
    const p=station(rows,y,a,d);
    const x=Math.abs(p.x),f=Math.cos(a),front=Math.max(f,0);
    // A flatter centre, two shallow pectoral planes, a break on the
    // clavicle and a pair of tapering neck tendons under the jaw.
    p.z+=front*(.32*bell(y-75,3.85)*bell(x-.42*width,3.41)
      +.139*bell(y-79.48-.066*x,.39)*bell(x-3.55,2.9)
      +.14*bell(x-1.23-.18*(y-82),.5)*bell(y-82.48,2.27));
    p.z-=Math.max(-f,0)*.28*bell(y-76,4.74)*bell(x-.46*width,2.61);
    if(b.id==='malik'){
      // Fuller pec and upper back planes. Both return to zero on the
      // armhole and clavicle, leaving the original shoulder span intact.
      const upper=smooth((80.6-y)/3.8);
      if(f>0){
        // Carry the pec plane down into the ribs without a second
        // lateral ridge under the arm. Fade well above the belt.
        const chest=smooth((y-65.94)/9.42)*upper;
        p.z+=.86*chest*Math.max(0,(f-.55)/.45)**1.68;
      }else{
        const back=bell(y-75.53,4.48)*(.63+.31*bell(x-.37*width,3.66));
        p.z+=upper*smooth((y-66.2)/4.4)*f*smooth((-f-.55)/.32)*back;
      }
      p.x+=.39*Math.sin(a)*smooth((y-65.93)/4.21)*smooth((72.97-y)/2.85);
    }
    return p;
  }
  const waist=(y:number,a:number,d:number)=>{
    const p=station(rows,y,a,d);
    p.y+=.13*Math.cos(3*a)-.16*Math.sin(a);
    return p;
  };
  const seat=(a:number)=>waist(beltTop+.08,a,.22);
  const crew=(a:number)=>82.41-2.7*Math.max(0,Math.cos(a))**3;
  const under=(t:number,a:number)=>{
    const y=mix(open?beltTop+.08:70.97,crew(a),t);
    const roll=open?.23*bell(y-63.54+.7*Math.sin(3*a),.58)+
      .17*bell(y-65.37+2.4*Math.sin(a),.42):0;
    const p=anatomy(y,a,.099+roll);
    return open&&t<.055?p.lerp(seat(a),1-smooth(t/.055)):p;
  };
  m.bind=bind;
  m.panel('torso');
  m.finishMask=p=>[1,.095*bell(p.y-85.1,1.16)+.24*bell(p.y-74.26,2.71)*smooth((Math.abs(p.x)-5)/3),.018,.66];
  // On a covered arm the base of the throat ends inside the crew neck.
  // A lift cannot uncover a second skin-coloured strip below the knit.
  m.grid(tube(47,(t,a)=>{
    const y=mix(sleeve?crew(a)-.79:wideArmhole?68.48:71.14,88.97,t);
    return anatomy(y,a,-.045);
  }),b.skin);
  if(sleeve){
    m.finishMask=[0,.046,.052,.47];
    const shirt=windbreaker?'#FAF6FB':varsity?'#FAE9D7':sleeve;
    // The tee changes into sleeve knit under the outer placket, never
    // at the moving shoulder. There is only one surface at the neckline.
    m.grid(tube(open?58:34,under),a=>open&&Math.cos(a-arc)>.69?shirt:sleeve);
    const edge=steps(96,u=>under(1,u*tau));
    m.cord(edge,.123,tint(shirt,'#191527',.15),7);
  }

  // Work from each underarm up to the crest in front and back. The
  // opening and neckline are boundaries of the same cloth. Its angular UV
  // follows the changing width of the yoke all the way across the shoulder.
  const hem=street?60.17:beltTop+.08;
  const low=wideArmhole?70.35:72.97,columns=32,inner=open?0:9;
  // Drop the side seam and cut a wider arc below the deltoid. Keep the
  // neckline fixed so that the shoulder strap still carries the jersey.
  const facing=(r:boolean,u:number)=>{
    const a=street?1.106:.996;
    return wideArmhole?a-(r?.359:.343)*Math.max(0,(u*columns-inner)/(columns-inner)):a;
  };
  const opening=(y:number)=>open?
    .225+.275*smooth((76.86-y)/15.36)+.047*bell(y-78.43,1.63)+
    (windbreaker?.099+.056*Math.sin(.33*y):0):0;
  const high=(r:boolean,u:number)=>{
    const f=inner/columns;
    if(open)return mix(r?79.48:78.64,r?77.77:76.95,u);
    const centre=r?79.48:track?79.36:hood?77.9:76.52;
    const top=r?79.87:79.3;
    return u<=f?mix(centre,top,r?(u/f)**2:u/f):mix(top,r?77.75:77.05,(u-f)/(1-f));
  };
  const height=(u:number)=>mix(82.13,wideArmhole?81.13:street?80.02:79.87,u);
  const fabric=pattern('vest');
  const labels=new WeakMap<Vector3,number>();
  const point=(s:Side,r:boolean,y:number,q:number,lift=0)=>{
    const a=s*(r?Math.PI-q:q);
    const f=Math.cos(a);
    const gather=bell(y-hem-2.56+.46*Math.sin(3*a)-.19*Math.cos(5*a),.66);
    const roll=bell(y-hem-1.05+.14*Math.sin(4*a),.52);
    const tension=bell(y-hem-4.76-2.38*Math.sin(a),.52)*Math.max(0,f);
    const loose=street?.42:.13;
    const ease=loose*bell(y-67,6.8)+.35*gather+.28*roll+.16*tension+
      .111*Math.sin(5*a+.46*y)*bell(y-65.27,3.17);
    const p=anatomy(y,a,.32+ease+lift);
    if(!street&&y<hem+1.1)p.lerp(seat(a),1-smooth((y-hem)/1.1));
    // Both halves must select the same moving fold at the back seam.
    if(q===0)p.x=0;
    labels.set(p,r?.75-s*q/tau:.25+s*q/tau);
    return p;
  };
  const bottom=(s:Side,r:boolean,t:number,u:number)=>{
    const y=mix(hem,low,t),a=mix(r?0:opening(y),arc,u);
    return point(s,r,y,a);
  };
  const bib=(s:Side,r:boolean,t:number,u:number)=>{
    const f=1-Math.cos(arc*t);
    // Every column climbs the same arc on the deeper opening. A lagging
    // side column would fold the panel back under the arm.
    const y=mix(low,high(r,u),wideArmhole?mix(t,f,.82):mix(t,f,u**5));
    const a=mix(arc,facing(r,u),Math.sin(t*arc));
    return point(s,r,y,mix(r?0:opening(y),a,u));
  };
  const cap=(s:Side,r:boolean,t:number,u:number)=>{
    const f=(inner+(columns-inner)*u)/columns;
    const y0=high(r,f),a0=mix(r?0:opening(y0),facing(r,f),f);
    const y=mix(y0,height(u),Math.sin(arc*t));
    const wrap=1-Math.cos(arc*t);
    // Keep the exposed facing over the clavicle as the shoulder turns.
    const curve=wideArmhole?wrap**(1+.72*u):wrap;
    return point(s,r,y,mix(a0,arc,curve),.079*Math.sin(arc*t));
  };
  m.panel('vest');
  m.print=(p,n,_,t)=>fabric(p,n,labels.get(p)!,t);
  m.finishMask=p=>[0,.089*bell(p.y-hem-.26,.81),.086,.76];
  for(const s of sides)for(const r of [false,true]){
    const grid=(h:number,w:number,fn:typeof bottom)=>
      m.grid(sheet(h,w,(t,u)=>fn(s,r,t,(s<0)!==r?1-u:u)),c.primary,false,false,
        (fn===bottom?'body':fn===bib?'bib':'shoulder')+(r?' rear':' front')+((s<0)!==r?' reverse':''));
    grid(33,columns,bottom);
    grid(17,columns,bib);
    grid(19,columns-inner,cap);
  }
  m.print=undefined;
  m.finishMask=[0,.024,.076,.46];
  // Continuous facing follows the actual cut. A shirt has a V, a street
  // jacket has two free front edges, and its facing rises to a knit stand.
  const around=(s:Side,r:boolean)=>[
    ...steps(19,t=>cap(s,r,1-t,0)).slice(0,-1),
    ...(inner?steps(inner,t=>bib(s,r,1,(1-t)*inner/columns)):[cap(s,r,0,0)])
  ];
  const collar=[...around(1,false).reverse().slice(0,-1),...around(1,true).slice(0,-1),
    ...around(-1,true).reverse().slice(0,-1),...around(-1,false)];
  if(street&&!hood) {
    const web=windbreaker?c.secondary:c.primary;
    const bands=varsity?[web,light,web,light,web]:[c.deep,web,web,web,c.fold];
    const crest=collar.map(p=>{
      const near=Math.max(0,p.z)/5.83;
      const q=p.clone();
      q.y+=track?2.43:1.83-.59*near;
      q.x*=windbreaker?1.41:1.073;
      q.z*=windbreaker?1.2:.97;
      return q;
    });
    m.grid(Array.from({length:bands.length+1},(_,j)=>collar.map((p,i)=>p.clone().lerp(crest[i],j/bands.length))),
      (_,j)=>bands[j],false);
    m.cord(crest,.104,track?c.fold:web,7);
  }else if(!hood){
    m.cord(collar,.221,trim,9);
    if(pro||(c.signature&&light!==trim)){
      const lip=collar.map(p=>p.clone().add(v(.01*p.x,.157,.025*p.z)));
      m.cord(lip,pro?.121:.094,pro?(c.signature?c.secondary:c.print):b.id==='kai'?c.secondary:b.id==='zane'?chalk:light,7);
    }
  }
  if(wideArmhole||pro){
    m.finishMask=[0,.023,.046,.16];
    // Sew the facing to the same vertices as the opening. Both take
    // their skin weights from the rib cage and clavicle.
    for(const s of sides){
      const half=(r:boolean)=>[
        ...steps(17,t=>bib(s,r,t,1)).slice(0,-1),
        ...steps(19,t=>cap(s,r,t,1))
      ];
      const edge=[...half(false).slice(0,-1),...half(true).reverse()];
      m.cord(edge,pro?.274:c.signature?.235:.15,pro||c.signature?trim:c.fold,9);
      if(pro){
        const line=edge.map(p=>p.clone().add(v(-s*.24,.092,.024*p.z)));
        m.cord(line,.092,c.signature?c.secondary:c.print,7);
      }
    }
  }
  if(street){
    const rib=windbreaker?c.secondary:c.primary;
    const shades=varsity?[c.deep,rib,light,rib,light,rib,c.deep]:[c.deep,rib,rib,rib,rib,rib,c.fold];
    for(const s of sides)for(const r of [false,true]){
      m.grid(sheet(7,32,(t,u)=>{
        const p=bottom(s,r,t*.128,(s<0)!==r?1-u:u);
        const bulge=.025+.008*Math.sin(20*Math.PI*u)+.044*Math.sin(Math.PI*t);
        return p.multiply(v(1+bulge,1,1+bulge));
      }),(_,j)=>shades[j],false);
    }
  }
  const onFront=(s:Side,y:number,q:number,raise=.12)=>point(s,false,y,q,raise);
  if(open||track){
    const stop=high(false,0);
    for(const s of sides){
      // Turn the tape into the shirt at both edges. Buttons sit on the
      // facing itself and bend on the same spine and moving hem weights.
      const tape=(t:number,u:number)=>{
        const y=mix(hem,stop,t);
        return onFront(s,y,opening(y)+u*(open?.089:.026),.05+.063*Math.sin(2.92*u));
      };
      const teeth=track?light:windbreaker?'#FAF6FB':c.fold;
      const strip=[teeth,teeth,c.deep,c.fold,c.primary,c.fold];
      m.grid(sheet(53,6,(t,u)=>tape(t,s>0?u:1-u)),
        (a)=>strip[s>0?Math.floor(a*7/tau):5-Math.floor(a*7/tau)],false);
      if(varsity){
        for(let i=0;i<6;i++){
          const p=tape(.073+.174*i,.57);
          const r=s<0?.217:.176;
          m.grid(tube(3,(t,a)=>{
            const radius=r*mix(1,.06,t);
            return p.clone().add(v(radius*Math.sin(a),radius*Math.cos(a),.091+.132*t));
          },12),(_,j)=>j===0?c.deep:j===1||s<0?light:c.shadow,true,true);
        }
      }
      const welt=varsity||track?light:c.fold;
      m.grid(sheet(16,5,(t,u)=>{
        const q=mix(1.116,.69,t)+.052*(s>0?u:1-u);
        return onFront(s,mix(63.07,67.47,t)+.34*u*s,q,.108+.164*Math.sin(Math.PI*u));
      }),(_,j)=>j===0||j===15?c.deep:welt,false);
    }
    if(track){
      const p=onFront(1,stop,0,.11);
      m.cord([p,p.clone().add(v(0,2.38,-.15))],.119,light,8);
    }
  }
  if(hood){
    // The muff bows out off the belly. Both hand openings disappear
    // under raised welts instead of a separate floating pouch.
    const pocket=(t:number,u:number)=>onFront(1,63.32+4.19*t+.28*(u*2-1)**2,
      (u*2-1)*mix(.849,.532,t),.126+.214*Math.sin(t*Math.PI));
    m.grid(sheet(14,36,pocket),(_,j)=>j===0||j===13?c.shadow:c.fold,false);
    for(const s of sides)m.cord(steps(17,t=>pocket(t,s>0?1:0)),.162,c.shadow,7);
    boHood(m,c,light,scale,onFront);
  }

  m.bind=Joint.Hip;
  m.panel('belt');
  m.print=pattern('belt');
  m.finishMask=[0,.062,.053,.74];
  m.grid(tube(9,(t,a)=>waist(mix(beltLow,beltTop,t),a,.237+.116*Math.sin(Math.PI*t))),shorts.primary,true,false,'rib');
  m.print=undefined;
  for(const y of [beltLow,beltTop]){
    m.grid(tube(3,(t,a)=>waist(y+.16*(t-.5),a,.22+.157*Math.sin(t*Math.PI))),
      (_,j)=>j===1?shorts.fold:shorts.deep);
  }
  if(c.signature&&(b.id==='ari'||windbreaker)){
    m.panel('drawstring');
    m.finishMask=[0,.025,.062,.48];
    for(const s of sides){
      const end=v(s*.78,s<0?54.24:55.13,6.66*scale);
      const path=[waist(61.03,.031*s,.44),v(.39*s,59.49,5.97*scale),v(.63*s,57.71,6.34*scale),end];
      piping(m,path,light,.122,5,7);
      m.cord([end,end.clone().add(v(.016*s,-.46,0))],.155,shorts.deep,7);
    }
  }
  return trunks(m,b,shorts,c.signature?kit.hem??chalk:c.print,!!kit.trousers,kit.trunksHem);
}

// A single loop from the overlapped V to the bag on Bo's back. Each
// station gives the half-width, then y / depth at sternum, shoulder and
// nape. The two buried edges turn into the shirt without pinching to a tip.
function boHood(m:Tailor,c:Colors,light:string,scale:number,front:(s:Side,y:number,q:number,raise:number)=>Vector3) {
  const section=[
    [5.12,78.42,5.25,80.14,74.08,4.91],
    [7.57,77.58,5.74,79.92,70.13,5.64],
    [8.36,77.34,6.03,80.24,69.92,6.59],
    [8.43,77.39,6.18,80.66,71.34,7.38],
    [8.24,77.47,6.22,81.14,74.76,8.04],
    [7.94,77.68,6.07,81.38,76.28,7.94],
    [7.69,77.81,6.24,81.5,77.36,8.23],
    [7.17,78.17,6.34,82.48,78.93,7.93],
    [6.64,78.49,6.29,83.31,80.72,6.89],
    [5.97,78.71,6.12,83.72,81.67,6.14],
    [5.28,78.74,5.91,83.69,82.05,5.42],
    [4.3,78.61,5.66,83.37,82.12,4.36],
    [3.62,78.53,5.26,82.43,81.96,3.54],
    [3.27,78.57,5.02,81.06,80.44,2.65],
  ];
  function fold(i:number,a:number){
    const [w,y0,d0,y1,y2,d2]=section[i];
    const x=Math.sin(a),z=Math.cos(a),back=Math.max(-z,0);
    const lapel=z>0?(1-Math.abs(x))**1.22:0;
    const drape=bell(i-5,1.42);
    const rise=.24*x+.38*Math.sin(4*a)*drape-.63*bell(x+.37,.43)*back;
    return v(x*w*scale+lapel*.85*Math.tanh(i-6),mix(mix(y1,y0,lapel),y2,back**1.73)+rise,
      z*scale*(z>0?d0:d2+.45*drape*Math.sin(5*a)));
  }
  m.panel('hood');
  m.bind=Joint.Chest;
  m.finishMask=[0,.087,.044,.52];
  m.grid(section.map((_,j)=>steps(112,u=>fold(j,u*tau)).slice(0,-1)),
    (_,i)=>i>=10?c.deep:i===9?c.shine:i===5?c.shadow:i<2?c.fold:c.primary);
  for(const s of sides){
    const crease=steps(36,t=>fold(6,s*mix(.13,2.92,t)));
    m.cord(crease,crease.map((_,i)=>.031+.094*Math.sin(Math.PI*i/36)),c.fold,7);
    const eye=fold(7,s*.366);
    eye.z+=.065;
    m.finishMask=[0,.018,.07,.42];
    const rim=steps(16,t=>eye.clone().add(v(.326*Math.sin(t*tau),.264*Math.cos(t*tau),0)));
    m.cord(rim,.092,c.deep,7);
    m.cord(rim.map(p=>p.add(v(0,0,.077))),.062,light,7);
    const end=s<0?74.07:73.41;
    const tie=steps(27,t=>{
      const p=front(s,mix(eye.y,end,t),.194+.043*t+.026*Math.sin(t*Math.PI),.51);
      p.x=mix(eye.x,p.x,smooth(t/.68));
      p.z=mix(eye.z,p.z,smooth(t/.59));
      return p;
    });
    m.cord(tie,tie.map((_,i)=>i===23||i===24?.264:.163),light,9);
    m.cord(tie.slice(-2),.166,c.shadow,8);
  }
}

// The interior lining meets the existing thigh cut above 47.58. The free
// hem can hang lower along the femur without moving that edge, the knee,
// or the exact leg / cloth weights carried into the bridge by athleteKit.
export function trunks(m:Tailor,b:Body,c:Colors,trim:string,trousers:boolean,hemY?:number) {
  const lining=new Map<number,Vector3[]>();
  const front:Vector3[][]=[],back:Vector3[][]=[];
  const long=b.id==='teo'||b.id==='rio'||b.id==='malik';
  const hem=hemY??(trousers?48.43:long?38.83:41.87);
  const fork=50.66,top=beltLow+.45,scale=b.hip/5;
  const weight=(p:Vector3,s:Side)=>{
    const tuck=smooth((p.y-fork)/3.37)*smooth((3.7-Math.abs(p.x))/3.31);
    return blend(legJoint(s),Joint.Hip,p.y+6.09*tuck,54.5,4.67);
  };
  m.panel('shorts');
  for(const s of sides){
    m.bind=p=>weight(p,s);
    const smoothTop=(y:number)=>smooth((y-fork)/(top-fork));
    function leg(y:number,u:number) {
      const a=-s*arc+u*tau,z=Math.cos(a),out=s*Math.sin(a);
      const f=smooth((y-fork)/4.28),up=smoothTop(y);
      const lower=1-smooth((y-hem)/6.15);
      const across=s>0?u:1-u;
      const sweep=1-smooth((y-hem)/2.04);
      const ease=trousers?-.052:.073;
      const radial=.17*bell(y-53.16+1.22*z-.48*out,.6)+
        .112*Math.sin(a*5+.31*y)*bell(y-52,3.13)+
        lower*(.121*Math.sin(a*6+.18*y)+.18*bell(out-.49,.28)*z);
      // Side clearance is largest at the top of the mobile fold, where
      // the flare can swing inwards while the upper thigh stays planted.
      const side=trousers?0:.33*scale*bell(y-47.04,3.44)*smooth((out-.42)/.48);
      const radius=b.hip*(.989+ease*lower)+side;
      const x=s*b.hip+(radius+radial)*Math.sin(a);
      const d=mix(trousers?5.37:5.42*scale,5.96*scale,1-lower);
      const w=mix(9.86,7.99,up)*scale,h=mix(6.32,5.34,up)*scale;
      const p=v(mix(x,s*w*Math.sin(Math.PI*across),f)+radial*f*.14*Math.sin(a),y,
        mix(.24+z*d,h*Math.cos(Math.PI*across)-.31,f)+radial*z);
      // The loaded quadriceps rises just outside the centre of the front
      // panel. Give the cloth ease along that plane, tapering into the
      // sides before the inner seam. Keep the thigh and lining untouched.
      if(!trousers){
        const centre=.58*bell(y-43.5,3.83);
        const outside=.62*bell(out-.61,.39)*bell(y-45.21,5.16);
        p.z+=scale*(centre+outside)*smooth(z/.91);
        p.y+=lower*(.42*out-.23*Math.cos(2*a+.61)+.114*Math.sin(4*a))
          +.76*sweep*bell(out-.99,.068);
      }
      // Both vertices along the closed inside fold meet at the fork.
      // Above it they diverge to become the front and rear of the seat.
      if(u===0||u===1)p.x=s*.042;
      return p;
    }
    const lower=Math.ceil((fork-hem)/.43),upper=24;
    const cut=Array.from({length:lower+upper+1},(_,j)=>{
      const y=j<lower?mix(hem,fork,j/lower):mix(fork,top,(j-lower)/upper);
      const row=steps(64,u=>leg(y,u));
      if(j>=lower){
        const k=s>0?1:0;
        (front[j-lower]??=[])[k]=row[s>0?0:64];
        (back[j-lower]??=[])[k]=row[s>0?64:0];
      }
      return row;
    });
    m.finishMask=p=>[0,.086*bell(p.y-top,.77)+.166*bell(p.x,1.43),.087,.82];
    const dye=pattern('shorts',s<0);
    // Register the full thigh motif on both the long and short cuts.
    m.print=(p,n,u,t)=>dye(v(p.x,mix(49.67,60.04,(p.y-hem)/(top-hem)),p.z),n,u,t);
    m.grid(cut,c.primary,false,false,'hem');
    m.print=undefined;
    const edge=Array.from({length:64},(_,i)=>{
      const a=-s*arc+i*tau/64;
      return v(s*b.hip+b.hip*(trousers?.911:.926)*Math.sin(a),48.17,
        .24+(trousers?5.29:5.22*scale)*Math.cos(a));
    });
    lining.set(s,edge);
    m.finishMask=[0,.056,.035,.48];
    const border=cut[0].slice(0,-1);
    if(trousers){
      m.grid([edge,border],c.primary);
    }else{
      // The dark return faces inward. The binding and the first printed
      // row share the exact outline, including the raised side vent.
      const roll=(dy:number,offset:number)=>border.map((p,i)=>{
        const a=-s*arc+i*tau/64;
        return p.clone().add(v(offset*Math.sin(a),dy,offset*Math.cos(a)));
      });
      const rings=[edge,roll(-.38,-.23),roll(-.56,-.044),roll(-.54,.079),roll(-.12,.076),border];
      const shades=[c.deep,c.shadow,trim,trim,c.seam];
      m.grid(rings,(_,j)=>shades[j]);
    }
  }
  m.panel('inset');
  m.bind=p=>weight(p,p.x<0?-1:1);
  m.finishMask=[0,.23,.014,.07];
  m.grid([...back.reverse(),...front.slice(1)],c.fold,false);
  return lining;
}
