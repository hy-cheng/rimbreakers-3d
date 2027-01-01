import {Color,type BufferGeometry} from 'three';
import {greenhouse} from '../../../greenhouse/active';
import type {athleteKit} from '../../../toon/kit';
import type {Paint} from '../../../toon/rig';
import {bell,clamp,legJoint,mix,smooth} from '../../../toon/mesh';
import {tint,wears,type Body} from '../../../toon/roster';
import {alignHem,twoSides,waistAt} from '../../panels';
import {pressTrousers} from '../../suit';
import {pattern,is,cream} from './design';
import {sheets,type Panel} from './printing';
import {fitLimbs} from './arms';
import {overskirt} from './skirts';
import {longSeam} from './join';
import {stringer} from './stringer';

export {prints} from './printing';
export {uniform} from './design';

type Kit=ReturnType<typeof athleteKit>;

// The shorter running cut follows the front and back of the thigh. Its
// lining is a curve, unlike the horizontal return on the longer shorts.
function runningSeam(k:Kit){
  const edge=new Set<string>();
  for(const [name,m] of k.garments){
    if(!name.endsWith(' / lining'))continue;
    const p=m.geometry.attributes.position;
    for(let i=0;i<p.count;i++)if(p.getY(i)>47.59)edge.add([p.getX(i),p.getY(i),p.getZ(i)].join());
  }
  return edge;
}

function scallop(x:number,y:number,z:number,b:Body){
  const out=Math.abs(x)/b.hip-1;
  const radius=bell(z-1.21+.34*smooth((y-52)/1.64),2.51);
  return 2.79*radius*smooth((58.39-y)/7.47)*smooth((out-.34)/.46);
}

// Bram's cup wraps over the patella while a much shorter band passes
// behind the joint. Retain one continuous surface at full flexion by
// moving and reweighting the matching edges of both skin bridges too.
function kneeCup(k:Kit,b:Body,strap=false){
  for(const [name,m] of k.garments){
    const pad=name.endsWith(' / tights');
    if(!pad&&!name.endsWith('knee join')&&!name.endsWith('shin join'))continue;
    const g=m.geometry,{position:p,skinWeight:w,skinIndex:bone,tailoring:mask,uv}=g.attributes;
    const s=name.startsWith('Left')?1:-1;
    const femur=k.drive.indexOf(legJoint(s)),shin=k.drive.indexOf(legJoint(s)+1);
    const [width,lo,hi]=sheets.tights;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(y<24.345||y>35.981)continue;
      const dx=s*x-b.hip,a=Math.atan2(dx*1.1,z+.14);
      const face=smooth((Math.cos(a)-.22)/.53),u=3.12*a;
      const h=strap?28.39+(y-30.163)*.19:31.48+(y-30.163)*(1.95+2.36*face)/5.817;
      const lower=smooth((29.61-y)/4.99),upper=smooth((y-32.1)/3.77);
      const taper=1-.137*lower-.094*upper;
      const r=(Math.abs(u/2.81)**2.55+Math.abs((h-31.45)/3.62)**2.55)**(1/2.55);
      const cup=strap?0:smooth((1.14-r)/.19)*face;
      const cushion=4.13+.94*(1-r*r)-.11*bell(r-.84,.083);
      const depth=mix(z*taper+.43*lower,cushion,cup);
      p.setXYZ(i,s*(b.hip+dx*taper),h,depth);
      const bend=smooth((h-28.01)/8.18);
      bone.setXYZW(i,shin,femur,0,0);w.setXYZW(i,1-bend,bend,0,0);
      if(pad){
        uv.setXY(i,.5+s*(5+u)/(2*width),(h-lo)/(hi-lo));
        mask.setY(i,.05+.21*bell(r-1.07,.079));
        mask.setZ(i,.066+cup*.104);
      }
    }
    if(pad)g.computeVertexNormals();
  }
}

function register(g:BufferGeometry,key:Panel,b:Body,id:string,hem?:number){
  const {position:p,uv}=g.attributes,[w,lo,hi]=sheets[key];
  const height=hem!==undefined?alignHem(g,hem):undefined;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=height?height(i):p.getY(i),z=p.getZ(i);
    let u=x;
    if(key==='vest'||key==='belt'){
      u=x/b.build;
      if(!b.mens&&!is.gi(id)){
        // Carry converging side stripes around the ribcage instead of
        // projecting both edges onto the same sideways-facing fold.
        const angle=Math.atan2(Math.abs(u)*.77,Math.abs(z));
        const base=is.ninja(id)||id==='hana'||id==='kat'?5.22:3.84;
        u=mix(u,Math.sign(x)*6.66*angle,smooth((Math.abs(u)-base)/1.73)*smooth((76-y)/3.26));
      }
    }
    if(key==='shorts'||key==='tights'){
      u=x*5/b.hip;
      // Unroll the outside of the thigh. This keeps the patch legible on a
      // turning leg without dragging the inseam across the front print.
      const out=Math.abs(x)-b.hip;
      const angle=Math.atan2(out,Math.abs(z)+.12);
      const curve=Math.sign(x)*(5+4.37*angle);
      u=mix(u,curve,smooth((54-y)/6)*smooth((out+1.2)/2.25));
      if(key==='shorts'&&(id==='kat'||id==='luz')){
        // The separate binding is already dyed. Keep its empty UVs so
        // the cream highlight on the leg stops at the curved seam.
        if(uv.getX(i)===0)continue;
        u=Math.sign(x)*7*Math.atan2(Math.abs(x)/1.53,Math.abs(z)+.12);
      }
    }
    if(id==='ren'&&(key==='vest'||key==='belt'||key==='shorts'))u=x;
    if(key==='cuff')u=Math.abs(x)-b.shoulder;
    uv.setXY(i,clamp(.5+u/(2*w),.007,.993),clamp((y-lo)/(hi-lo)));
  }
  if(key!=='cuff')twoSides(g);
}

function legCut(g:BufferGeometry,id:string,b:Body,sock:boolean){
  const {position:p,tailoring:f}=g.attributes;
  const pressed=is.office(id)||is.suit(id);
  if(pressed&&!sock)pressTrousers(g,b);
  const sweep=!b.mens&&!is.ninja(id)&&id!=='ember';
  if(sock&&!sweep)return;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),s=Math.sign(x);
    const h=sweep?y-4.28*smooth((22-y)/7.34)*smooth((y-5.1)/9.35):y;
    let slack=0;
    if(!sock&&!pressed){
      const dx=Math.abs(x)-b.hip,a=Math.atan2(dx,z+.2);
      const turn=bell(h-31.4-.42*dx,1.33);
      const lift=bell(h-13.55-.7*dx,1.76);
      const drape=smooth((47.39-h)/9.8)*smooth((h-10.48)/2.57);

      if(is.ninja(id)){
        slack=bell(h-31.4,3.62)*smooth(z/2.16)*.28;
        if(b.mens)slack-=drape*(.4+.32*bell(h-14,3.1));
      }else if(id==='ember'&&h<19.43){
        f.setXYZW(i,1,.025,.041,.77);
      }else{
        const parachute=id==='kitt'||id==='nae'||id==='bly';
        const gathered=is.gi(id)||id==='paz'||is.pit(id)||parachute;
        let cuffShadow=0;
        const taper=id==='pip'?.16:gathered?.98:.62;
        const width=mix(4.06,3.53,smooth((h-14)/12))+(b.mens?0:.17)+.42*lift;
        slack=drape*(taper*Math.max(.12,width-Math.hypot(dx,z+.18))+.13*Math.cos(4*a+.21*h)+.26*turn+
          .19*bell(h-34.72+dx*.62,.72)-.14*bell(h-30.12-.76*dx,.58));
        if(id==='ember')slack*=smooth((h-19.4)/1.12);
        if(parachute){
          const q=h-10.4,angle=q+dx*.67;
          const crease=.37*bell(angle-5.1,1.03)-.3*bell(angle-7.18,.81)+.24*bell(q-dx*.8-9.63,.91);
          const outer=1-.81*smooth((-dx-1.16)/2);
          const volume=(id==='nae'?1.97:id==='bly'?2.34:1.37)+.2*Math.cos(5*a-.32*q);
          slack+=(volume+crease)*outer*smooth(q/3.73)*smooth((48.26-h)/6.1);
          slack+=.31*bell(q-1.19,.61)-.27*bell(q-2.23,.45);
          if(id==='kitt'){
            // Broad nylon breaks stack diagonally on the gathered ankle.
            // Ease out towards the inside so the two legs can pass.
            const outside=smooth((dx+2.5)/3.48);
            const suspend=smooth((h-12.2)/4.21)*smooth((47.7-h)/5.48);
            const stretch=h+dx*.77+s*.44;
            const knee=h-dx*.74;
            const crease=.93*bell(stretch-23.61,1.63)-.58*bell(stretch-26.14,1.09)
              +.79*bell(knee-31.2,1.84)-.57*bell(knee-34.38,1.38)+.6*bell(h-39.73+.53*dx,2.23);
            slack+=suspend*outside*(1.06+crease+.24*Math.sin(3*a-.35*h));
            slack+=outside*(.49*bell(h-15.35-.31*dx,.97)-.38*bell(h-12.92,.71));
          }
          if(id==='nae'){
            const roll=4.76+.31*bell(h-14.79,.46)-Math.hypot(dx,z+.13);
            slack=mix(slack,roll,smooth((h-10.18)/1.31)*smooth((16.3-h)/1.21));
          }
          cuffShadow=.27*bell(q-2.23,.55)+.073*bell(angle-7.18,.91);
        }
        if(is.gi(id)){
          const fold=.27*bell(h-20.5-dx*.61,.68)-.19*bell(h-22.13+dx*.51,.7);
          const inside=smooth((-dx-1.4)/2.1);
          const fall=.99+.32*bell(h-30.45,3.17)+.37*lift;
          slack+=(fall+fold)*(1-.66*inside)*smooth((47.55-h)/8.03)*smooth((h-10.61)/2.2);
          if(id==='jun'){
            // Land the white cuff on the ankle. Only the calf below it
            // shows skin, so it tapers before the trouser radius opens.
            const shin=2.18+.21*smooth((h-9.86)/3.41)-Math.hypot(dx,z+.22);
            const fitted=mix(0,shin,smooth((h-8.9)/1.65));
            slack=mix(fitted,slack,smooth((h-13.32)/2.38));
          }
          // The elastic ankle cuff grips the shin. A few
          // asymmetric folds break above it, across the shin and calf.
          const q=h-(id==='jun'?13.32:10.48);
          const puff=smooth((q-.42)/1.76)*smooth((9.72-q)/3.12);
          const pleat=.28*Math.cos(6*a+.33*q)+.16*Math.sin(9*a-.59*q);
          const turn=.41*bell(q-3.28-.41*dx,.75)-.37*bell(q-4.61-.48*dx,.57)+
            .25*bell(q-6.32+.46*dx,.83);
          slack+=puff*(pleat+turn-.81*bell(q-2.17,3.71))+.11*bell(q-.38,.29)-.31*bell(q-1.13,.45);
          const inseam=smooth((-Math.sin(a)-.51)/.39);
          slack-=(id==='jun'?.26:.88)*inseam*smooth((24.5-h)/4)*smooth(q/2.38);
          cuffShadow=.16*bell(q-1.12,.36)+.08*bell(q-4.61-.48*dx,.57);
        }
        if(is.rescue(id)){
          slack+=.46*bell(h-31.1,5.7)+.23*bell(h-25.55+dx*.71,.94);
        }
        if(id==='paz'||id==='della'){
          const paz=id==='paz',inner=smooth((-dx-.73)/2.37);
          const open=paz&&s<0?smooth((h-10.45)/1.83)*smooth((52-h)/8):!paz?smooth((18-h)/6.2):0;
          const inside=smooth((dx+.09)/1.34)*smooth((z+2.8)/1.21);
          const extra=paz?1.08+.3*bell(h-18.17,4.68):.82+.32*bell(h-36.49,4.61);
          const crease=(paz?1:.43)*(.31*bell(h-22.24-.71*dx,1.24)-.17*bell(h-19+.7*dx,.8)+.18*lift);
          if(!paz)slack-=.16*turn+.08*bell(h-34.72+dx*.62,.72);
          slack+=smooth((47.54-h)/6.21)*smooth((h-10.42)/3.12)*(extra+crease);
          // Let the side tape hang away from the knee. Add the sweep to
          // the long trouser panel so the seat can meet it without a lip.
          if(greenhouse&&!paz)slack+=.84*smooth((41.7-h)/7.3)*smooth((h-11.7)/6.2)*smooth((dx+.5)/2.75);
          slack*=(1-.78*open*inside)*(1-.54*inner);
          if(paz&&s<0){
            const skin=smooth((dx-.44)/1.07)*smooth((z+2.43)/1.8);
            slack=mix(slack,0,open*skin);
          }
        }
        if(is.pit(id)||is.rescue(id)){
          slack+=.56*smooth((dx-1.11)/1.89)*smooth((h-38.4)/.71)*smooth((47-h)/.63);
          slack+=.29*turn*smooth(z/2.2);
        }
        if(is.rescue(id)&&id!=='ember')slack+=.38*bell(h-14.4,3.64);
        f.setY(i,.04+.14*turn+.12*bell(h-12.72,.38)+cuffShadow);
      }
      p.setXYZ(i,x+s*slack*Math.sin(a),h,z+slack*Math.cos(a));
    }else if(h!==y)p.setY(i,h);
  }
  g.computeVertexNormals();
}

export function tailor(id:string,b:Body,k:Kit,paint:Paint,f=pattern(id)){
  const skin=new Color(b.skin);
  const shirt=new Color(f.shirt),trunk=f.pants??f.shorts??f.shirt;
  const under=new Color(f.shirtSleeve?.[0]??f.shirt);
  const pants=new Color(trunk),stitch=new Color(f.trim??trunk);
  const waist=new Color(id==='ren'||is.ninja(id)?f.shirt:tint(trunk,'#130F28',.19));
  const lining=new Color(tint(trunk,'#140E24',.34)),edge=new Color(f.edge),linen=new Color('#FFF3F4');
  const bridge=f.tights?new Color(f.tights[1]):pants;
  const neck=new Color(is.plaid(id)?cream:id==='caspian'||id==='shin'?f.accent:
    is.gi(id)||is.rescue(id)||is.ninja(id)||is.office(id)||id==='ren'||id==='zola'||id==='nae'?f.shirt:f.edge);
  const openShirt=b.mens&&(is.cop(id)||id==='toshi'||id==='rui');
  const lowered=id==='indy'||id==='bly'||id==='leni';
  const pullover=id==='buzzer'||id==='super'||id==='nae';
  fitLimbs(id,b,k,f);
  if(id==='bram'||id==='taz')kneeCup(k,b,id==='taz');
  const short=!b.mens&&!f.hem&&!f.pants?runningSeam(k):undefined;
  const split=id==='kat'||id==='luz';
  for(const [name,m] of k.garments){
    const panel=name.split(' / ')[1],g=m.geometry;
    const {position:p,color,tailoring:finish,uv}=g.attributes;
    if(panel==='cuff'){register(g,'cuff',b,id);continue;}
    if(panel==='sock'){
      if(f.pants)legCut(g,id,b,true);
      continue;
    }
    if(panel==='tights'){
      if(f.pants){
        legCut(g,id,b,false);
        longSeam(g,b,id,panel);
      }
      const dye=new Color(f.pants??f.pad?.[1]??f.tights?.[1]);
      for(let i=0;i<p.count;i++)color.setXYZ(i,dye.r,dye.g,dye.b);
      if(id==='bram')twoSides(g);
      else register(g,'tights',b,id);
      continue;
    }
    const raised=new Set<number>();
    if(short&&(panel==='shorts'||panel==='lining')){
      for(let i=0;i<p.count;i++){
        if(panel==='shorts'&&uv.getX(i)!==0)continue;
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        if(!short.has([x,y,z].join()))continue;
        raised.add(i);
        if(split)p.setY(i,y+scallop(x,y,z,b));
      }
      if(split&&panel==='lining')g.computeVertexNormals();
    }
    if(!f.pants&&f.hem&&f.hem>44&&!is.pleats(id)&&(panel==='shorts'||panel==='lining')){
      // A notch may cut higher than the hidden return ring. Lift the
      // matching skin bridge with it so the lining cannot fill the vent.
      for(let i=0;i<p.count;i++){
        if(Math.abs(p.getY(i)-48.17)>.001)continue;
        raised.add(i);
        const cut=bell(p.getZ(i)-.24,1.36)*smooth((Math.abs(p.getX(i))/b.hip-1.51)/.36);
        p.setY(i,48.17+cut*Math.max(0,f.hem-43.42));
      }
    }
    if(panel==='lining'&&!wears(b.tight,name.startsWith('Left')?1:-1))continue;
    if(!['shorts','belt','inset','lining','torso','vest'].includes(panel))continue;
    let changed=false;

    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),s=Math.sign(x),ax=Math.abs(x);
      let dye:Color|undefined,dx=0,dy=0,dz=0;
      if(panel==='torso'){
        // The placket and collar form the visible V. Keep the entire
        // layer below that cut clear of the tee's horizontal crew edge.
        if(openShirt&&z>.4&&y>75.88&&ax<1.27*(y-75.7)){
          dye=skin;finish.setX(i,1);finish.setW(i,.16);
        }
        if(pullover&&y<82.28){
          dye=shirt;finish.setX(i,0);
        }
        if(id==='chuck'&&z<-.22&&y>79.36&&y<82.61){
          dye=under;finish.setX(i,0);
        }
        if(is.suit(id)&&z>1&&y<82.65&&ax<1.72+.296*(y-72)){
          dye=linen;finish.setX(i,0);finish.setW(i,.17);
        }
        if(id==='tank')[dx,dy,dz]=stringer(b,x,y,z,true);
        if(id==='lux'&&z<-.4&&y<=82.45){
          dye=edge;finish.setX(i,0);
        }
        if((lowered&&y>72)||(id==='kitt'&&z>.4&&y>73.4&&ax<5.1)){
          dye=skin;finish.setX(i,1);finish.setW(i,.09);
        }else if(!pullover&&((b.shortSleeve&&(!b.mens||is.ninja(id)))||id==='ren')){
          const crew=id==='imani'||is.ninja(id)||id==='ren'||id==='zola';
          const throat=crew?84.43:
            id==='hana'?82.64-5.56*smooth(z/2)*smooth((2.62-ax)/1.83):
              81.76-8.15*smooth(z/2)*smooth((5.21-ax)/2.76);
          if(y<throat){
            dye=id==='hana'?edge:under;finish.setX(i,0);
          }
        }
      }else if(panel==='vest'){
        const rim=uv.getX(i)===0&&y>73;
        dye=rim?neck:shirt;
        // Tuck the raised safety vest binding under the turned collar.
        if(id==='chuck'&&rim)dz+=.245*smooth((y-79.5)/1.32)*smooth((-z-.7)/1.2);
        if(id==='tank'){
          // Register the arch before rotating the narrow strap towards
          // the neck. Its outer binding then turns with the real opening.
          const [width,bottom,top]=sheets.vest;
          uv.setXY(i,.5+x/(2*width*b.build),(y-bottom)/(top-bottom));
          [dx,dy,dz]=stringer(b,x,y,z,false);
        }
        if(f.crop){
          const top=f.crop+(id==='vivi'?1.44*bell(x,4.43)*smooth(z/4):0);
          const skinSide=top>y;
          if(skinSide){
            dye=id==='imani'?under:skin;
            finish.setXYZW(i,id==='imani'?0:1,.047+.123*bell(top-y,.75),.024,.58);
          }
          const curve=bell(y-65.37,3.26);
          const t=smooth((69.64-y)/2.92);
          const w=(7.86-1.67*curve)*(.66+.34*b.build);
          const d=5.48-1.11*curve;
          const radius=clamp(1/Math.hypot(x/w,(z-.03)/d),.73,1.32)+.038*bell(y-top-.29,.37);
          dx=x*(radius-1)*t;dz=z*(radius-1)*t;
        }
        if(id==='kitt'&&rim&&z>0){
          dye=skin;finish.setXYZW(i,1,.02,.015,0);
          dz-=.19*smooth((4.61-ax)/1.18);
        }
        if(lowered){
          if(rim)dye=skin;
          const drop=id==='leni'?smooth((x+5)/6):id==='bly'?smooth((-x+2)/5):smooth((x+2)/5);
          const loose=smooth((y-f.crop!+.2)/1.14)*smooth((78.1-y)/6.35);
          const drape=loose*(.091+.033*Math.cos(.43*x+.89*y));
          dx+=drape*x;dz+=drape*z;
          dy-=smooth((y-74.51)/5.1)*drop*1.76;
        }
        if(is.plaid(id)||id==='remy'||id==='hana'||id==='lux'||id==='kitt'){
          const a=ax/b.build;
          // Kitt's open placket sweeps out around the underlayer.
          // Keep the raised cloth rim and its shading behind the zipper.
          const v=clamp((82-y)/22);
          const edge=id==='kitt'?4.86+5*v-7.5*v*v:is.plaid(id)?3.75:3.15;
          const raise=smooth((a-edge+.3)/.44)+(1-smooth((z+.7)/1.4));
          const lip=bell(a-edge,.28)*smooth(z/2);
          if(id==='kitt'){
            const pull=smooth((a-edge+.31)/1.98)*smooth((79.4-y)/4.93);
            const lower=smooth((y-61.54)/2.68);
            const puff=.108+lower*(.147+.097*bell(y-64.3-.49*x,.86)-.068*bell(y-65.78-.52*x,.7));
            dy-=.82*pull*bell(y-64.4,2.13);
            dx+=pull*x*puff;dz+=pull*z*puff;
          }
          const quilt=id==='lux'?(1.08+.37*Math.cos((y-69.7)*1.66))*smooth((y-67.53)/.71)*smooth((81.7-y)/2.58):
            id==='hana'?(.63+.42*bell(y-70.22,1.61))*smooth((y-67.18)/.55)*smooth((80.7-y)/2.52):0;
          const layer=clamp(raise)*(.29+.2*bell(y-65,3.35)+quilt)+.22*lip;
          dx+=s*layer*smooth(ax/6);
          dz+=layer*clamp(z/4,-1,1);
        }
        if(is.plaid(id)){
          const q=clamp(ax/(.29*b.shoulder));
          if(z>1)dy-=(.96+2.47*q)*(1-q)*bell(y-(76.48+2.65*q),3.11);
        }
        if(id==='ember'||id==='paz'||id==='rhea'||id==='della'){
          const q=clamp(ax/(.39*b.shoulder));
          const dip=(.77+2.14*q)*(1-q)*bell(y-(76.74+1.42*q),2.97)*smooth(z/2.12);
          dy-=dip;
          // As binding drops from the clavicle its radius must also
          // increase, or skin at the new level cuts through both corners.
          dz+=dip*.54;
        }
        if(b.shortSleeve&&b.mens&&z>0&&!is.ninja(id)&&!openShirt){
          // Retire the jersey's V beneath the sewn tee or closed shirt.
          const recess=is.office(id)?smooth((y-76.48)/1.23):
            is.pit(id)?smooth((y-75.04)/1.96):smooth((y-72)/4.3);
          const open=recess*smooth((5.4-ax)/2.76)*smooth(z/2);
          dz-=.94*open;finish.setW(i,finish.getW(i)*(1-open));
        }
        if(id==='rui'||id==='andre'||id==='zia'||id==='mako'||id==='ro'||id==='drew'||id==='fader'||id==='trip'){
          const h=f.crop??61.72;
          const full=smooth((y-h+.42)/1.48)*smooth((75-y)/6);
          const hoodie=id==='drew'||id==='fader'||id==='ro';
          const drape=full*((hoodie?.168:.117)+.047*Math.sin(x*.81+y*.46)+
            (hoodie?.04*bell(y-64.1+x*.29,.74):0));
          dx+=x*drape;dz+=z*drape;
          if(id==='ro'){
            // The cut fleece has a live edge, without an elastic pull-in.
            const reach=smooth((y-h+.65)/.94)*smooth((76.13-y)/7.65);
            const folds=.126+.058*bell(y-67.1+x*.36,.76)-.046*bell(y-68.4+x*.31,.59);
            dx+=x*reach*folds;dz+=z*reach*(folds+.071);
            dy+=reach*bell(y-h,3.54)*(-.89+.47*Math.cos(x*.63));
          }
          dy+=full*bell(y-h,3.6)*.74*Math.sin(x*.44-.5);
        }
      }else if(panel==='belt'){
        dye=id==='rui'||id==='zia'?shirt:waist;
        if(is.ninja(id)||id==='ren'){finish.setW(i,.12);finish.setY(i,.02);}
        if(is.suit(id)){
          dx=-.16*x;dz=-.16*z;dye=shirt;finish.setW(i,.04);
        }
      }else if(panel==='shorts'){
        dye=pants;
        const unprinted=uv.getX(i)===0;
        if(unprinted&&!f.pants)dye=finish.getW(i)<.5&&y>48?lining:stitch;
        const rim=raised.has(i)||Math.abs(y-48.17)<.001;
        if(!rim&&(id==='ren'||id==='vivi')){
          // Curve the chain stitch around the leg, without dragging the
          // outer surface under the skin by scaling from the body centre.
          const t=1-smooth((y-45.8)/6.33);
          const out=clamp((ax-b.hip)/b.hip,-1,1);
          const cycle=id==='vivi';
          dx-=s*(ax-b.hip)*(cycle?.124:.038)*t*smooth(ax/2.8);
          dz-=z*((cycle?.059+.036*smooth(-z/3.12):.025)*t+.016*smooth((57.5-y)/8));
          dy-=t*(.42*out+.78*bell(out-1,.084));
          if(!cycle)dye=shirt;
        }else if(!rim){
          const out=(ax-b.hip)/b.hip;
          const down=smooth((55.5-y)/8.7);
          const loose=id==='jace'||id==='andre'||id==='rui'||is.plaid(id)||id==='ro'||id==='leni'||id==='mako'||id==='trip'||id==='relay'||id==='drew'||id==='bly'||id==='kitt'||id==='nae'||id==='remy'||id==='rhea';
          const slim=id==='zia'||is.ninja(id)||id==='vivi'||is.pleats(id);

          const amount=id==='ro'?.155:id==='kitt'?.173:id==='zia'?.009:id==='bram'?.024:loose?.098:slim?(f.pants?-.068:-.012):id==='paz'||id==='della'?.064:f.pants?-.03:.046;
          dx+=s*ax*amount*down*smooth((out+.76)/1.69);
          dz+=amount*z*down;
          if(id==='jace'||id==='andre'||id==='rui'){
            const offset=id==='jace'?4.95:id==='andre'?3.97:3.72;
            const triangle=Math.max(0,1-Math.abs(z-1.96)/1.76);
            dy+=offset*triangle*smooth((out-.46)/.39)*smooth((y-f.hem!)/-5.7+1);
          }else if(split){
            dy+=scallop(x,y,z,b);
          }else if(s<0&&(id==='caspian'||id==='shin')){
            // The slanted white panel ends at a deep forward vent on
            // the wearer's right, high enough to show the compression leg.
            const high=smooth((52.03-y)/(52.03-f.hem!));
            dy+=4.91*bell(z-1.56,1.63)*smooth((out-.37)/.31)*high;
          }else if(!f.pants&&!slim&&!loose){
            const vent=bell(z-.2,1.06)*smooth((out-.64)/.34);
            dy+=vent*down*(id==='reina'||id==='paloma'||id==='zuri'?2.31:1.58);
          }
          if(loose){
            dy+=down*(.34*Math.sin(.77*z+.14*x)+.19*Math.cos(x*1.17))*(id==='bram'?.43:1);
            dz+=.26*Math.sin(x*1.64+.33*y)*smooth(Math.abs(z)/5.25)*down;
          }
          if(id==='ro'){
            const press=bell(y-51.8+ax*.57,1.23)-.77*bell(y-53.31+ax*.62,.99);
            dz+=.51*press*smooth((z-.6)/3.25);
            dy+=.45*down*Math.sin(1.08*x-.39*z);
          }
          if(is.plaid(id)||id==='ro'){
            const h=y-f.hem!-1.91;
            const pocket=smooth(out/.44)*smooth(h/.45)*smooth((8.58-h)/.44);
            const extra=pocket*(.43+.17*bell(h-6.08,.37));
            dx+=s*extra;dz+=z*.1*extra;
          }
        }
      }else dye=panel==='inset'?lining:panel==='lining'?bridge:pants;
      if(is.suit(id)&&panel==='vest'&&y<68.78){
        const q=smooth((68.78-y)/5.81),scale=b.hip/5;
        const w=(8.16-.064*(y-61.76))*scale,h=(5.74-.08*(y-61.76))*scale;
        const r=1/Math.hypot(x/w,(z+.16)/h);
        dx+=q*x*(r-1);dz+=q*(z+.16)*(r-1);
        finish.setY(i,mix(finish.getY(i),.034,q));
        finish.setW(i,mix(finish.getW(i),.55,q));
      }
      if(id==='ren'&&(panel==='belt'||panel==='vest'||panel==='shorts'||panel==='inset')){
        // One cross-section through all three pattern pieces, including
        // the rolled-back edge of the waistband.
        dye=shirt;
        const t=smooth((y-56.16)/2.93)*(1-smooth((y-67.51)/2.82));
        if(t>0){
          const {w,h,c}=waistAt(y);
          const radial=clamp(1/Math.hypot(x/w,(z-c)/h),.62,1.36);
          let r=mix(1,radial,t);
          if(panel==='belt'){
            r*=uv.getX(i)===0?.974:1.003;
            dy+=.58*clamp(y-61)-.39*clamp(61-y);
          }else if(panel!=='vest'){
            dy+=.68*smooth((y-56.57)/3.35);
          }
          dx+=x*(r-1);dz+=(z-c)*(r-1);
          finish.setY(i,.019);finish.setW(i,.135);
        }
      }
      if(dx||dy||dz){
        p.setXYZ(i,x+dx,y+dy,z+dz);changed=true;
      }
      if(dye)color.setXYZ(i,dye.r,dye.g,dye.b);
    }
    if(f.pants&&(panel==='shorts'||panel==='lining')){
      longSeam(g,b,id,panel);
      if(panel==='lining'){
        const thigh=k.garments.get(name.replace(' / lining',' / tights'))!;
        m.material=thigh.material;register(g,'tights',b,id);
      }
    }else if(changed)g.computeVertexNormals();
    if((panel==='vest'||panel==='shorts'||panel==='belt')&&k.textures.has(panel)){
      if(id==='tank'&&panel==='vest')twoSides(g);
      else register(g,panel,b,id,panel==='shorts'&&!f.pants&&!split?f.hem??50.04:undefined);
    }
  }
  overskirt(id,b,k,paint,f);
}
