const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');

const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {fitCourtHeight} from './height';
  export {athlete} from '../toon/roster';
  export {opponentBody} from '../circuit/fitting';
  export {recruitBody,profiles} from '../circuit/recruits/profiles';
  export {readPressure} from '../2d/attackLoad';
  export {EWebAction as A,PlayPhase as P} from '../../sim/types';
`},bundle:true,platform:'node',write:false});
const mod={};
new Function('module','Image','Path2D',outputFiles[0].text)(mod,class {},class {});
const {fitCourtHeight,athlete,opponentBody,recruitBody,profiles,readPressure,A,P}=mod.exports;
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-10,actual+' vs '+expected);

test('court scale and authored proportions retain the three reference fits',()=>{
  for(const [inches,unit,width,arm] of [
    [66,.0181185312,.965,.982],
    [76,.02162048,1,1],
    [84,.0247326912,1.04,1.022],
  ]){
    const recruit=recruitBody('bram',inches);
    near(recruit.muscle,profiles.bram.arm*arm);
    for(const body of [recruit,opponentBody('kahuna','malik',inches)]){
      near(body.height,inches*.0254);
      near(body.build,body.width*width);
      near(fitCourtHeight(body).unit,unit);
    }
  }
  for(const id of ['mina_takahashi','val_kovacs','malik']){
    const body=athlete(id);
    const sameHeight=opponentBody('kahuna','malik',body.height/.0254);
    near(body.build/body.width,sameHeight.build/sameHeight.width);
  }
});

test('every inch changes height and proportions across the former cutoffs',()=>{
  let previous=fitCourtHeight(recruitBody('bram',65));
  for(let inches=66;inches<=86;inches++){
    const body=fitCourtHeight(recruitBody('bram',inches));
    for(const key of ['height','unit','build','shoulder','hip','muscle']){
      assert.ok(body[key]>previous[key],inches+' inches '+key);
    }
    near(body.height,body.unit*100);
    previous=body;
  }
});

test('the high outlet needs eight inches of known advantage on the dribble',()=>{
  function pressure(handler,defender){
    const players=[handler,'kai','kira',defender,'roxy','ari'].map((id,index)=>({
      id,index,x:[0,-5,6,.85,-3,-7][index],y:0,z:0,team:index<3?0:1,faceX:index<3?1:-1,faceY:0,
      actionId:index===0?A.Dribble:A.Idle,
    }));
    return readPressure(players[0],{players,phase:P.Carry,owner:0,team:0,live:1/60}).pressure;
  }
  assert.equal(pressure('bo','dani_reyes'),1); // 79 vs 72
  assert.equal(pressure('bo','soraia_vance'),0); // 79 vs 71
  assert.equal(pressure('malik','val_kovacs'),0); // 84 vs 76
  assert.equal(pressure('val_kovacs','mina_takahashi'),0); // 76 vs 67
  assert.equal(pressure('unknown','mina_takahashi'),1);
  assert.equal(pressure('malik','unknown'),1);
});
