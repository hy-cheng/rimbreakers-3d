const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');

const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {ShaderMaterial,MeshBasicMaterial} from 'three';
  export {createHead} from '../heads';
  export {cast} from '../heads/cast';
  export {athlete,isMens} from '../roster';
  export {proKits} from '../pro/kits';
  export {createCircuitHead} from '../../circuit/heads';
  export {patterns} from '../../circuit/fitting';
  export {recruitHead} from '../../circuit/recruits/portrait';
  export {profiles} from '../../circuit/recruits/profiles';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={};
new Function('module',outputFiles[0].text)(mod);
const {ShaderMaterial,MeshBasicMaterial,createHead,cast,athlete,isMens,
  proKits,createCircuitHead,patterns,recruitHead,profiles}=mod.exports;

// Test the head registries directly. Ren has both a signed and an opponent
// portrait. Flip and Facet have only a stretch hood (opponents.test.cjs).
const roster=[
  ...[...Object.keys(cast),...Object.keys(proKits)].map(id=>{
    const body=athlete(id);
    assert.equal(body.id,id,'fallback body');
    return [id,createHead,body.skin,body.mens];
  }),
  ...Object.entries(profiles).filter(([id])=>id!=='flip'&&id!=='facet')
    .map(([id,fit])=>[id,recruitHead,fit.skin,fit.mens]),
  ...Object.entries(patterns).map(([id,fit])=>[id,createCircuitHead,fit.skin,isMens(fit.cut)]),
];

function inspect([id,make,skin],painted,check){
  const mat=painted?new ShaderMaterial({uniforms:{portraitMask:{value:1}}}):new MeshBasicMaterial();
  const head=make(id,skin,mat);
  try{
    const face=head.root.children.find(part=>part.name.endsWith(' face'));
    const {position,headArt}=face.geometry.attributes;
    const white=[];
    for(let i=0;i<position.count;i++)if(headArt.getZ(i)===-5)white.push(i);
    const act=controls=>head.update(0,0,0,0,0,0,controls);
    return check({act,mat,position,headArt,white,scale:head.root.scale.x,optics:head.root.userData.optics});
  }finally{
    head.root.traverse(part=>part.geometry?.dispose());
    head.dispose();mat.dispose();
  }
}

// Compare the lower edge of each eyebrow with the upper edge of the liner.
// The two meshes have different sampling rates along their horizontal axis.
function checkBrowGap(id,male,p,art){
  const brow=[],liner=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i);
    if(y<-3||y>1||Math.abs(x)<.7||Math.abs(x)>3.85||p.getZ(i)<1)continue;
    if(art.getZ(i)===-4)liner.push([x,y]);
    const line=art.getX(i)===1&&art.getY(i)===0&&art.getZ(i)===0;
    if(male?art.getZ(i)===-3:line&&y>-2)brow.push([x,y]);
  }
  let gap=Infinity;
  for(const [x,y] of liner)for(const [bx,by] of brow){
    if(Math.abs(bx-x)<.042)gap=Math.min(gap,by-y);
  }
  assert.ok(Number.isFinite(gap)&&gap>.04,id+' brow clearance '+gap);
}

test('all roster eyes follow Val at full height or 75%, including focus, effort and blink',()=>{
  const poses=[{},{focus:1},{effort:1},{focus:.76,effort:.2,blink:.5},{blink:1}];
  const val=inspect(roster.find(([id])=>id==='val'),true,({act,white,position:p})=>{
    assert.ok(white.length>0);
    return poses.map(pose=>{
      act(pose);
      return white.map(i=>[p.getX(i),p.getY(i)]);
    });
  });
  const placements=[[],[]],contours=new Map();
  for(const entry of roster){
    const [id,,,male]=entry;
    const laugh=id==='tank'||id==='goro';
    const wink=id==='lux'?-1:id==='vivi'||id==='hana'?1:0;
    inspect(entry,true,({act,mat,white,headArt,position:p,scale})=>{
      assert.equal(white.length,val[0].length,id);
      assert.equal(mat.defines.AMBER_EYES,1,id);
      assert.equal(mat.defines.MENS_EYE_HEIGHT,male ? .75 : undefined,id);
      const size=mat.uniforms.eyeSize?.value??1;
      const offset=mat.uniforms.eyeOffset?.value??{x:0,y:0};
      if(male)assert.ok(Math.abs(scale*size-1)<1e-6,id);
      if(scale===1)placements[male?1:0].push(offset);
      for(const [j,pose] of poses.entries()){
        act(pose);
        if(!pose.blink)checkBrowGap(id,male,p,headArt);
        const closed=new Map(),shape=[];
        for(const [k,i] of white.entries()){
          const x=p.getX(i)/size,y=p.getY(i)/size,side=Math.sign(x);
          const [vx,vy]=val[j][k];
          assert.ok(Math.abs(x-side*offset.x-vx)<1e-5,id+' horizontal contour');
          // A wink opens on effort. A laughing squint also opens on focus.
          const squint=wink===side||laugh;
          if(pose.blink===1||squint&&j===0){
            if(closed.has(x))assert.ok(Math.abs(y-closed.get(x))<1e-5,id+' lid gap');
            closed.set(x,y);
          }
          if(squint&&pose.effort!==1&&!(laugh&&pose.focus===1))continue;
          const v=(y-offset.y)/(male ? .75 : 1);
          if(Math.abs(Math.abs(vx)-2.291)<1e-5)
            assert.ok(Math.abs(v-vy)<1e-5,id+' central lid height');
          else assert.ok(Math.abs(v-vy)<.4,id+' corner left Val’s contour');
          // Effort opens every wink and squint. Compare without placement,
          // head scale, iris colour or liner thickness hiding a duplicate.
          if(pose.effort===1&&side>0)shape.push(v.toFixed(4));
        }
        if(pose.effort===1){
          const key=shape.join(',');
          assert.equal(contours.get(key)??id,id,'duplicate lid profile on '+id);
          contours.set(key,id);
        }
      }
    });
  }
  for(const group of placements)for(const axis of ['x','y']){
    const values=group.map(offset=>offset[axis]);
    assert.ok(Math.max(...values)-Math.min(...values)>.3,'lost variation in '+axis);
  }
});

test('Blackout’s glow stays centred on each shifted iris and closes with the lids',()=>{
  inspect(roster.find(([id])=>id==='blackout'),true,({act,mat,optics})=>{
    const {eyeOffset,eyeSize,gaze}=mat.uniforms;
    for(const pose of [{},{gazeX:-1,gazeY:.8},{gazeX:1,gazeY:-1,blink:1}]){
      act(pose);
      assert.equal(optics.length,2);
      for(const eye of optics){
        const x=eye.x/eyeSize.value-eye.side*eyeOffset.value.x;
        const y=eye.y/eyeSize.value-eyeOffset.value.y;
        assert.ok(Math.abs(x-eye.side*2.174-.31*gaze.value.x)<1e-6);
        assert.ok(Math.abs(y+1.919-.194*gaze.value.y)<1e-6);
        assert.equal(eye.open,1-(pose.blink??0));
      }
    }
  });
});

test('gaze follows the eye sockets and rewinds in painted and unlit portraits',()=>{
  for(const id of ['kai','darius','jace','goro','mimic','landlord']){
    for(const painted of [true,false]){
      inspect(roster.find(entry=>entry[0]===id),painted,({act,mat,position:p})=>{
        act({focus:1});
        const rest=p.array.slice(),version=p.version;
        act({focus:1,gazeX:-1,gazeY:.8});
        if(painted){
          const {x,y}=mat.uniforms.gaze.value;
          assert.ok(x<0&&y>0,id);
          assert.equal(p.version,version,id+' reuploaded a mesh for a shader glance');
        }else assert.ok(p.array.some((v,i)=>v!==rest[i]),id+' stationary iris');
        act({effort:.9,blink:1,gazeX:1,gazeY:-1});
        assert.ok(p.array.every(Number.isFinite),id);
        act({focus:1});
        assert.deepEqual(p.array,rest,id+' failed to recover');
      });
    }
  }
});
