import { Concrete } from './coastConcrete';
import { washing } from './streetWear';
import type { CanvasTexture, Object3D, Texture } from 'three';
import { Paint } from './platformMesh';
import { fanBank } from './arenaFans';

// Continue the headland past both baskets, keeping the bay on the downhill side.
export function district(root:Object3D,id:string,sea:number,wall:Texture,finish:CanvasTexture){
  const port=id==='undertow', hills=id==='palmcove';
  let seed=3147;
  const r=()=> (seed=seed*16807%2147483647)/2147483647;
  const sand=0xe7c399, iron=0x354255;
  const land=new Concrete(finish);
  const block=(x:number,z:number,w:number,d:number,h:number,c:number)=>
    land.box(x,(sea+h)/2-.25,z,w,h-sea+.5,d,c);
  if(port||hills)block(0,43,144,60,-.18,0xb9a482);
  else for(const side of [-1,1])block(side*52,43,40,60,-.18,0xb9a482);
  for(const s of [-1,1]){
    block(45*s,.1,51,26.4,-.12,0x928b7c);
    block(41*s,-17,43,8,port?-.37:-.23,0xb9a281);
    for(let k=0;k<6;k++){
      const x=s*(25+k*6.6),d=4+r()*9;
      const top=port?-.61:sea+1+r()*2;
      block(x,-20-d/2,6.75,d,top,0xbaad92);
      for(let j=0;j<12;j++){
        const u=x+r()*7-3.5,v=-20-d-r()*2;
        land.rod([u,sea-.7,v],[u+.8,sea+r()*1.5,v-.7],1.6,0xe3ceb0,.71,5);
        land.box(u,sea+.045,v-1.9,1.3+r(),.025,.25,0x9fd9dc);
      }
    }
  }
  if(!port){
    const z=hills?-44:id==='blocs'?-28:-36;
    block(0,z+1,91,2,sea+.85,0xaf967c);
    block(0,(z-13)/2,79,-z-13,sea+.26,0xaa9275);
    if(!hills)block(0,(-z+13)/2,79,-z-13,sea+.26,0xaa9275);
  }
  if(port||hills)for(let i=-8;i<=8;i++){
    const x=i*4;
    block(x,29,3.99,6,1.7,0xc1a383);
    land.box(x,1.84,26,4,.25,.52,sand);
    land.post(x,26,1.86,2.84,.045,iron);
    land.box(x,2.82,26,4,.07,.09,iron);
  }
  land.mount(root,'Coastal headland and sea wall');

  for(const s of [-1,1]){
    const end=fanBank(root,'x',s*18.6),slab=new Concrete(finish),p=new Paint(),worn=new Paint();
    end.rotation.y=-s*Math.PI/2;
    end.position.x=s*(hills&&s===-1?30:20);
    const street=hills&&s===-1?3.68:-.08;
    slab.box(0,street-.23,-4,36,.45,8,0x727078);
    if(street>0)slab.box(0,street/2-.46,-6,36,street+.1,12,0xbc9e7b);
    for(let i=-8;i<=8;i++){
      p.box(i*2,street,-4,.96,.022,.1,0xe1d6b6);
      for(const v of [-.3,-7.68])slab.box(i*2,street+.12,v,1.98,.26,.54,0xd1bfa8);
    }
    for(let k=0;k<2;k++){
      const width=8+k*2;
      for(let j=-2;j<=2;j++){
        if(hills && s===1 && j===-1)continue;
        const u=width*j+1.2*r(),v=-12-k*14;
        const floor=street+(k===1?1.4:0);
        const levels=(port?1:hills?2:3)+Math.floor(r()*(k+2));
        const h=levels*2.9;
        const stucco=[0xffcb92,0xc89176,0xf0d4b2,0xe0a384,0xf1b765,0xd3baa3][Math.floor(r()*6)];
        slab.box(u,(floor+h+sea)/2,v-4,width-.39,floor+h-sea,8,stucco);
        if(!k){
          const left=u-width*.5+.2,right=u+width*.5-.2,face=v+.012;
          const top=floor+2.69;
          const t=port?.756:hills?.505:.005;
          const l=(j+2)*.117;
          worn.skin([left,floor,face],[right,floor,face],[right,top,face],[left,top,face],l,t,l+.52,t+.236);
          if(!port && j%2===0)washing(p,u,floor+3.43,face+.37,1,j+3,6);
          p.post(left+.18,v+.16,floor,floor+h,.09,0x71534a);
          p.box(u,top,v+.13,width-.38,.17,.33,0xc4a07e);
        }
        p.box(u,floor+h,v-4,width,.26,8.3,port?iron:0xa34f36);
        p.box(u+width*.22,floor+h+.52,v-3,1,.95,.73,sand);
        p.box(u+width*.22,floor+h+1,v-3,1.18,.18,.92,0x925644);
        for(let l=0;l<levels;l++){
          const y=floor+l*2.9+1.44;
          for(let b=-1;b<=1;b++){
            const x=u+b*width*.29;
            const shade=[0x343543,0x566372,0x3e5662,0x324353][Math.floor(r()*4)];
            p.box(x,y,v,1.39,1.91,.21,0xffdeb9);
            p.box(x,y,v+.12,1.19,1.7,.09,shade);
            p.box(x,y,v+.2,.063,1.7,.07,sand);
            p.box(x,y-.91,v+.19,1.56,.13,.4,sand);
            if(r()<.38)p.box(x,y+.61,v+.27,1.54,.47,.52,r()<.5?0xc76044:0x58798b);
          }
        }
      }
    }
    for(const u of [-15,-6.8,5.3,14]){
      const v=-8-r()*2;
      const h=4+r()*3;
      p.rod([u,street,v],[u+.5,street+h,v],.2,0x604335,.11);
      for(let i=0;i<6;i++){
        const a=i*2.4,x=u+.5+Math.cos(a)*1.45,z=v+Math.sin(a)*1.22;
        const y=street+h+r()*1.6;
        p.rod([u+.33,street+h*.6,v],[x,y,z],.096,0x684337,.05);
        p.rod([x,y-.78,z],[x,y,z],.6,0x374d33,1.91,7);
        p.rod([x,y,z],[x,y+.78,z],1.91,i%2?0x788836:0x527043,.62,7);
      }
    }
    worn.mount(end,'Lower street · washed stucco and paste-ups',wall);
    slab.mount(end,'Hillside concrete');
    p.mount(end,'Hillside street and umbrella pines');
  }
}
