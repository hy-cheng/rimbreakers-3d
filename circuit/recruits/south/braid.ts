import { add, dot, scale, sub, tau, unit, type Knot, type Point } from '../../../toon/heads/mesh';
import { dye, gold, line, loft, pointOn, smooth, type Sculpt, type Tint } from '../../../toon/heads/sculpt';
import { lock, type Hair } from '../../heads/styles';

// Three lengths pass alternately above and below each other. Transport the
// section through the shoulder bend so the weave survives a side view.
export function braid(part:Sculpt,spine:Knot[],axis:Point,colors:Hair[],crossings:number,sign:number,both=false) {
  const rows=crossings*10,core=loft(spine,axis,rows);
  part.tube(spine.map(([x,y,z,w])=>[x,y,z,w*.702,w*.674]),colors[0].return,[.23,0,.04],axis,4,12);
  for(let i=0;i<3;i++){
    const tint=colors[i],phase=(.061+i/3)*tau;
    const path:Knot[]=core.map(({p,w,n,width},j)=>{
      const t=j/rows,turn=tau*crossings*t/6+phase;
      const bloom=smooth(.001,.062,t)*smooth(1,.958,t);
      const radius=width*(.108+.892*bloom);
      const x=sign*.662*radius*Math.sin(turn),z=-.534*radius*Math.sin(2*turn);
      const r=width*(.464+.164*bloom);
      return [...add(p,add(scale(w,x),scale(n,z))),r,r*.966];
    });
    const frames=loft(path,axis,rows);
    const outward=frames.map(({p},j)=>unit(sub(p,core[j].p),core[j].n));
    part.grid(16,rows,(u,t,_i,j)=>{
      const f=frames[j],a=u*tau,h=Math.sin(a),d=Math.cos(a);
      const normal=add(scale(f.w,h),scale(f.n,d));
      const facing=dot(normal,outward[j]);
      const key=normal[1]-.32*normal[0]+.136*normal[2];
      const turn=tau*crossings*t/6+phase;
      const fiber=Math.sin(6*a+1.3*Math.sin(turn));
      const shade=.93*smooth(.816,.183,facing)+.653*smooth(-.243,-.85,key);
      const lit=smooth(-.371,.638,key)+.143*fiber;
      const ridge=dye(tint.base,tint.light,.732*lit+.259*facing);
      const c=dye(ridge,tint.return,shade);
      const contour=Math.max(smooth(.316,-.071,facing),.63*smooth(-.27,-.871,key));
      return {p:pointOn(f,a,.026*fiber),c:dye(c,tint.edge,contour),art:[.237,0,tint.gloss]};
    },true);
    // Alternating short cuts and flecks are painted on the moving surface.
    // Pick their facing from the centreline instead of the world camera.
    for(let j=7;j<rows-6;j++){
      const crest=j*crossings/rows+6*phase/tau;
      const distance=(phase:number)=>Math.abs(crest-phase-3*Math.round((crest-phase)/3));
      const inner=both&&distance(.467)<.049;
      if(!inner&&distance(1.967)>.049)continue;
      const side=inner?-1:1;
      const amp=Math.cos(2.44*j+.741);
      const mark=(start:number,len:number,shift:number,w:number,c:Tint)=>{
        part.grid(1,len,(u,v,_k,q)=>{
          const k=j+start+q,f=frames[k],n=scale(core[k].n,side);
          const a=Math.atan2(dot(n,f.w),dot(n,f.n))+.297*(v-.5)+shift+w*(2*u-1)*Math.sin(Math.PI*v);
          const p=pointOn(f,a);
          return {p:add(p,scale(unit(sub(p,f.p)),.032)),c,art:line};
        });
      };
      mark(-6,11,.692+.126*amp,.083,tint.return);
      mark(-4,8,-.334+.18*amp,.19,dye(tint.light,tint.glint,.36+.12*amp));
      // The outside of a crossing catches the key even when the spine
      // turns away from the eye. Paint that diagonal on the exposed flank.
      const accent=(offset:number,width:number,paint:Tint)=>{
        const fleck:Knot[]=Array.from({length:9},(_,q)=>{
          const k=j-1+q,f=frames[k],v=q/8;
          const n=unit(add(outward[k],scale(core[k].n,.327*side)));
          const a=Math.atan2(dot(n,f.w),dot(n,f.n))+offset+.197*Math.sin(v*3.14);
          const p=pointOn(f,a),radius=.003+width*Math.sin(Math.PI*v)**.781;
          return [...add(p,scale(unit(sub(p,f.p)),.023)),radius,radius*.816];
        });
        part.tube(fleck,paint,[.646,0,.11],axis,1,6);
      };
      accent(-.214,.111,dye(tint.light,tint.glint,.438+.143*amp));
      accent(.482,.059,tint.return);
      if(amp>-.21)mark(-3,3,-.089,.094,dye(tint.light,tint.glint,.66));
    }
  }
}

// Wrap three staggered turns of flat elastic around the base of the tassel.
export function tassel(part:Sculpt,at:Point,sign:number,color:Hair,elastic:string,scale:number,yaw=0) {
  const [x,y,z]=at;
  const shadow=elastic===gold?'#A64E16':'#74111E';
  for(let k=-1;k<=1;k++){
    part.grid(24,8,(u,v)=>{
      const a=u*tau,w=(1.041+.119*Math.sin(v*Math.PI)+.02*k)*scale;
      const h=k*.413+.496*(v-.5)+.121*Math.sin(a+.688*k);
      const tone=dye(shadow,elastic,smooth(.025,.417,v));
      const glint=smooth(.674,.981,v)*smooth(.19,.997,Math.cos(a+.76));
      return {p:[x+w*Math.sin(a),y+scale*h,z+w*.928*Math.cos(a)],c:dye(tone,'#FFF0D3',glint*.72),art:[.36,0,.32]};
    },true);
  }
  for(const [i,h] of [-1.02,-.25,.55,1.14].entries()){
    const bend=sign*(.467+.341*Math.abs(h));
    const lift=Math.sin(i*2.427+.417*sign);
    const point=(dx:number,dy:number,dz:number,w:number,d:number):Knot=>{
      const bend=yaw*smooth(-.276,-3.112,dy);
      return [x+(dx*Math.cos(bend)-dz*Math.sin(bend))*scale,y+dy*scale,
        z+(dz*Math.cos(bend)+dx*Math.sin(bend))*scale,w*scale,d*scale];
    };
    lock(part,[
      point(0,-.217,.053,.432,.391),
      point(.5*h,-1.361,.37*lift,.612,.519),
      point(1.23*h+bend,-3.21,.745*lift,.737,.554),
      point(1.48*h+1.39*bend,-4.928+lift,.673*lift-.14,.52,.327),
      point(1.51*h+.626*bend,-6.103+1.39*lift,.513*lift-.77,.242,.143),
      point(1.189*h-.599*bend,-6.801+1.724*lift,.259*lift-1.365,.009,.009)
    ],color,{axis:[.51*h,.04,lift>0?1:-1],twist:.41*lift,thin:i===0,light:[.417,.159,.023]});
  }
}
