import { mix, tau, type Point } from '../../../toon/heads/mesh';
import { dye, section, smooth, type Sculpt } from '../../../toon/heads/sculpt';
import type { Form } from '../../../toon/heads/portrait';

const cloth:Point=[.296,0,.055],hem='#190D22';

// Fitted from the bridge to a closed return beneath the chin. Keep the
// top seam just below the lower lid, then dip it under each ear lobe.
export function veil(head:Sculpt,form:Form,nico:boolean){
  const floor=form.cuts[0][0];
  // Yori's folded hem turns into the bridge while the loose cloth below
  // it stands away from the nose tip and the moving mouth.
  const inset=nico?0:6.332-form.z(0,-2.778)-.48;
  const clothAt=(a:number,v:number,push=0):Point=>{
    const s=Math.sin(a),c=Math.cos(a),h=Math.abs(s);
    const f=Math.max(c,0),r=Math.max(-c,0);
    const top=-4.28+(nico?1.33:1.316)*f**.65+1.135*r+.186*f**16;
    const bottom=floor-.52+1.347*(1-f)+.391*r+.158*h;
    const y=mix(bottom,top,v);
    const w=mix(nico?2.677:2.49,nico?4.388:4.168,v**.654)+.314*Math.sin(Math.PI*v);
    const bridge=6.308+(nico?.415:.291)-.267*smooth(.781,1,v);
    const front=mix(4.774,bridge,v**.788)+.228*Math.sin(Math.PI*v);
    const zi=.743-.411*v;
    const cheek=f**.568*(front-zi)-(.836+.542*v)*h*f**1.616;
    const back=mix(3.946,5.118,v);
    const z=zi+cheek-r*(back+zi)+push*c-inset*f*f*smooth(.39,1,v);
    return [s*(w+push),y,z];
  };
  const color=nico?'#4E2C54':'#49244E';
  head.grid(124,23,(u,v)=>{
    const a=tau*(u-.5),s=Math.sin(a),c=Math.cos(a);
    const crease=.232*Math.sin(v*21+3*a)*smooth(.64,.93,Math.abs(s));
    const shade=.236*(1-c)+.318*smooth(.047,-.054,s)+.26*smooth(.38,0,v);
    const c0=dye(color,'#210F2F',shade+.49*crease);
    return {p:clothAt(a,v,.093*crease),c:dye(c0,'#704172',.27*smooth(.092,0,Math.abs(a))),art:cloth};
  },true);
  for(const v of [0,1]){
    head.grid(124,3,(u,t)=>{
      const a=(u-.5)*tau;
      const p=clothAt(a,v,(v?-.852:-1.264)*t);
      p[1]+=(v?-.11:.23)*t;
      return {p,c:hem,art:cloth};
    },true,v===0);
    head.grid(124,3,(u,t)=>{
      const a=(u-.5)*tau,k=Math.abs(v-t*(v?.028:.043));
      const c=v?dye('#39203E','#815075',smooth(.66,1,t)):hem;
      return {p:clothAt(a,k,.056),c,art:cloth};
    },true,v===1);
  }
  // Underlap the short nape points at the back of the mask. Cut the cloth
  // around the ears, keeping their lower edge clear of the gold drops.
  head.grid(52,9,(u,v)=>{
    const a=mix(1.777,tau-1.777,u),s=Math.sin(a),c=Math.cos(a);
    const y=mix(-5.316,-4.432+2.676*smooth(.161,.632,-c),v);
    const [,w,f,b]=section(form.cuts,y),swelling=.23+.137*Math.sin(Math.PI*v);
    const p:Point=[s*(w+swelling),y,.5*(f+b)+c*(.5*(f-b)+swelling)];
    return {p,c:dye('#28142C','#170C20',v),art:cloth};
  });
  // A dart over the nose carries the central fold into the underside.
  head.grid(3,14,(u,v)=>({
    p:clothAt((u-.5)*.034,v,.033),c:dye('#311937','#663863',u),art:cloth,
  }));
  head.grid(66,9,(u,v)=>{
    const [x,y,z]=clothAt(tau*u,0);
    return {p:[x*(1-v),mix(y,floor-.37,v),mix(z,.617,v)],c:hem,art:cloth};
  },true,true);
  for(const s of [-1,1]){
    head.tube([[3.87*s,-4.418,2.054,.203,.13],[4.244*s,-3.774,1.583,.175,.126],
      [4.429*s,-2.458,1.174,.136,.094],[4.72*s,-1.704,.516,.109],
      [4.576*s,-1.574,-.134,.029]],hem,cloth,[s,0,.32],4,9);
  }
}
