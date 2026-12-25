import { lock, reflect, type Fasten } from '../mane';
import { add, dot, mix, scale, tau, type Knot, type Point } from '../mesh';
import { dye, gold, loft, smooth, type Sculpt } from '../sculpt';

const ebony={base:'#432536',light:'#654052',return:'#271A2D',edge:'#180F1D',tip:'#502A3D',glint:'#F1B7BF',gloss:.13};
const sides=[-1,1] as const;
const bronze='#8B4327';
type Weave='scalp'|'gold'|'long'|'threaded';

// All three plies follow one transported frame. Each crosses the other
// two at a different depth. Their painted edges travel with that overlap.
function braid(m:Sculpt,path:Knot[],axis:Point,turns:number,kind:Weave,phase=0){
  const gilt=kind==='gold',free=kind==='long'||kind==='threaded';
  const rows=Math.ceil(turns*(free?44:32)),cols=free?16:12;
  const frames=loft(path,axis,rows);
  for(let k=0;k<3;k++){
    m.grid(cols,rows,(u,t,_i,j)=>{
      const f=frames[j],a=u*tau,q=tau*(turns*t+k/3)+phase;
      const s=Math.sin(a),c=Math.cos(a),swing=Math.sin(q),rise=-Math.sin(2*q);
      const x=f.width*(.575*swing+.553*s);
      const z=f.depth*(.46*rise+.628*c);
      const n=add(scale(f.w,s),scale(f.n,c));
      const facing=.75*s*swing+.71*c*rise;
      const under=smooth(.27,-.43,facing);
      const top=dot(n,[-.21,.82,.45])+.29*rise;
      const cut=smooth(.79,.97,Math.sin(2*q+.86+.32*s))*smooth(-.37,.72,top);
      const glint=cut*smooth(-.16,.62,facing)*(.56+.39*Math.cos(6.7*t+k));
      const wash=dye(ebony.base,ebony.light,.62*smooth(-.36,.76,top)+.08*k);
      const dyed=dye(dye(wash,ebony.glint,.51*glint),ebony.edge,.76*under+.23*smooth(.12,-.77,top));
      const foil=dye(dye(gold,bronze,.71*under+.22*smooth(.51,-.64,top)),'#FFFDF2',.14+.59*glint+.28*smooth(.46,.88,top));
      // A narrow gilt thread is woven through the short plait only.
      // It disappears around the hidden side of its own strand.
      const thread=kind==='threaded'&&k===1?
        smooth(.067,.13,t)*smooth(.71,.61,t)*smooth(.32,.096,Math.abs(s+.19))*smooth(.32,.68,c):0;
      return {p:add(f.p,add(scale(f.w,x),scale(f.n,z))),c:gilt?foil:dye(dyed,foil,thread),
        art:gilt?[.48,0,.32]:[.19+.21*under,0,.12+.18*thread]};
    },true);
  }
}

function roots(head:Sculpt){
  // A recessed lining between rows follows the pointed edge of the
  // cornrows. The ear opening rises in profile, then dips at each tie.
  head.grid(140,42,(u,t)=>{
    const a=u*tau,s=Math.sin(a),c=Math.cos(a);
    const root=c>0?-1.19+3.83*c**.83:-1.19+3.84*c+1.02*c**12;
    const tooth=.21*Math.cos(a*39+.56*Math.sin(a*7))*(.77+.23*c);
    const b=mix(Math.asin((root+tooth)/7.08),1.5706,t);
    const r=Math.cos(b),rim=.49*smooth(.039,0,t);
    return {p:[(5.25-rim)*r*s,7.08*Math.sin(b),-.51+(6.46-rim)*r*c],
      c:dye(ebony.return,ebony.edge,.39+.31*smooth(.13,0,t)),art:[.29,0,.07]};
  },true);
  for(const s of sides){
    // The top rows run over the head and fan into two low plaits.
    // Broaden each plait gradually from a small point on the hairline.
    const row=(path:Knot[],axis:Point,turns:number,phase:number)=>
      braid(head,reflect(path,s),[s*axis[0],axis[1],axis[2]],turns,'scalp',phase+.24*s);
    row([[.21,2.57,5.42,.023],[.49,4.06,4.91,.88,.66],[.79,5.9,3.18,1.08,.81],
      [.98,6.94,.49,1.19,.85],[.99,6.82,-2.46,1.28,.91],[1.04,5.03,-5.27,1.34,.89],
      [1.19,2.19,-6.61,1.31,.86],[1.29,-.45,-6.92,1.22,.79],
      [1.82,-2.62,-6.15,.97,.69],[2.74,-4.51,-4.71,.74,.56],[3.46,-5.28,-4.98,.18,.14]],
      [.08,.21,1],2.67,.36);
    row([[.88,2.58,5.39,.019],[1.83,3.97,4.65,.88,.71],[2.51,5.48,2.71,1.07,.84],
      [2.84,6.08,.03,1.18,.94],[2.89,5.64,-2.54,1.12,.8],[2.97,4.11,-4.83,1.14,.82],
      [3.05,1.71,-5.79,1.13,.81],[3.01,-.87,-5.87,1.09,.83],[3.11,-3.12,-5.06,.91,.69],
      [3.47,-4.72,-4.43,.61,.54],[3.59,-5.48,-4.47,.087,.06]],[.41,.28,1],2.43,.94);
    row([[1.58,2.45,5.09,.017],[2.71,3.43,4.28,.76,.53],[3.69,4.55,2.08,1.12,.79],
      [4.28,4.41,-.52,1.06,.81],[4.46,3.17,-2.84,1.11,.71],[4.41,1.23,-4.03,1.09,.74],
      [4.31,-1.22,-4.05,.98,.68],[3.83,-3.21,-4.27,.86,.59],[3.42,-4.85,-4.91,.29,.24]],
      [.46,.21,1],2.19,-.84);
    row([[2.32,2.07,4.78,.017],[3.57,2.42,3.68,.69,.53],[4.76,2.65,1.66,.99,.73],
      [5.07,2.46,-.77,1.1,.77],[5.11,1.44,-2.54,1.06,.73],[4.88,-.36,-3.29,1.01,.68],
      [4.56,-2.26,-3.59,.91,.69],[3.68,-4.16,-4.31,.57,.48],[3.36,-4.96,-4.41,.15]],
      [.68,.28,1],1.84,.24);
    row([[3.33,1.28,4.14,.018],[4.19,1.23,3.23,.68,.53],[5.03,1.18,1.24,.94,.71],
      [5.27,.82,-.84,.98,.76],[5.14,-.13,-2.21,1.04,.67],[4.76,-1.97,-2.64,.89,.69],
      [4.25,-3.64,-3.22,.74,.56],[3.61,-4.79,-4.18,.17]],[.68,.05,.85],1.73,-.97);
    row([[4.05,-.18,2.68,.03],[4.87,-.02,1.49,.71,.49],[5.26,-.51,-.38,.89,.62],
      [5.01,-1.68,-1.66,.92,.72],[4.42,-3.17,-2.36,.87,.66],[3.86,-4.35,-3.14,.69,.56],
      [3.26,-5.26,-4.38,.099]],[.91,.13,.42],1.36,.88);

    // The lighter braids have a finer pitch and terminate between dark
    // rows. Follow the temple arc all the way round to the rear quarter.
    const accent=(path:Knot[],turns:number)=>
      braid(head,reflect(path,s),[.56*s,.16,1],turns,'gold',.49*s);
    accent([[2.09,2.17,5.06,.013],[3.21,3.05,4.34,.339,.301],[4.31,3.76,3.02,.42,.37],
      [5.09,3.86,1.27,.46,.39],[5.48,3.59,-.92,.45,.4],[5.32,3.01,-2.94,.416,.39],
      [4.73,2.27,-4.38,.38,.35],[3.91,1.67,-5.49,.31,.28],[3.08,1.28,-6.15,.019]],2.12);
    accent([[3.18,1.28,4.39,.011],[4.18,1.61,3.74,.31,.29],[5.21,1.66,2.34,.377,.33],
      [5.91,1.48,.47,.414,.38],[6.04,1.05,-1.61,.43,.38],[5.69,.53,-3.21,.408,.37],
      [4.93,.05,-4.49,.362,.33],[4.15,-.28,-5.19,.27,.24],[3.48,-.63,-5.73,.014]],2.03);
    if(s<0)accent([[3.84,.49,3.63,.011],[4.43,.66,3.06,.18,.16],
      [4.97,.67,2.49,.21,.18],[5.47,.47,1.61,.013]],.64);
  }
}

function cheek(m:Sculpt){
  // One fine hooked tendril and one wider countercurve, both clear of
  // the outer lash as they pass between the cheekbone and the ear.
  lock(m,[[-4.58,1.01,2.72,.18],[-4.63,-.64,2.87,.44,.33],[-4.47,-2.52,2.89,.37,.25],
    [-3.76,-3.91,3.41,.26,.19],[-2.87,-5.21,3.87,.17,.1],[-2.64,-6.03,3.85,.1,.061],
    [-2.86,-6.53,3.62,.049],[-3.2,-6.54,3.51,.009]],ebony,
    {axis:[-.51,.02,1],edge:.67,light:[.32,.087,.083],gleam:[.46,-.81,.31]});
  lock(m,[[4.08,1.61,3.01,.11],[4.42,.05,3.49,.49,.36],[4.45,-2.48,3.13,.52,.38],
    [4.91,-4.51,3.31,.61,.34],[5.07,-6.23,3.36,.45,.33],[4.79,-7.47,3.42,.25,.17],
    [4.02,-8.17,3.69,.012]],ebony,{axis:[.61,.01,1],edge:.74,light:[.61,.125,.14],gleam:[.72,-.77,.54]});
  lock(m,[[4.58,-1.58,2.9,.14],[4.97,-3.51,3.02,.22,.13],[5.47,-5.28,3.04,.17,.11],
    [5.39,-6.73,3.13,.083,.052],[4.76,-7.72,3.48,.011]],ebony,{axis:[.51,0,1],thin:true});
}

function cuff(m:Sculpt,x:number,y:number,z:number,s:number){
  m.grid(32,18,(u,t)=>{
    const a=tau*u,h=Math.sin(a),d=Math.cos(a);
    const edge=Math.min(t,1-t),lip=smooth(.072,.013,Math.abs(edge-.135));
    const r=.75+.078*lip-.115*smooth(.112,0,edge);
    const glint=smooth(.25,.033,Math.abs(Math.sin(a-.41+.19*t)));
    const metal=dye(gold,bronze,.067+.63*Math.abs(h)**3+.61*smooth(.081,0,edge));
    return {p:[x+r*h+.13*s*(t-.5),y+1.28*(t-.5),z+r*d],
      c:dye(metal,'#FFFDF6',.48*lip+.73*glint),art:[.54,0,.41]};
  },true);
  const ends:Knot[]=[[0,.26,0,.29,.28],[.08,-.71,0,.62,.56],[.31,-1.86,-.12,.69,.42],
    [.97,-3.19,-.27,.49,.32],[1.77,-3.93,-.11,.21,.14],[2.28,-3.85,.19,.009]];
  for(const k of [-1,0,1]){
    const path=ends.map(([dx,dy,dz,w,d],j):Knot=>{
      const t=j/5;
      return [x+s*(dx+k*(.25+.69*t)),y+dy*(1+k*.19),z+dz+k*(.19+t*.46),w*(k?.56:1),d];
    });
    lock(m,path,ebony,{axis:[.31*s,0,k<0?-1:1],thin:k!==0,light:k===1?undefined:[.43,.1,.03],
      gleam:[.59,-.68,.71],twist:-.45*s});
  }
}

export function hair(head:Sculpt,fasten:Fasten){
  roots(head);
  cheek(fasten([-1.28,5.91,3.41],.08,0,'fringe'));
  // The shared over-shoulder solver is anatomical left. The longer,
  // unthreaded braid trails behind the opposite shoulder on the drape.
  const left=fasten([5.69,.42,-3.21],-.31,1,'plait');
  braid(left,[[4.19,1.12,-3.04,.23],[4.97,-1.98,-3.61,1.03,.93],[5.84,-4.79,-3.63,1.29,1.06],
    [6.59,-7.48,-.72,1.32,1.11],[6.58,-10.11,3.14,1.29,1.08],[6.26,-13.17,5.09,1.21,1.04],
    [5.93,-16.75,6.41,1.13,.97],[5.43,-20.21,6.76,1.02,.91],[5.17,-23.37,6.97,.83,.76],
    [5.19,-25.32,7.08,.53,.49]],[.47,.09,1],3.87,'threaded',.49);
  cuff(left,5.19,-25.31,7.08,1);
  const right=fasten([0,1,-5.03],.55,-1,'drape');
  braid(right,[[-2.74,-1.29,-4.96,.26],[-3.32,-4.01,-4.61,1.08,.94],[-4.13,-7.21,-6.72,1.34,1.07],
    [-5.37,-10.74,-8.49,1.37,1.13],[-6.64,-14.43,-10.03,1.28,1.07],[-7.39,-18.13,-11.39,1.22,1.04],
    [-7.73,-21.91,-12.72,1.13,.98],[-7.62,-25.44,-13.87,1.04,.91],[-7.23,-29.17,-14.92,.96,.85],
    [-7.02,-32.53,-15.79,.81,.74],[-7.11,-35.06,-16.32,.54,.5]],[-.24,.13,-1],5.16,'long',-.78);
  cuff(right,-7.11,-35.05,-16.32,-1);
}
