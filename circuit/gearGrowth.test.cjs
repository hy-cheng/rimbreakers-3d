const {test}=require('node:test');
const assert=require('node:assert/strict');
// The real driver, skinned athlete and garments, with no browser or WebGL.
// Every sample advances the post at 60 Hz.
const {outputFiles}=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
export {createGearGrowth} from './gearGrowth';
export {createDriver} from '../play/driver';
export {gameAthlete} from '../play/size';
export {makeModel} from '../toon/rig';
export {createPaint} from '../toon/paint';
export {uniform} from '../toon/roster';
export {Joint,armJoint,digitIndex} from '../toon/mesh';
export {default as cuts} from '../toon/cuts.json';
export {EWebAction as A,PlayPhase as P} from '../../sim/types';
export {Vector3} from 'three';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={};
const ctx=new Proxy({},{get:(o,k)=>o[k]??(()=>ctx)});
const document={createElement:()=>({getContext:()=>ctx})};
new Function('module','require','document','Path2D',outputFiles[0].text)(mod,require,document,class{constructor(){return ctx}});
const {createGearGrowth,createDriver,gameAthlete,makeModel,createPaint,uniform,Joint,armJoint,digitIndex,cuts,A,P,Vector3}=mod.exports;
const people=['mina_takahashi','malik'];

function stage(id,slot=0){
  const b=gameAthlete(id),paint=createPaint(),driver=createDriver(b);
  const model=makeModel(b,uniform(0),paint,cuts.dani);
  model.group.scale.setScalar(b.unit);
  const floor={id,index:slot,team:0,x:5,y:0,z:0,vx:0,vy:0,faceX:-1,faceY:0,pose:'None',actionId:A.PostBackDown,
    actionSerial:1,actionPartner:1,actionSide:1,actionAge:0,actionSpan:.6,actionPhase:0,actionFlags:0,
    hold:0,air:0,stun:0,down:0,lay:0,crossAge:0,hand:1,shotCue:0,dribble:0,dribblePhase:0};
  const guard={...floor,id:id==='malik'?'mina_takahashi':'malik',index:1,team:1,actionId:A.Contest,actionPartner:0,x:5.78};
  const s={players:[floor,guard],owner:0,team:0,courtLen:28,courtWid:15,rimInset:1.5,phase:P.Carry,
    ballX:5,ballY:.3,ballZ:.8,live:0,freeze:0,human:0};
  const actor={b,model,floor,frame:undefined};
  return {b,model,actor,s,
    sample(tick){
      s.live=tick/60;floor.actionAge=tick/60;floor.actionPhase=tick%36/36;
      floor.dribblePhase=tick%36/36;floor.dribble=floor.dribblePhase;
      actor.frame=driver.sample(s,floor);
      return actor.frame;
    },
    // The same order as the cast: placement and the original frame.
    draw(){
      const f=actor.frame;
      model.group.position.copy(f.origin).multiplyScalar(b.unit);
      model.apply(f.pose,s.live,f.speed,f.turn,f.lift,f.expression,f.inertia);
      model.group.updateMatrixWorld(true);
      const skins=new Set();
      model.group.traverse(o=>{if(o.skeleton)skins.add(o.skeleton);});
      for(const k of skins)k.update();
      return model;
    },
    dispose(){model.dispose();paint.dispose();}
  };
}
const cue=(age,more={})=>({id:'highRise',slot:0,tier:3,age,duration:Infinity,phase:'post',serial:1,...more});
// Skin with the palette the GPU receives. Three's getVertexPosition reads the
// bones instead and would miss this effect entirely.
function skinned(mesh,i,out){
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes,{boneMatrices:m}=mesh.skeleton;
  const p=new Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.bindMatrix);
  let x=0,y=0,z=0,total=0;
  for(let k=0;k<4;k++){
    const w=skinWeight.getComponent(i,k),b=skinIndex.getComponent(i,k)*16;
    if(!w)continue;
    total+=w;
    x+=w*(m[b]*p.x+m[b+4]*p.y+m[b+8]*p.z+m[b+12]);
    y+=w*(m[b+1]*p.x+m[b+5]*p.y+m[b+9]*p.z+m[b+13]);
    z+=w*(m[b+2]*p.x+m[b+6]*p.y+m[b+10]*p.z+m[b+14]);
  }
  return out.set(x/total,y/total,z/total).applyMatrix4(mesh.bindMatrixInverse);
}
function palette(model){
  const out=new Map();
  for(const [i,bone] of model.body.skeleton.bones.entries())
    out.set(i+' '+bone.name,Array.from(model.body.skeleton.boneMatrices.slice(i*16,i*16+16)));
  return out;
}
const fixed=/^\d+ (wrist|finger|metacarpal|upperleg|lowerleg|foot|toe|root|pelvis)/;
const headTop=model=>model.head.root.localToWorld(new Vector3(0,8.4,0)).y;
const local=frame=>frame.pose.map(p=>[...p.at.toArray(),...p.rotation.toArray()]);
const width=f=>f.pose[Joint.LArm].at.distanceTo(f.pose[Joint.RArm].at);

for(const id of people){
  test(id+' gains stature by tier and holds every contact through the post',()=>{
    const scene=stage(id),growth=createGearGrowth();
    try{
      for(const [i,inches] of [12,15,18].entries()){
        const range=[Infinity,-Infinity];
        for(let t=0;t<=108;t++){
          const frame=scene.sample(t);
          growth.paint(scene.actor,[],false);
          const plain=palette(scene.draw()),base=headTop(scene.model);
          const before=JSON.stringify([local(frame),frame.origin,frame.ball]);
          const shown=growth.paint(scene.actor,[cue(t,{tier:i+1})],false);
          assert.equal(JSON.stringify([local(frame),frame.origin,frame.ball]),before);
          const grown=palette(scene.draw()),gain=(headTop(scene.model)-base)/.0254;
          for(const [name,m] of grown){
            assert.ok(m.every(Number.isFinite),name);
            if(fixed.test(name))for(let k=0;k<16;k++)assert.ok(Math.abs(m[k]-plain.get(name)[k])<1e-6,name+' '+t);
          }
          assert.ok(gain<=inches+.05,'height '+gain);
          if(t>=16){range[0]=Math.min(range[0],gain);range[1]=Math.max(range[1],gain);}
          if(shown){
            assert.notEqual(shown,frame);
            assert.deepEqual(shown.ball,frame.ball);
            for(const side of [-1,1])for(const j of [armJoint(side)+2,digitIndex(side,3)])
              assert.deepEqual(shown.pose[j].at,frame.pose[j].at);
            assert.ok(Math.abs(headTop(scene.model)-(frame.origin.y+shown.pose[Joint.Head].at.y)*scene.b.unit)<.35);
          }
        }
        console.log(id,'tier',i+1,'held gain in',range.map(x=>x.toFixed(2)).join('-'));
        assert.ok(range[0]>inches*.85);
      }
    }finally{growth.dispose();scene.dispose();}
  });

  test(id+' surges, holds, recovers smoothly and leaves the rig exactly as found',()=>{
    const scene=stage(id),growth=createGearGrowth();
    try{
      scene.sample(40);
      const before=palette(scene.draw()),top=headTop(scene.model);
      const update=scene.model.body.skeleton.update;
      const show=(c,reduced=false)=>{
        const f=growth.paint(scene.actor,c?[c]:[],reduced);scene.draw();
        return {gain:headTop(scene.model)-top,width:f?width(f):width(scene.actor.frame)};
      };
      const run=reduced=>Array.from({length:61},(_,t)=>show(cue(t),reduced));
      const live=run(false);
      assert.ok(live[8].gain>.16&&live[16].gain>.38);
      const peak=Math.max(...live.map(x=>x.width));
      assert.ok(peak>live[50].width*1.005&&Math.abs(live[40].width-live[60].width)<1e-9);
      for(let i=1;i<61;i++)assert.ok(live[i].gain>=live[i-1].gain-1e-9&&live[i].gain-live[i-1].gain<.05);
      const out=Array.from({length:13},(_,k)=>show(k<12?cue(60+k,{duration:72}):undefined));
      assert.ok(Math.abs(out[0].gain-live[60].gain)<1e-9);
      for(let i=1;i<13;i++)assert.ok(out[i].gain<=out[i-1].gain&&out[i-1].gain-out[i].gain<.06);
      assert.deepEqual(palette(scene.model),before);
      assert.equal(headTop(scene.model),top);
      assert.equal(scene.model.body.skeleton.update,update);
      // Calm motion reaches the same size with no pump past it.
      growth.reset();
      const soft=run(true);
      for(let i=1;i<61;i++)assert.ok(soft[i].width>=soft[i-1].width-1e-9);
      assert.ok(Math.abs(soft[60].gain-live[60].gain)<1e-9);
    }finally{growth.dispose();scene.dispose();}
  });
}

test('width levels off by tier while the elbows stay clear and never pop',()=>{
  for(const id of people)for(const side of [1,-1]){
    const spans=[];
    for(const tier of [1,2,3]){
      // The driver carries support history, so every run starts from its own tip.
      const scene=stage(id),growth=createGearGrowth();
      scene.actor.floor.actionSide=side;
      try{
        let prior,drawn=0,plain=0,span;
        for(let t=0;t<=108;t++){
          const frame=scene.sample(t),shown=growth.paint(scene.actor,[cue(t,{tier})],false)??frame;
          const elbows=[shown,frame].map(f=>[-1,1].map(arm=>f.pose[armJoint(arm)+1].at.clone()));
          const chest=shown.pose[Joint.Chest],inv=chest.rotation.clone().invert();
          // Outside the ribs, or in front of them on the folded guard arm.
          if(t>=30)for(const [i,arm] of [-1,1].entries()){
            const p=elbows[0][i].clone().sub(chest.at).applyQuaternion(inv);
            assert.ok(arm*p.x>scene.b.shoulder||p.z>5.6*scene.b.build,[id,side,tier,t,arm,p.x,p.z].join(' '));
          }
          const step=k=>Math.max(...elbows[k].map((p,i)=>p.distanceTo(prior[k][i])*scene.b.unit));
          if(prior){drawn=Math.max(drawn,step(0));plain=Math.max(plain,step(1));}
          prior=elbows;span=width(shown)/width(frame);
        }
        // A longer arm travels a little further per tick. A flipped elbow jumps 30 cm.
        assert.ok(drawn-plain<.04,id+' elbow step '+drawn+' from '+plain);
        spans.push(span);
      }finally{growth.dispose();scene.dispose();}
    }
    console.log(id,'side',side,'shoulder width',spans.map(x=>'x'+x.toFixed(2)).join(' '));
    assert.ok(spans[0]<spans[1]&&spans[1]<spans[2]&&spans[2]<1.52);
    assert.ok(spans[2]-spans[1]<spans[1]-spans[0]);
  }
});

test('repaints, early exits and re-entry keep one continuous size',()=>{
  const scene=stage('malik'),growth=createGearGrowth();
  try{
    scene.sample(20);scene.draw();
    const top=headTop(scene.model);
    const gain=(...cues)=>{growth.paint(scene.actor,cues,false);scene.draw();return headTop(scene.model)-top;};
    const first=gain(cue(7));
    for(let i=0;i<4;i++)assert.equal(gain(cue(7)),first);
    let prior=first;
    for(let t=7;t<12;t++){const x=gain(cue(t,{duration:19}));assert.ok(x<=prior+1e-12);prior=x;}
    // A second post starts from the exhale instead of snapping to rest.
    assert.ok(Math.abs(gain(cue(0,{serial:2}))-prior)<1e-9);
    assert.equal(gain(cue(0,{serial:2})),gain(cue(0,{serial:2})));
    assert.ok(gain(cue(30,{serial:2}))>.38);
    for(const other of [cue(30,{slot:1}),cue(30,{id:'bigPost'}),cue(30,{phase:'shot'}),cue(30,{duration:30})])
      assert.equal(gain(other),0);
    gain(cue(30));growth.reset();scene.draw();
    assert.equal(headTop(scene.model),top);
    assert.ok(gain(cue(0))<1e-9);
  }finally{growth.dispose();scene.dispose();}
});

test('the surface stays closed, grounded and wider through the chest',()=>{
  for(const id of people){
    const scene=stage(id),growth=createGearGrowth();
    try{
      scene.sample(50);
      const point=new Vector3();
      const measure=()=>{
        scene.draw();
        const pts=[];
        scene.model.group.traverse(o=>{
          if(!o.isMesh||o.name==='Contour')return;
          const p=o.geometry.attributes.position;
          for(let i=0;i<p.count;i++){
            if(o.isSkinnedMesh)skinned(o,i,point);else point.fromBufferAttribute(p,i);
            pts.push(point.applyMatrix4(o.matrixWorld).clone());
          }
        });
        return pts;
      };
      const skeleton=scene.model.body.skeleton;skeleton.computeBoneTexture();
      growth.paint(scene.actor,[],false);const a=measure();
      growth.paint(scene.actor,[cue(50)],false);const z=measure();
      assert.ok(z.every(p=>Number.isFinite(p.x+p.y+p.z)));
      const low=list=>list.reduce((m,p)=>Math.min(m,p.y),9),hi=list=>list.reduce((m,p)=>Math.max(m,p.y),-9);
      assert.ok(Math.abs(low(a)-low(z))<1e-6);
      assert.equal(skeleton.boneTexture.image.data,skeleton.boneMatrices);
      // Compare vertices across the body between the belt and shoulders.
      const f=scene.actor.frame,u=scene.b.unit,waist=(f.origin.y+f.pose[Joint.Spine].at.y)*u;
      const across=list=>{let lo=9e9,hi=-9e9;for(let i=0;i<a.length;i++)if(a[i].y>waist){lo=Math.min(lo,list[i].z);hi=Math.max(hi,list[i].z);}return hi-lo;};
      const wider=across(z)/across(a);
      assert.ok(wider>1.1&&wider<1.6,id+' width '+wider);
      const taller=(hi(z)-hi(a))/.0254;
      assert.ok(taller>15&&taller<20.5,id+' silhouette '+taller);
      // Vertices sewn to the same place must still meet after growing.
      const seams=new Map();let open=0;
      for(let i=0;i<a.length;i++){
        const key=a[i].toArray().map(x=>x.toFixed(6)).join();
        const j=seams.get(key);
        if(j===undefined)seams.set(key,i);
        else open=Math.max(open,z[i].distanceTo(z[j]));
      }
      console.log(id,'silhouette +'+taller.toFixed(2)+' in, widest seam',(open*1000).toFixed(2),'mm');
      assert.ok(open<.006,id+' seam '+open);
    }finally{growth.dispose();scene.dispose();}
  }
});
