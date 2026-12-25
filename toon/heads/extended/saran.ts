import { lock, type Fasten } from '../mane';
import { mix, tau, type Knot, type Point } from '../mesh';
import { faceForm } from '../portrait';
import { dye, line, section, smooth, type Sculpt } from '../sculpt';

const garnet={base:'#863446',light:'#B64B5D',return:'#4C1C31',edge:'#281122',tip:'#A83D51',glint:'#FF939B',gloss:.17};
const merlot={...garnet,base:'#602236',light:'#8F334C',return:'#35162C',glint:'#DB657D'};

// Fit the short stubble to the cheek and the back of the skull. Leave a
// sharp sideburn in front of each ear and a shallow V above the neck.
function undercut(head:Sculpt) {
  const form=faceForm(false);
  const edge=[[0,2.48],[.48,2.81],[.77,2.61],[.98,1.48],[1.16,-1.95],
    [1.29,-1.42],[1.53,-1.06],[1.81,-1.35],[2.16,-3.51],[2.5,-4.28],[Math.PI,-5.12]];
  const surface=(a:number,y:number,push=0):Point=>{
    const s=Math.sin(a),c=Math.cos(a);
    const h=y-.43*smooth(3.87,7.04,y);
    const [,w,f,b]=section(form.cuts,h);
    const r=.185+.195*smooth(1.3,5,h)+push;
    const z=c>0?form.z(w*s,h):(b+f+(f-b)*c)*.5;
    const taper=smooth(7.045,6.4,y);
    return [(w+r)*s*taper,y,mix(-.4,z+r*c,taper)];
  };
  head.grid(144,44,(u,t)=>{
    const a=tau*(u-.5),c=Math.cos(a),nape=smooth(-.39,-.87,c);
    const start=section(edge,Math.abs(a))[1]+nape*(.13*Math.cos(34*a)+.07*Math.sin(53*a));
    const y=mix(start,7.04,t);
    const fade=smooth(-3.3,2.58,y+.73*c);
    const stubble=dye('#A16E5E','#61363A',fade+.039*Math.cos(29*a+.37*y));
    const crown=smooth(1.74,2.84,y-.86*c);
    const tint=dye(stubble,merlot.return,crown);
    return {p:surface(a,y,-.36*smooth(.035,0,t)),c:dye(tint,'#35192A',.75*smooth(.046,0,t)),art:[.37,0,.04]};
  },true);
  // Two shaved lines on the athlete's left only. Wrap them around the
  // change of plane at the temple, narrowest by the trailing edge.
  for(const [a0,a1,y0,y1,w] of [[1.066,2.01,1.75,.13,.143],[1.17,1.93,.69,-.64,.112]]){
    head.grid(34,4,(u,v)=>{
      const a=mix(a0,a1,u),y=mix(y0,y1,u)+.12*Math.sin(Math.PI*u);
      const d=w*Math.sin(Math.PI*u)**.47;
      return {p:surface(a,y+(2*v-1)*d,.039),c:dye('#FFD9B9','#A66B58',.52*(1-v)**4+.17*u),art:line};
    });
  }
  for(const s of [-1,1])for(let j=0;j<5;j++){
    const a=Math.PI+s*(.092+.151*j),y=-4.78+.247*j;
    head.grid(2,5,(u,t)=>({p:surface(a+s*(.073*t+.024*(2*u-1)*Math.sin(Math.PI*t)),y+t*(j%2?.88:.59),.024),
      c:'#62373B',art:line}),false,s<0);
  }
}

function whorl(head:Sculpt){
  const rake=(path:Knot[],axis:Point,shine=0,small=false)=>
    lock(head,path,shine?garnet:merlot,{axis,thin:small,edge:.76,part:.39,
      light:shine?[shine,.103,-.047]:undefined,gleam:[.62,-.74,.64]});
  // The high part runs back from the shaved side. Its short returns stop
  // above the cuts while the near edge fans out into three separate points.
  rake([[2.25,3.05,4.15,.36,.26],[3.47,4.66,3.41,1.07,.72],[4.69,4.4,1.98,1.18,.78],
    [5.39,3.46,.36,.92,.54],[5.88,2.79,-1.16,.45,.26],[6.36,2.87,-2.14,.008]],[.84,.35,.57],.45);
  rake([[2.19,3.04,4.12,.14],[3.52,3.86,4.01,.69,.44],[4.64,3.21,3.04,.82,.48],
    [5.35,2.19,1.76,.56,.37],[5.69,1.96,.33,.23,.17],[5.92,1.64,-.27,.01]],[.71,.2,.83]);
  rake([[2.28,4.22,3.51,.29],[3.73,5.38,2.06,1.03,.64],[4.89,5.1,.04,1.03,.62],
    [5.53,4.12,-1.97,.73,.47],[6.16,3.69,-2.76,.27,.18],[6.77,3.92,-3.1,.01]],[1,.61,.37],.42,true);
  rake([[2.44,3.62,4.02,.23],[3.77,5.19,1.64,1.23,.76],[4.78,4.24,-1.22,1.45,.88],
    [5.14,2.72,-3.1,1.01,.63],[5.51,1.25,-3.93,.48,.29],[5.47,.47,-4.16,.012]],[.81,.62,-.11]);

  // Back view follows the same rightward growth as the fringe. Change
  // both the pitch and the length so the low locks clear the nape.
  const back:Point=[0,.52,-1];
  rake([[3.8,4.13,-2.46,.34],[3.53,2.82,-4.61,1.21,.75],[3.76,1.48,-5.39,1.11,.71],
    [3.41,.05,-5.91,.72,.41],[2.68,-1.74,-5.82,.02]],[.46,.28,-1]);
  rake([[3.46,4.68,-2.61,.31],[2.02,3.19,-5.47,1.62,.78],[1.62,1.62,-6.35,1.68,.85],
    [.86,.12,-6.64,1.22,.46],[-.36,-1.56,-6.64,.48,.24],[-.64,-2.42,-6.12,.011]],back);
  rake([[3.35,4.32,-3.12,.16],[1.69,2.98,-5.74,1.22,.66],[-.21,1.85,-6.76,1.48,.71],
    [-2.24,.55,-6.38,1.12,.61],[-3.41,-.66,-5.71,.51,.32],[-3.9,-2.04,-4.91,.009]],back,.34);
  rake([[2.71,4.83,-3.32,.24],[.91,4.38,-5.56,1.52,.84],[-1.57,3.53,-6.15,1.6,.87],
    [-4.38,2.16,-4.99,1.22,.71],[-5.64,.36,-3.46,.64,.44],[-5.65,-1.47,-2.16,.014]],back,.44);
  rake([[3.87,4.65,-2.48,.22],[1.93,5.33,-4.41,1.49,.89],[-.67,5.1,-5.3,1.53,.76],
    [-3.72,4.64,-4.36,1.36,.71],[-5.88,4.02,-3.12,.75,.42],[-7.03,4.63,-3.26,.012]],back,.38);
  rake([[3.57,4.35,-2.91,.24],[2.01,6.13,-2.68,1.67,.8],[-.92,6.78,-3.15,1.58,.87],
    [-3.39,6.01,-2.91,1.07,.68],[-5.27,5.73,-2.14,.53,.29],[-6.35,6.14,-1.99,.018]],[.16,1,-.51],.43);
  rake([[3.01,4.64,-2.88,.11],[2.07,6.15,-3.68,.43,.29],[.13,7.41,-3.58,.51,.31],
    [-1.52,7.79,-3.41,.29,.16],[-2.87,7.64,-3.68,.01]],back,.57,true);
  rake([[2.27,3.44,3.73,.31],[2.62,5.91,2.23,1.37,.88],[2.68,6.69,-.22,1.67,.93],
    [2.56,6.17,-2.52,1.22,.64],[3.37,4.91,-4.13,.61,.38],[3.8,3.94,-4.59,.015]],[.71,.87,.44],.37);
  rake([[-1.11,6.87,-1.31,.31],[-3.47,5.82,-1.54,1.81,.79],[-4.99,3.63,-1.16,1.75,.84],
    [-5.81,1.23,-1.56,1.14,.62],[-6.28,-.16,-1.94,.43,.23],[-6.29,-1.36,-2.52,.019]],[-.77,.56,-.21]);
}

export function hair(head:Sculpt,fasten:Fasten) {
  undercut(head);
  whorl(head);
  const tuft=fasten([-1.34,6.61,2.36],0,0,'crest');
  const fringe=fasten([-1.28,5.91,3.41],0,0,'fringe');
  const sweep=(m:Sculpt,path:Knot[],axis:Point,light:number,thin=false)=>
    lock(m,path,light?garnet:merlot,{axis,thin,satin:true,part:.38,edge:.73,
      light:light?[light,.114,-.084]:undefined,gleam:[.71,-.89,.61]});
  // Two upturned tips break the crest above the longer wave. Their roots
  // stay buried in the fixed whorl even when the outer tuft rolls.
  sweep(tuft,[[2.03,3.27,4.21,.29],[1.88,5.61,3.33,1.24,.87],[.61,7.19,1.69,1.38,.87],
    [-1.67,7.56,.13,1.19,.74],[-3.56,7.12,-.06,.81,.56],[-5.01,7.34,.28,.51,.31],
    [-5.96,8.68,.74,.015]],[.23,.47,1],.37);
  sweep(tuft,[[2.34,4.38,3.02,.38],[2.09,6.21,1.74,.91,.65],[.87,7.76,.66,.78,.49],
    [-.29,8.53,.09,.42,.29],[-.94,9.36,-.3,.008]],[.3,.19,1],.53);
  sweep(tuft,[[2.58,4.03,3.54,.26],[2.94,5.63,2.85,.62,.46],[3.37,6.78,1.6,.42,.34],
    [3.19,7.67,.26,.009]],[.55,.38,1],.51,true);
  sweep(tuft,[[1.57,5.08,3.34,.23],[-.17,6.51,2.82,.67,.42],[-2.06,6.67,2.01,.73,.39],
    [-4.01,6.41,1.07,.39,.25],[-5.27,6.69,.68,.009]],[0,.62,1],.39,true);

  const face:Point=[0,.38,1];
  sweep(fringe,[[2.15,2.97,4.41,.31],[.15,3.48,5.33,1.06,.74],[-2.22,2.79,5.28,1.2,.69],
    [-3.89,1.09,4.14,.98,.58],[-4.62,-.81,3.06,.71,.36],[-4.46,-2.07,2.93,.34,.19],
    [-3.89,-2.93,3.23,.009]],face,0);
  sweep(fringe,[[2.36,3.04,4.36,.27],[.77,4.55,5.02,1.19,.73],[-1.74,4.13,5.44,1.32,.77],
    [-3.82,2.46,4.92,1.18,.79],[-5.27,.71,3.55,.94,.64],[-5.79,-.75,2.47,.53,.41],
    [-5.52,-2.26,1.88,.013]],face,.36);
  sweep(fringe,[[2.53,3.12,4.05,.31],[1.22,5.19,4.45,1.19,.71],[-.73,5.83,4.48,1.3,.87],
    [-3.35,5.02,4.17,1.22,.79],[-5.67,3.95,3.04,.98,.69],[-7.13,3.86,2.32,.42,.34],
    [-8.01,4.76,2.07,.012]],face,.38);
  sweep(fringe,[[-1.49,4.82,4.53,.21],[-3.56,3.71,4.52,.55,.37],[-5.16,2.71,3.67,.58,.39],
    [-6.48,1.26,2.46,.38,.24],[-6.91,-.21,1.84,.011]],[-.51,.18,1],.32,true);
  sweep(fringe,[[-1.71,5.24,4.05,.21],[-3.63,5.77,3.49,.44,.29],[-5.37,5.73,2.01,.27,.19],
    [-6.68,5.28,1.32,.01]],face,.47,true);
}
