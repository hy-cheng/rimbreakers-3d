import type { CanvasTexture, Object3D, Texture } from 'three';
import { Concrete } from './coastConcrete';
import { Paint, type Point } from './platformMesh';
import { summerLeaves, foliage } from './summerLeaves';
import { fanBank } from './arenaFans';

// Leave a narrow downhill sightline through the much wider court openings.
// The buildings change sides along the descent so the view opens in stages.
export function lowerTown(root:Object3D, id:'quartier'|'blocs'|'palmcove', sea:number, map:Texture,finish:CanvasTexture){
  const estate=id==='blocs', hillside=id==='palmcove';
  let treeSeed=512;
  const treeRand=()=> (treeSeed=treeSeed*16807%2147483647)/2147483647;
  const canopy=summerLeaves(treeRand);
  for(const s of hillside?[-1]:[-1,1]){
    const group=fanBank(root,'z',s*13);
    if(s===1)group.rotation.y=Math.PI;
    const slab=new Concrete(finish),forms=new Paint(), walls=new Paint(), leaves=new Paint();
    let seed=(estate?3157:4613)+s*431;
    const rand=()=> (seed=seed*16807%2147483647)/2147483647;
    const cream=0xf3d6ad, iron=0x454953;
    function house(x:number,z:number,w:number,h:number,cell:number,flat:boolean){
      const y=sea-1,d=5+rand()*3;
      const a=x-w/2,b=x+w/2;
      const u=cell%4*.25,v=cell<4?0:.54;
      const light=z<-54?1.21:1;
      const top=h-(flat?0:.4);
      slab.box(x,(top+y)/2,z-d/2,w-.08,top-y,d-.08,0xcdb799);
      walls.skin([a,y,z],[b,y,z],[b,top,z],[a,top,z],u+.004,v+.005,u+.246,v+(flat?.455:.529),light);
      for(const edge of [a,b]){
        walls.skin([edge,y,z-d],[edge,y,z],[edge,top,z],[edge,top,z-d],
          u+.004,v+.007,u+.244,v+(flat?.453:.527),edge===a?.78:.62);
        forms.post(edge,z+.044,y,top,.069,0x957961);
      }
      slab.box(x,top,z-d/2,w+.23,.19,d+.25,cream);
      if(flat){
        // Projecting balcony slabs cast a strong horizontal line at this range.
        for(let floor=1;floor<=3;floor++){
          const y0=top-(top-y)*floor/4;
          slab.box(x,y0,z+.28,w,.14,.68,cream);
          forms.box(x,y0+.78,z+.59,w,.046,.056,iron);
          for(let k=0;k<=6;k++)forms.post(a+k*w/6,z+.59,y0,y0+.78,.035,iron);
          if((cell+floor)%3===0){
            forms.box(x-w*.17,y0+.72,z+.64,1.28,.89,.065,cell%2?0x876f64:0x707d80);
            forms.box(x+w*.06,y0+.64,z+.64,1,.75,.065,0xbdb5a4);
          }
        }
        slab.box(x,top+.14,z,w+.14,.32,.17,0xdcccb6);
        forms.box(x+w*.19,top+.64,z-d*.6,2.5,1.19,2.3,0xe1c7a8);
        forms.box(x+w*.19,top+1.26,z-d*.6,2.73,.15,2.54,0x958477);
        for(let i=0;i<3;i++)forms.post(x-w*.33+i*.55,z-1.4,top,top+.72,.16,iron);
      }else{
        const roof=[0xbb5c3d,0xd4744d,0xa74e33,0xd1895b][cell%4];
        const ridge=z-d*.5;
        forms.quad([a-.16,top,z+.2],[b+.16,top,z+.2],[b-.5,h+.95,ridge],[a+.5,h+.95,ridge],roof);
        forms.quad([a+.5,h+.95,ridge],[b-.5,h+.95,ridge],[b+.16,top,z-d-.2],[a-.16,top,z-d-.2],roof,.61);
        for(const sign of [-1,1]){
          const e=x+sign*(w/2+.16),peak:Point=[e-sign*.66,h+.95,ridge];
          forms.quad([e,top,z+.2],[e,top,z-d-.2],peak,peak,roof,.76);
        }
        for(let j=1;j<18;j++){
          const f=j/18;
          forms.rod([a-.16+f*(w+.32),top+.03,z+.2],[a+.5+f*(w-1),h+.98,ridge],.042,0xd77a53,.042,4);
        }
        forms.rod([a+.5,h+1,ridge],[b-.5,h+1,ridge],.095,0xe78956);
        forms.box(x-w*.23,h+.94,ridge,1.04,1.63,.82,cream);
        forms.box(x-w*.23,h+1.77,ridge,1.23,.17,1,roof);
      }
      if(rand()<.64){
        const mast=x+w*.23;
        forms.post(mast,z-1.4,h,h+2.57,.042,iron);
        for(let j=0;j<3;j++)forms.box(mast,h+2+j*.22,z-1.4,1.54-j*.41,.045,.045,iron);
      }
    }
    const first=estate?28:hillside?44:36;
    // Cross streets are connected by stairs in town and a sloped road in Palm Cove.
    const ground=estate?2.88:hillside?-6.85:-7.4;
    if(hillside)group.position.x=5;
    // [left setback, right setback, left roof, right roof] in metres.
    // The bend below the villas breaks up the long, straight downhill road.
    const profile=estate?[[6,8,10,7],[9,3.6,12,7],[3,6,5,8]]
      :hillside?[[4,4,1,2],[7,.7,1.4,.6],[2,5,-1,2]]
      :[[2.4,3.5,4.9,2],[4.7,1.6,3,.2],[1.2,6,-2,3]];
    for(let row=0;row<profile.length;row++){
      const z=-first-13*row;
      const level=ground+(sea+.84-ground)*row/3;
      const next=ground+(sea+.84-ground)*(row+1)/3;
      if(hillside){
        const bend=[0,-3,2,0];
        const lane=(j:number,d:number):Point=>[bend[j]+d,ground+(sea+.84-ground)*j/3,-first-13*j];
        forms.quad(lane(row,-2.85),lane(row,2.85),lane(row+1,2.85),lane(row+1,-2.85),0x766f70);
        for(const sign of [-1,1]){
          forms.quad(lane(row,sign*2.85),lane(row,sign*33),lane(row+1,sign*33),lane(row+1,sign*2.85),0xc3b39d);
          forms.rod(lane(row,sign*2.85),lane(row+1,sign*2.85),.12,cream);
        }
      }else{
        slab.box(0,(sea+level)/2-.53,z-4.5,65,level-sea+1,9,0xba9d80);
        slab.box(0,level-.06,z-4.5,65,.11,8.95,0xb9aa95);
        for(let j=0;j<16;j++){
          const y=level+(next-level)*j/16;
          slab.box(0,(y+sea)/2-.52,z-9.125-j*.25,65,y-sea+1,.26,0xc3b39d);
        }
      }
      for(const sign of [-1,1]){
        const right=sign>0;
        let edge=profile[row][Number(right)];
        const high=profile[row][2+Number(right)];
        if(row===1||(row===0 && sign===s)){
          const x=sign*(edge+.55),v=z+(row===0?-.1:1.24),y=high-.9;
          forms.rod([x,level,v],[x+.25,y,v],.17,0x614432,.09);
          for(let j=0;j<8;j++){
            const u=x+Math.sin(j*2.4)*1.15,b=v+Math.cos(j*2.4)*.9,t=y+.79*Math.cos(j*4);
            forms.rod([x,y-2,v],[u,t,b],.085,0x75533b,.038);
            foliage(leaves,u,t,b,1.53,.83+.2*Math.cos(j*4),treeRand);
          }
        }
        for(let i=0;i<3;i++){
          const w=(estate?7:5)+rand()*2;
          const h=i===0?high:level+7+rand()*7;
          const flat=estate&&(i===0||rand()<.6);
          const cell=(row+i+(right?1:0)+(s===1?2:0))%4+(flat?4:0);
          house(sign*(edge+w/2),z-rand()*.95,w,h,cell,flat);
          edge+=w+.32+rand()*.51;
        }
      }
    }
    slab.box(0,sea+.23,-first-41,68,1.16,4.1,0x9e8a71);
    for(let j=-14;j<=14;j++){
      slab.box(2.3*j,sea+.93,-first-42.9,2.25,.3,.4,cream);
      if(j%4===0)forms.post(2.3*j,-first-42.42,sea+.8,sea+1.6,.14,iron);
    }
    leaves.mount(group,'Lower town canopy',canopy);
    slab.mount(group,'Lower town concrete');
    forms.mount(group,'Lower town Ã‚Â· alleys and rooflines');
    walls.mount(group,'Lower town Ã‚Â· stepped facades',map);
  }
}
