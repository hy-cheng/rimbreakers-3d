import { Group, type Object3D, type Texture } from 'three';
import { courtsideSection } from './courtside';
import { Facades } from './facades';

// The park ends at an avenue running past each basket. Storefronts face
// the curb on those avenues and the shaded footpath along the sidelines.
export function parkBlocks(root: Object3D, shops: Texture) {
  let seed=35345;
  const random=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  const trim=[0x334758,0xd1ae83,0x225756,0x6b2b34];
  const brick=[0xa3563c,0xd2af81,0x884b38,0xbe7042];
  const iron=0x233348;
  for(const axis of ['x','z'] as const)for(const s of [-1,1]){
    const avenue=axis==='x', face=avenue?31.35:22.65, n=avenue?5:4;
    const side=courtsideSection(root,axis,s*face);
    const street=new Group();
    street.position[axis]=s*face;
    street.rotation.y=avenue?-s*Math.PI/2:s>0?Math.PI:0;
    side.add(street);
    const shop=new Facades(),details=new Facades();
    const half=avenue?26.5:22.9;
    const order=avenue?(s>0?[0,3,1,2,0]:[1,0,2,3,1]):s>0?[3,2,0,1]:[0,2,1,3];
    // Stone pavement, deep door shadow and recessed crossings.
    details.block(0,-.075,-1.25,half*2+.4,.205,8.1,0xb4a89b);
    details.block(0,.046,-.3,half*2,.021,3.4,0x877983);
    for(let k=-Math.floor(half);k<=half;k+=2)details.block(k,.035,1.98,.025,.012,1.51,0x7f7372);
    for(const x of [-1,1]){
      const len=avenue?12:8;
      // Return buildings around the intersection are set further back.
      details.block(x*(half+len*.5),-.126,-2,len,.158,14,0x7c7a84);
      if (!avenue) {
        // Close the view down the cross street between the two rows. Keep
        // a strip of pavement under these shops for the low sideline lens.
        const mid = x*27.2, a = mid-6.35, b = mid+6.35, h = x*s>0 ? 18.2 : 15.7;
        const kind = x*s>0 ? 3 : 2;
        details.block(mid,-.17,-6,15,.2,21,0x62616c);
        details.block(mid,-.014,-10.3,13,.087,4.1,0xb0a697);
        shop.quad([a,0,-11.4],[b,0,-11.4],[b,h,-11.4],[a,h,-11.4],
          0xe1e8ff,.67,[kind*.25,.0,(kind+1)*.25,1]);
        details.block(mid,h,-12,12.97,.33,2.06,trim[kind]);
        details.block(mid,h+.57,-14,6.4,1.2,3.1,brick[kind]);
        details.block(mid,3.76,-10.77,11.95,.4,1.38,trim[kind]);
      }
    }

    let left=-half;
    for(let i=0;i<n;i++){
      const end=i===n-1?half:half*(2*(i+1)/n-1)+(random()-.5)*1.9;
      const w=end-left, x=(end+left)/2, z=-.33-1.34*random();
      const kind=order[i], mirrored=(s<0)!==(i%2===0);
      const height=15.35+3.9*random(), floor=.217*height, top=height+.05;
      const shade=(avenue? s>0?.94:.68 : s>0?.67:.83)*(.85+.24*random());
      // The source is an orthographic elevation. Wrap the front, the deep
      // side returns and the pitched awning separately. Do not stretch a
      // single panorama across the street.
      const u0=.25*(kind+(mirrored?.995:.005)), u1=.25*(kind+(mirrored?.005:.995));
      const a=left,b=end;
      const tint=[0xdedfec,0xfffff3,0xf3effa,0xffefd9][(i+(avenue?0:1))%4];
      shop.quad([a,.04,z],[b,.04,z],[b,top,z],[a,top,z],tint,shade,[u0,0,u1,1]);
      for(const edge of [a,b]){
        shop.quad([edge,.04,z-10],[edge,.04,z],[edge,top,z],[edge,top,z-10],
          0xdce0f6,shade*.56,[u0,0,u1,1]);
      }
      details.block(x,top-.12,z-4.95,w,.27,10.61,trim[kind],shade);
      details.block(x,top+.09,z-.04,w+.05,.14,.7,0xe3cfab,shade);
      details.block(x,top+.62,z-3.8,w*.56,1.1,3.55,brick[kind],shade);
      const dir=mirrored?-1:1,mid=x-.113*w*dir;
      const f=mid-.353*w, g=mid+.353*w;
      const ul=.25*(kind+(mirrored?.725:.043)), ur=.25*(kind+(mirrored?.043:.725));
      shop.quad([f,floor-.97,z+1.5],[g,floor-.97,z+1.5],[g,floor,z+.02],[f,floor,z+.02],
        0xffffff,shade,[ul,.796,ur,.837]);
      shop.quad([f,floor-1.19,z+1.5],[g,floor-1.19,z+1.5],[g,floor-.97,z+1.5],[f,floor-.97,z+1.5],
        0xf3f4ff,shade*.85,[ul,.836,ur,.854]);
      details.block(mid,floor-.95,z+.75,w*.703,.085,1.46,trim[kind],.53*shade);

      // Balconies, planter boxes and bay sills move independently of the masonry.
      for(let j=0;j<4;j++){
        const y=top-height*(.266+j*.171),span=w*.408;
        details.block(x,y,z+.48,span,.099,1.05,iron,shade);
        details.block(x,y+.9,z+.96,span,.056,.066,0x374659,shade);
        for(let k=-4;k<=4;k++)details.block(x+span*k/8,y+.45,z+.96,.037,.9,.037,iron,shade);
        for(const edge of [-1,1]) {
          const sx=x+.31*w*edge;
          details.block(sx,y+.045,z+.14,.175*w,.124,.33,0xf5dbc1,shade);
          if(random()<.23){
            details.block(sx,y+.31,z+.255,1.09,.48,.54,0x99a4ac,shade);
            details.block(sx,y+.29,z+.54,.96,.31,.026,0x394657,shade);
          }
        }
      }
      for(const p of [-1,0,1]){
        const px=mid+p*w*.228;
        details.block(px,.31,z+.37,w*.16,.54,.66,trim[kind],shade);
        details.block(px,.59,z+.37,w*.17,.088,.75,0xa49875,shade);
        for(let k=-2;k<=2;k++){
          const size=.29+.26*random();
          details.block(px+k*w*.033,.65+.086*random(),z+.37,size*.93,size*.81,size,
            [0x57842f,0x7b9c35,0x4d7138,0x91b647,0x63803a][k+2],shade);
        }
      }
      left=end;
    }
    shop.mount(street,'Park block · shopfronts, party walls and awnings',shops);
    details.mount(street,'Park block · cast iron, cornices and planters');
  }
}
