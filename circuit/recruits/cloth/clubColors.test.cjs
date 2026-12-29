const {buildSync}=require('esbuild');
const {test}=require('node:test');
const assert=require('node:assert/strict');

function loadKit(){
  const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
    export {circuitPattern,patterns} from '../../fitting';
    export {profiles} from '../profiles';
    export {uniform,jerseyNumber} from './design';
    export {visualInches} from '../profiles';
    export {sportTop,sportBottom} from './street';
  `},bundle:true,write:false,platform:'node',format:'cjs'});
  const mod={};
  new Function('module','Path2D',outputFiles[0].text)(mod,class {});
  return mod.exports;
}

const {uniform,jerseyNumber,visualInches,sportTop,sportBottom,circuitPattern,patterns,profiles}=loadKit();
const club={primary:'#18246B',secondary:'#FFBC26'};

test('signed players share the club palette without changing rival or studio colors',()=>{
  for(const id of Object.keys(patterns)){
    const original=structuredClone(circuitPattern(id));
    const kit=circuitPattern(id,club);
    assert.equal(kit.shirt,club.primary,id);
    assert.equal(kit.shorts,club.primary,id);
    assert.equal(kit.edge,club.secondary,id);
    assert.deepEqual(circuitPattern(id),original,id);
  }
  for(const id of Object.keys(profiles)){
    const original=structuredClone(uniform(id));
    const {cut,gear}=uniform(id,club);
    assert.equal(cut.shirt,club.primary,id);
    if(!cut.pants)assert.equal(gear.shorts,club.primary,id);
    assert.equal(cut.edge,club.secondary,id);
    assert.deepEqual(gear.cuff,original.gear.cuff,id);
    assert.deepEqual(uniform(id),original,id);
  }
});

test('Lark wears both club colors and keeps her red arm gear',()=>{
  const original=uniform('lark');
  for(const [primary,secondary] of [['#18246B','#FFBC26'],['#EDFBF8','#007373']]){
    const {shirt,gear,cut}=uniform('lark',{primary,secondary});
    assert.equal(shirt,primary);
    assert.equal(gear.shorts,primary);
    assert.equal(gear.neck,secondary);
    assert.equal(gear.hem,secondary);
    assert.equal(gear.sleeveColor,original.gear.sleeveColor);
    assert.deepEqual(gear.cuff,original.gear.cuff);
    for(const back of [false,true]){
      const fills=[];
      const ctx={save(){},restore(){},scale(){},translate(){},rotate(){},stroke(){},
        fill(){fills.push(this.fillStyle)}};
      sportTop(ctx,'lark',back,cut);
      assert.deepEqual(fills,[secondary,secondary,secondary]);
      fills.length=0;
      sportBottom(ctx,'lark',back,cut);
      assert.deepEqual(fills,[secondary]);
    }
  }
  assert.deepEqual(uniform('lark'),original);
});

test('cross-sport and support kits have blank faces on either team and keep their sided gear',()=>{
  assert.equal(Object.keys(visualInches).length,24);
  for(const id of Object.keys(visualInches)){
    const home=structuredClone(uniform(id));
    for(const back of [false,true])assert.equal(jerseyNumber(id,'88',back),'',id);
    for(const colors of [club,{primary:'#E9FDFF',secondary:'#8A2F74'}]){
      const signed=uniform(id,colors);
      assert.equal(signed.shirt,colors.primary,id);
      assert.deepEqual(signed.wear,home.wear,id);
      assert.deepEqual(signed.cut.sleeve,home.cut.sleeve,id);
      assert.deepEqual(signed.cut.pad,home.cut.pad,id);
    }
    assert.deepEqual(uniform(id),home,id);
  }
  for(const id of ['mako','andre','taz'])assert.equal(uniform(id).wear.sleeve,'right',id);
  // The green suits cover both arms continuously without a separate sleeve.
  for(const id of ['flip','facet'])assert.equal(uniform(id).wear.sleeve,undefined,id);
  assert.equal(uniform('relay').wear.tight,'both');
  assert.equal(uniform('relay').wear.pad,undefined);
  for(const id of ['reef','fader'])assert.equal(uniform(id).wear.pad,'left',id);
  assert.equal(uniform('super').wear.pad,'right');
  assert.equal(uniform('andre').wear.pad,'both');
  assert.equal(uniform('jace').wear.tight,'left');
});
