const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {outputFiles}=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
  export {Quaternion} from 'three';
  export {v} from '../toon/mesh';
  export {supportRise} from './actions/euroReturn';
`},nodePaths:require.resolve.paths('three'),bundle:true,write:false,platform:'node',format:'cjs'});
const mod={};
new Function('module',outputFiles[0].text)(mod);
const {v,Quaternion,supportRise}=mod.exports;
const root=process.env.E50_RECEIPTS;
const peak=a=>Math.max(...a);
const diff=a=>a.slice(1).map((x,i)=>x.clone().sub(a[i]).multiplyScalar(60));
for(const name of ['rightShort','left','J1','J2','V1']){
  test('E50 support comparison '+name,{skip:!root},()=>{
    const a=JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(root+'/'+name+'/'+name+'-action.json.gz')));
    const u=a.body.unit;
    const rows=a.rows.filter(x=>x.i>=a.entry&&x.i<=a.release);
    const frames=rows.map(x=>{
      const pose=x.joints.slice(0,57).map((p,i)=>({at:v(...p).divideScalar(u),rotation:new Quaternion().fromArray(x.quats[i])}));
      const frame={pose,ball:v(...x.world).divideScalar(u),origin:v(),contact:x.contact,guided:false};
      const y=x.contact?supportRise(frame,x.actionPhase,x.actionSide,x.team?-1:1):frame;
      const lift=y.ball.clone().sub(frame.ball);
      for(const j of [0,2,4,9,10,16,17,28,47]){
        assert.ok(y.pose[j].at.clone().sub(pose[j].at).distanceTo(lift)<1e-7);
        assert.ok(y.pose[j].rotation.equals(pose[j].rotation));
      }
      for(const j of [5,12]){
        if(x.soles[j===5?0:1].low[1]<=.001)assert.ok(y.pose[j+2].at.equals(pose[j+2].at));
        for(const k of [j,j+1]){
          const len=p=>p[k].at.distanceTo(p[k+1].at);
          assert.ok(Math.abs(len(y.pose)-len(pose))<1e-6);
        }
      }
      if(x.actionPhase>=.56)assert.equal(y,frame);
      return [frame,y];
    });
    for(const h of [0,1]){
      const p=frames.map(f=>f[h].pose.map(b=>b.at.clone().multiplyScalar(u)));
      const hip=p.map(q=>q[0]);
      const phase=(l,r)=>rows.map((x,i)=>i).filter(i=>rows[i].actionPhase>=l&&rows[i].actionPhase<r);
      const at=(l,r,s)=>phase(l,r).reduce((a,b)=>s*hip[a].y>s*hip[b].y?a:b);
      const first=at(.21,.32,-1),top=at(.32,.415,1),second=at(.415,.50,-1);
      const j=rows[top].actionSide>0?5:12;
      const bend=(i,k)=>p[i][k+1].clone().sub(p[i][k]).angleTo(p[i][k+2].clone().sub(p[i][k+1]))*180/Math.PI;
      const round=Math.round;
      let d=hip;
      const kinetics=[1,2,3].map(()=>{d=diff(d);return round(10*peak(d.map(v=>v.length())))/10});
      const trace=rows.map((x,i)=>({x,i})).filter(({x})=>x.actionPhase>.17&&x.actionPhase<.56);
      const heel=trace.filter(({x})=>x.soles[j===5?0:1].low[1]<=.001).at(-1);
      const wrist=[10,17].map(k=>diff(diff(p.map(q=>q[k]))));
      if(name==='J2')console.log('T281',wrist.map(w=>round(w[rows.findIndex(x=>x.i===281)-1].length())));
      const delta=trace.map(({i})=>hip[i].y-frames[i][0].pose[0].at.y*u);
      console.log('toe off after',heel.x.i,'peak lift',round(1000*peak(delta)),'height sequence',trace.map(({i})=>round(hip[i].y*1000)).join(','));
      if(h){
        assert.ok(hip[top].y-hip[second].y>.075*50.8*u);
        assert.ok(hip[top].y-hip[first].y>.055*50.8*u);
        assert.ok(peak(delta)<.12*50.8*u);
      }
      console.log(name,h,[first,top,second].map(i=>[rows[i].i,round(hip[i].y*1000),round(1000*hip[i].y/(50.8*u))]),[round(bend(first,j)),round(bend(second,17-j))],kinetics,'fold mm',round(peak(p.map((q,i)=>q[j+2].y-frames[i][0].pose[j+2].at.y*u))*1000),'ball mm',round(peak(frames.map(f=>f[h].ball.distanceTo(f[0].ball)*u*1000))));
    }
  });
}
