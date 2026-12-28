import type { Paint, Point } from './platformMesh';

// Still, side-on walking poses at sidewalk depth. Batch with the street so
// pedestrians follow the same camera cutaway, independent of fan reactions.
export function pedestrians(p:Paint,x:number,y:number,z:number,count:number,dir:number,seed:number){
  for(let j=0;j<count;j++){
    const n=seed+j, h=1.62+.23*Math.abs(Math.sin(n*17)), u=x+j*.79*dir, w=z+.16*Math.cos(n);
    const at=(a:number,b:number,c=0):Point=>[u+dir*a*h,y+b*h,w+c*h];
    const shade=[0x373045,0x34374a,0x423b43,0x232b3a][n%4],dark=0x242437;
    const step=.073+.135*Math.abs(Math.cos(n*5));
    p.rod(at(0,.47),at(.026,.79),h*.085,shade,h*.111);
    p.rod(at(.023,.78),at(.04,.91),h*.043,dark);
    p.rod(at(.04,.839),at(.047,.955),h*.048,shade,h*.073);
    p.rod(at(.047,.955),at(.035,1),h*.074,dark,.014);
    if(n%3===0)p.rod(at(.003,.93),at(-.05,.756),.084,dark,.109);
    if(n%4===1)p.rod(at(-.074,.53),at(-.069,.77),.118,dark,.091);
    for(const s of [-1,1]){
      const knee=at(step*s*.52+.046,.256,s*.047),foot=at(step*s,s<0?.068:.029,s*.054);
      p.rod(at(0,.51,.047*s),knee,h*.062,dark,h*.041);
      p.rod(knee,foot,h*.044,dark,h*.024);
      p.rod(foot,at(step*s+.098,.022,s*.054),.053,dark,.033);
      const elbow=at(-step*s*.49,.614,s*.098),hand=at(.054-step*s*.7,.461,.107*s);
      p.rod(at(.02,.766,s*.085),elbow,.063,shade,.046);
      p.rod(elbow,hand,.047,shade,.036);
      if(n%3===2&&s===1)p.box(hand[0],hand[1]-.2,hand[2],.29,.3,.14,0x51424a);
    }
    p.post(u,w,y+.005,y+.009,.34,0x4b4350,0);
  }
}
