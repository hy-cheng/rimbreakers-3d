import {makeModel,type Paint} from '../toon/rig';
import type {Body} from '../toon/roster';
import cuts from '../toon/cuts.json';

const teal='#094455',foam='#FFF3DB',surf='#278798';
function breaker(c:CanvasRenderingContext2D){
  const fill=(d:string,tint:string)=>{c.fillStyle=tint;c.fill(new Path2D(d));};
  fill('M-12 0 Q-5 1 -2 5 Q3 11 8 6 Q4 8 3 4 L12 6 Q5 2 -2 2Z',surf);
  fill('M-12 0 Q-5 2 -2 6 C1 10 8 10 8 5 Q7 7 5 6 Q6 7 5 7 Q1 7 1 4 Q2 5 4 4 Q1 2 -3 2 Q-1 3 -2 3Z',foam);
  fill('M-11 .7Q-6 2 -2 6 Q1 9 4 8 Q1 8 0 5 Q-2 3 -4 3Z','#8BC9C7');
  fill('M-9 0 Q-4 2 1 1 Q6 1 10 4 Q6 0 0 .2Z',foam);
  for(let i=0;i<28;i++){
    const x=i*.43-4.6;
    c.beginPath();c.arc(x,9.6-.122*(x-2)**2+.64*Math.sin(i*29),.08+.12*(i%4)/3,0,Math.PI*2);c.fill();
  }
}
export function surfKit(body:Body,paint:Paint){
  const ellis=body.id==='ellis';
  const model=makeModel({...body,accent:foam,gear:ellis?foam:surf,outfit:{...body.outfit!,
    tights:ellis?teal:'#252333',sleeveColor:ellis?foam:surf,neck:foam,piping:foam,hem:foam,
    shoe:[foam,teal,surf,foam],outsole:teal}}, {primary:teal,secondary:foam},paint,cuts.dani);
  for(const panel of ['vest','shorts']){
    const tex=model.textures.get(panel)!;
    const canvas=tex.image as HTMLCanvasElement,c=canvas.getContext('2d')!;
    c.save();c.scale(canvas.width,canvas.height);
    // Use the pro kit's continuous UVs. Preserve the underlying fold shadows.
    c.fillStyle=teal+'D9';c.fillRect(0,0,1,1);
    c.fillStyle='#86CECF22';
    for(let j=0;j<88;j++)for(let i=0;i<176;i++)c.fillRect((i+.5*(j%2))/176,j/88,.002,.004);
    // Contour lines under the foam and a twin-needle side binding.
    for(const u of [.25,.75]){
      c.save();c.translate(u,0);
      c.lineWidth=.0024;c.strokeStyle='#67DAE83D';
      for(let row=0;row<11;row++){
        const y=.16+.046*row;
        c.beginPath();c.moveTo(-.25,y);
        c.bezierCurveTo(-.12,y-.18,.04,y+.19,.25,y);c.stroke();
      }
      for(const s of [-1,1]){
        c.fillStyle=surf;c.fillRect(s*.218-.012,0,.024,1);
        c.fillStyle=foam;c.fillRect(s*.205-.002,0,.004,1);
        for(let j=0;j<48;j++)c.fillRect(s*.218,j/48,.002,.009);
      }
      c.restore();
      c.save();c.translate(u,panel==='vest'?.94:.704);
      const s=panel==='vest'?1:.64;
      c.scale(.021*s,-.043*s);breaker(c);c.restore();
    }
    c.strokeStyle=foam;c.lineWidth=.014;
    if(panel==='vest'){
      for(const h of [.05,.089]){
        c.beginPath();c.moveTo(.135,h);c.lineTo(.25,h+.226);c.lineTo(.365,h);c.stroke();
      }
    }else{
      c.fillStyle=foam;c.fillRect(0,.693,1,.045);c.fillRect(0,.666,1,.009);
    }
    c.restore();tex.needsUpdate=true;
  }
  return model;
}
