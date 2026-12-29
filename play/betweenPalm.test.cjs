const test=require('node:test');
const assert=require('node:assert/strict');
const {Vector3}=require('three');
const dir=process.env.RB_BETWEEN_C5;
const read=name=>JSON.parse(require('node:zlib').gunzipSync(
  require('node:fs').readFileSync(require('node:path').join(dir,name+'.gz'))));

test('rising Between entry clears the throwing thumb before the bounce',{skip:!dir},()=>{
  const key='between323';
  const {entry,rows,slot,bodies}=read(key+'-action-driver.json');
  const state=i=>rows[Math.floor(i)-rows[0].i];
  const start=state(entry),s=start.state,p=s.players[slot];
  assert.ok(s.ballZ>state(entry-1).state.ballZ);
  const left=(s.ballX-p.x)*p.faceY-(s.ballY-p.y)*p.faceX>0;
  const code=require('esbuild').buildSync({stdin:{resolveDir:__dirname,
    contents:"export {fingerPads} from '../toon/grip';export {digitIndex} from '../toon/mesh';"},
    bundle:true,write:false,platform:'node',format:'cjs'}).outputFiles[0].text;
  const mod={exports:{}};
  new Function('module','exports','require',code)(mod,mod.exports,require);
  const {fingerPads,digitIndex}=mod.exports;
  const first=digitIndex(left?1:-1,0);
  for(const rate of ['native','half']){
    let touched=false,bounced=false;
    for(const {i,joints,world} of read(key+'-'+rate)){
      if(i<entry)continue;
      const ball=new Vector3(...world),radius=state(i).radius;
      const gaps=fingerPads.flat().map((pad,k)=>
        new Vector3(...joints[first+k]).distanceTo(ball)-radius-pad*bodies[slot].unit);
      // The outgoing pads must actually meet the ball, then let it go.
      const gap=Math.min(...gaps);
      assert.ok(gap>=-.002,rate+' throwing pad buried at '+i);
      if(gap<.005)touched=true;
      if(ball.y<=radius+1e-6){
        assert.ok(gap>radius);
        bounced=true;
        break;
      }
    }
    assert.ok(touched&&bounced,rate);
  }
});
