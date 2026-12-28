import { chainLink } from './chainLink';
import { Mesh, PlaneGeometry, type Object3D } from 'three';
import { Paint, type Point } from './platformMesh';
import { addFan, fanBank, type Artwork } from './arenaFans';
const iron=0x303441,rust=0x985d42,cement=0xb6a698;

export function undertow(root:Object3D,art:Artwork){
  const bank=fanBank(root,'z',-10), p=new Paint(), murals=new Paint();
  const at=(x:number,y:number,d:number):Point=>[x,y,-17.4-.008*x*x-.21*x+d];
  for(let x=-64;x<64;x+=2){
    for(const d of [-4.5,-2.25,0,2.25,4.5]){
      const a=at(x,8.5,d), b=at(x+2,8.5,d);
      p.quad(a,b,at(x+2,9.42,d),at(x,9.42,d),0x675a53);
      p.quad(a,b,at(x+2,8.5,d+.46),at(x,8.5,d+.46),0x393337);
      p.rod(at(x,8.6,d+.57),at(x+2,8.6,d+.57),.065,0x49434a);
    }
    for(const y of [9.4,9.97])p.quad(at(x,y,-5),at(x+2,y,-5),at(x+2,y,5),at(x,y,5),y<9.5?0x514845:0x686570);
    for(const s of [-5,5]){
      p.quad(at(x,9.38,s),at(x+2,9.38,s),at(x+2,10.26,s),at(x,10.26,s),cement);
      p.rod(at(x,9.5,s),at(x+2,9.5,s),.062,0x655859);
      p.rod(at(x,10.22,s),at(x,11,s),.045,iron);
      for(const y of [10.55,10.98])p.rod(at(x,y,s),at(x+2,y,s),.04,iron);
      if(x%16===0){
        p.rod(at(x,10,s),at(x,14,s),.083,iron,.045);
        p.rod(at(x,14,s),at(x,14.25,s*.67),.045,iron);
        p.box(...at(x,14.24,s*.67),.35,.14,.82,0x616575);
      }
    }
  }
  for(let i=-4;i<=4;i++){
    const x=i*14+3,z=at(x,0,0)[2];
    p.box(x,-1.15,z,5,1.5,7,0x665c59);
    p.box(x,2.25,z,3.7,5.4,4.8,cement);
    for(const s of [-1,1]){
      p.quad([x-1.85,4.94,z+s*2.4],[x+1.85,4.94,z+s*2.4],[x+2.65,8,z+s*4.6],[x-2.65,8,z+s*4.6],0x968478);
      p.quad([x+s*1.85,4.94,z-2.4],[x+s*1.85,4.94,z+2.4],[x+s*2.65,8,z+4.6],[x+s*2.65,8,z-4.6],0x665a55);
      const f=z+s*2.41,u=i===0?.295:i%2===0?.58:0;
      murals.skin([x-1.85,-.42,f],[x+1.85,-.42,f],[x+1.85,4.95,f],[x-1.85,4.95,f],u,0,u+.42,1);
      p.box(x,8.24,z+s*2.3,5.4,.54,4.61,0x776961);
      p.post(x-1.96,z+s*1.91,-.4,5.2,.11,rust);
      for(let j=0;j<5;j++)p.post(x-1.96,z+s*1.91,j,j+.08,.14,iron);
    }
  }
  p.mount(bank,'Undertow · curved motorway, girders and drainpipes');
  murals.mount(bank,'Undertow · painted piers',art.get('undertow-mural')!);
  for(const across of [true,false])for(const s of [-1,1]){
    const depth=s*(across?16.2:10.8),end=across?10.8:16.2;
    const group=fanBank(root,across?'x':'z',depth);
    const steel=new Paint(), paint=new Paint();
    const point=(u:number,y:number,d=0):Point=>across?[depth+d,y,u]:[u,y,depth+d];
    const n=across?8:12;
    const mesh=new Mesh(new PlaneGeometry(end*2,2.7),chainLink());
    mesh.position.set(...point(0,1.79));
    if(across)mesh.rotation.y=Math.PI/2;
    mesh.renderOrder=3;
    group.add(mesh);
    for(let i=0;i<n;i++){
      const a=-end+i*2.7,b=a+2.7;
      steel.rod(point(a,0),point(a,3.24),.051,iron);
      steel.rod(point(a,.4),point(a,.54),.077,rust);
      for(const y of [1,2,3])steel.rod(point(a,y),point(a,y+.05),.064,0x787676);
      for(const h of [.46,3.14])steel.rod(point(a,h),point(b,h),.043,iron);
      steel.box(...point((a+b)/2,.21),across?.34:2.69,.46,across?2.69:.34,cement);
      paint.skin(point(a,0,-s*.175),point(b,0,-s*.175),point(b,.42,-s*.175),point(a,.42,-s*.175),0,.68,1,1);
      if(i%3===0)steel.rod(point(a,.48),point(b,3.12),.024,iron);
      if(i%3!==1||Math.abs(a)<2)continue;
      for(let j=0;j<3;j++){
        const [x,y,z]=point(a+.46+j*.84,-.01,-s*(.57+j%2*.2));
        steel.post(x,z,-.015,-.011,.32,0x756458,0);
        addFan(group,j===1?'park-crowd':'block-crowd',(i*3+j+3+s)%10,x,y,z,Math.atan2(-x,-z),1.71+j*.06,.88,j===2);
      }
    }
    paint.mount(group,'Tagged kick plates',art.get('undertow-mural')!);
    steel.mount(group,'Galvanised gate frames');
  }
  port(root);
  boatyard(root);
}

function port(root:Object3D){
  const p=new Paint();
  for(let i=-40;i<=40;i++){
    const x=i*1.3,z=-29+Math.sin(i*71);
    p.rod([x-1,-1.6,z],[x+.3,.34+Math.sin(i*21)*.4,z+.8],.78,0xa9a298,.42,5);
    p.rod([x-.5,-.31,z+1],[x+.3,-.74,z-1],.54,0xd2c7af,.49,5);
  }
  p.box(-41,-.98,-44,44,2,23,0x706562);
  for(const x of [-47,-30]){
    const blue=0x35698a;
    for(const s of [-1,1]){
      for(const d of [-1,1])p.rod([x+3*s,0,-42+2*d],[x+s,11,-42+d],.29,blue);
      p.rod([x,10,-42+s],[x+9,16,-42+s],.21,blue);
      p.rod([x-4,10,-42+s],[x+9,16,-42+s],.12,blue);
      p.rod([x+9,16,-42+s],[x+9,5,-42+s],.03,iron);
    }
    p.box(x,10,-42,9,.77,3,blue);
    p.box(x-3,11,-42,2,1.28,2.6,0xffcc67);
    p.box(x+9,5,-42,1,.51,2.4,rust);
  }
  p.mount(root,'Breakwater and cargo cranes');
}

function boatyard(root:Object3D) {
  for(const side of [-1,0,1]){
    const group=fanBank(root,side?'x':'z',side?side*16:11);
    group.position.set(side*19,0,side?0:14);
    group.rotation.y=side?-side*Math.PI/2:Math.PI;
    const p=new Paint();
    p.box(0,-.9,-5,41,1.76,12,0x8d8275);
    for(let i=-2;i<=2;i++){
      const x=i*7.6;
      if((side===1&&i<1)||i===-2)continue;
      const h=i===1?6.4:4.9;
      const paint=[0xe0b38b,0xe8d5b6,0xb66041,0xe9daba][i+1];
      p.box(x,h/2,-4,7.52,h,8,paint);
      p.box(x,h,-4,7.63,.23,9,rust);
      p.box(x,h-.16,.04,7.5,.22,.1,0x7e6353);
      p.box(x,.43,.03,7.55,.86,.09,0x6e7271);
      p.box(x,1.66,.14,4.71,3.35,.23,iron);
      for(let j=0;j<24;j++)p.box(x, .07+j*.133,.28,4.32,.12,.09,i%2?0x39617a:0x4d6869);
      for(let j=-2;j<=2;j++){
        p.box(x+j*1.32,h-1,.09,1.22,.83,.13,0xf1dfbf);
        for(const k of [-1,1])p.box(x+j*1.32+k*.29,h-1,.18,.52,.68,.06,0x35495a);
      }
      p.post(x-3.45,.18,0,h,.086,iron);
      for(const y of [.2,2,4])p.post(x-3.45,.18,y,y+.11,.116,0x72685e);
      for(let j=0;j<4;j++){
        const a=x+2.8-(j%2)*.96,b=Math.floor(j/2)*.63;
        p.box(a,b+.31,1.3,.91,.61,1.12,0x855232);
        for(let k=0;k<4;k++)p.box(a,b+.08+k*.15,1.88,.91,.123,.04,0xc28b52);
        for(const d of [-.38,.38])p.box(a+d,b+.31,1.92,.06,.63,.05,iron);
      }
      p.post(x-2.82,1.29,0,1,.31,0x9f4334);
      for(const y of [.23,.69,.96])p.post(x-2.82,1.29,y,y+.052,.33,iron);
      p.post(x-2.82,1.29,1,1.01,.31,0x785345,0);
    }
    p.mount(group,'Port repair shops and lobster crates');
  }
}
