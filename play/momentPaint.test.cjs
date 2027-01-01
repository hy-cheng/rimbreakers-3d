const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const {outputFiles}=buildSync({stdin:{resolveDir:__dirname,contents:`
  export {createPaint} from '../toon/paint';
  export {paintedBall} from './leather';
`},bundle:true,platform:'node',write:false});
const mod={};
new Function('module','require',outputFiles[0].text)(mod,require);
const {createPaint,paintedBall}=mod.exports;

test('player and ball materials keep only their normal lighting during a highlight',()=>{
  const paint=createPaint(),shirt=paint.cloth('vest'),ball=paintedBall();
  try{
    assert.ok(paint.fill.lights&&shirt.lights);
    const materials=[paint.fill,shirt,paint.ink,paint.bodyInk,...ball.children.map(q=>q.material)];
    assert.ok(materials.length>=6);
    for(const mat of materials){
      assert.ok(!Object.keys(mat.uniforms).some(name=>name.startsWith('moment')));
      assert.doesNotMatch(mat.fragmentShader,/momentGlow|momentDip|momentAt/);
    }
    assert.equal(ball.children[0].material.uniforms.base.value.getHexString(),'df7435');
  }finally{
    paint.dispose();shirt.dispose();
    for(const q of ball.children){q.geometry.dispose();q.material.dispose();}
  }
});
