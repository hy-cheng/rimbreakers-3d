import { Group, type Object3D, type Texture } from 'three';
import { Facades } from './facades';
import { tenement } from './cityWorks';

// Only the high city and cloud bank use a panorama. A curved horizon
// removes the seams that used to stand in each corner of the park.
export function parkDistrict(root:Object3D,sky:Texture,windows:Texture) {
  const horizon=new Facades(),outer=new Facades();
  for(let i=0;i<96;i++){
    const a=(i+13)*Math.PI/48,b=(i+14)*Math.PI/48;
    const u=148*Math.cos(a),v=148*Math.sin(a),x=148*Math.cos(b),z=148*Math.sin(b);
    horizon.quad([u,-16,v],[x,-16,z],[x,68,z],[u,68,v],0xffffff,1,
      [Math.abs(1-(i%48)/24),.003,Math.abs(1-(i%48+1)/24),.706]);
    outer.quad([u,68,v],[x,68,z],[0,91,0],[0,91,0],0x178cd7);
  }
  horizon.mount(root,'Platform · distant towers above the tree line',sky);
  outer.block(0,-.4,0,237,.5,237,0x405835);
  outer.mount(root,'Platform · summer horizon');

  // Atlas selections are clear glazing and shops cropped from the
  // approved artwork. No part of the painted park is mounted in the scene.
  const panes=[[27,81,42,104],[487,82,501,104],[684,82,699,103],[609,119,622,141]];
  const shops=[[484,241,551,265],[607,240,680,263],[272,240,342,264]];
  const sample=([l,t,r,b]:number[]):[number,number,number,number]=>[l/1065,t/355,r/1065,b/355];
  for(const [yaw,x,z,count,width] of [[Math.PI/2,-40.6,9,8,7.76],[Math.PI,0,40.6,10,8.2],
    [-Math.PI/2,43,9,7,8.49]]){
    const row=new Group(),blocks=new Facades(),glass=new Facades();
    row.position.set(x,0,z);row.rotation.y=yaw;root.add(row);
    blocks.block(0,-.245,-1.46,count*width,.45,8.24,0xb39c87);
    for(let k=0;k<count;k++){
      const i=(k+count)%7;
      tenement(blocks,glass,{x:(k-count/2+.5)*width,z:-.35-(i%3)*.66,width,
        floors:[4,3,5,4,5,3,4][i],masonry:[0xc76539,0xe7b78a,0x9b3e32,0x966853,0xd57248,0xa1583a,0xe1bf92][i],
        trim:[0x34516a,0x155750,0x654743,0x1e3d4d][i%4],
        glazing:sample(panes[i%4]),shop:sample(shops[i%3]),
        awning:[0x325b92,0x16685c,0xa53137][i%3],stripes:i%3!==1,balcony:i%3!==0});
    }
    blocks.mount(row,'Platform · brick row, projecting awnings and iron balconies');
    glass.mount(row,'Platform · inset windows',windows);
  }
}
