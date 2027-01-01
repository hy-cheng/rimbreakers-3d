import { add, mix, lerp, sub, scale, dot, tau, unit, type Knot, type Point } from './mesh';
import { cap, carmine, crimson, lock, reflect, type Fasten, type Finish } from './mane';
import { greenhouse } from '../../greenhouse/active';
import { Sculpt, curve, dye, loft, pointOn, gold, line, smooth } from './sculpt';

const rear:Point=[0,0,-1];
const crown:Point=[0,1,0];
const ruby={...crimson,base:'#B91D32',light:'#D83644',edge:'#330F22',return:'#651129'};
const rootRed={...carmine,base:'#951931',light:'#B32234'};

export function valHair(head:Sculpt,anchor:Fasten,softWeave=false) {
  cap(head,false,'#79142C');
  const back=anchor([-.15,.62,-3.3],.48,-1,'nape');
  const braid=anchor([5.69,.42,-3.21],-.31,1,'plait');
  rearMane(head,back);
  fringe(anchor([-1.28,5.91,3.41],0,0,'fringe'),anchor);
  plait(braid,softWeave);
}

function rearMane(head:Sculpt,back:Sculpt) {
  // Overlap across the occiput. The central crest and two side panels
  // form a continuous red crown above the lighter, independently moving ends.
  const mass=(path:Knot[],finish:Finish={})=>lock(head,path,ruby,{axis:crown,satin:true,...finish});
  mass([[-1.4,6.53,2.2,.26,.1],[-.45,6.79,.8,1.38,.52],[.71,6.58,-2.57,2.12,.63],
    [.93,4.42,-5.58,2.21,.78],[.54,1.28,-6.67,2.65,.93],[.05,-1.88,-6.56,2.29,1.03],
    [-.86,-4.57,-6.03,1.17,.72],[-2.14,-6.56,-5.1,.012]],{light:[.429,.056,.03]});
  mass([[-1.3,6.58,2.18,.26,.16],[-2.36,6.35,.47,1.33,.49],[-2.79,5.56,-2.48,1.71,.71],
    [-3.29,3.08,-4.92,1.88,.89],[-3.52,-.18,-5.39,1.62,1],
    [-4.25,-2.61,-4.93,1.21,.69],[-5.86,-4.12,-3.49,.014]],{light:[.39,.069,-.019]});
  mass([[-1.44,6.71,2.18,.21,.15],[.34,6.82,1.69,.68,.45],[2.58,6.1,-.71,1.52,.64],
    [3.85,4.18,-3.66,1.77,.81],[4.41,1.17,-4.88,1.81,.99],[4.82,-1.92,-4.61,1.41,.95],
    [4.16,-4.08,-4.41,0.62,0.54],[3.72,-5.23,-4.81,0.01]],{light:[.441,.063,.033]});
  mass([[-1.84,6.68,1.95,.27,.15],[-1.27,6.83,-.78,.64,.42],[-1.15,5.79,-4,.9,.58],
    [-1.47,3.48,-6,.99,.59],[-1.34,.12,-6.94,1.08,.66],[-1.95,-1.99,-6.92,.74,.43],
    [-3.41,-3.94,-6.28,.014]],{light:[.392,.076,-.004]});

  for(const side of [-1,1]) {
    const axis:Point=unit([side*.45,0,-1]);
    const flare=(path:Knot[],finish:Finish={},dark=false)=>
      lock(back,reflect(path,side),dark?rootRed:carmine,{axis,...finish});
    // The narrow lengths at the sideburn are behind the ear, not painted
    // on the cheek. A turned head reveals the richer red underside.
    const wisp=(path:Knot[],finish:Finish={},red=ruby)=>
      lock(back,reflect(path,side),red,{axis:[.23*side,0,1],satin:true,...finish});
    // Gather the short locks under the braid at the ear. The free side
    // flares outward while the bound side follows the base of the skull.
    wisp([[4.6,1.64,-1.47,.21,.18],[5.33,-.73,-1.69,.91,.71],
      side>0?[5.47,-2.23,-1.94,1.05,.78]:[5.96,-2.23,-1.84,1.16,.82],
      side>0?[4.91,-3.25,-2.71,0.6,0.41]:[6.95,-3.04,-1.91,.73,.52],
      side>0?[3.58,-4.24,-3.77,0.29,0.21]:[8.17,-3.37,-1.69,.39,.29],
      side>0?[2.72,-5.63,-4.58,0.007]:[9.15,-3.03,-1.85,.007]],{light:[.328,.048,-.021]});
    wisp([[4.86,-.36,-1.93,.23,.17],
      side>0?[5.37,-2.12,-1.84,0.99,0.79]:[5.99,-2.12,-1.71,1.17,.91],
      side>0?[4.86,-4.23,-2.58,0.89,0.72]:[6.47,-4.23,-2.47,1.13,.82],
      side>0?[3.98,-5.53,-3.45,0.58,0.42]:[7.19,-5.17,-2.28,.74,.49],
      side>0?[3.21,-6.74,-4.51,0.011]:[8.66,-6.21,-1.81,.011]],{fire:side<0?.87:1.4},carmine);
    wisp([[4.88,-2.71,-2.41,.17,.12],
      side>0?[5.03,-4.11,-2.56,0.67,0.48]:[5.8,-4.11,-2.56,.72,.52],
      side>0?[4.43,-6.27,-2.91,0.89,0.67]:[6.17,-6.27,-2.38,1.06,.76],
      side>0?[3.92,-7.97,-3.38,0.71,0.49]:[6.31,-7.97,-2.24,.82,.62],
      side>0?[3.31,-9.14,-4.46,0.44,0.26]:[6.09,-9.14,-3.66,.48,.28],
      side>0?[2.82,-10.14,-5.44,0.008]:[5.41,-10.14,-4.94,.008]],
      {fire:side<0?.81:1.4,light:[.39,.032,-.037]});
    wisp([[4.71,-3.36,-2.08,.13,.11],
      side>0?[4.52,-5.61,-2.44,0.54,0.42]:[5.13,-5.61,-2.13,.61,.48],
      side>0?[4.82,-7.13,-2.37,0.65,0.44]:[5.23,-7.13,-1.84,.78,.51],
      side>0?[5.08,-8.66,-3.31,0.52,0.42]:[5.31,-8.66,-3.31,.52,.42],
      [5.17,-9.68,-4.87,.23,.18],[4.51,-10.41,-5.31,.009]],{},carmine);
    // The flame shapes sweep behind the helix, leaving the earring visible
    // in profile. Their tips follow the nape as the head turns.
    const wing=(path:Knot[],light:Finish['light'],dark=false)=>
      lock(back,reflect(path,side),dark?carmine:ruby,{axis:[side,.17,-.22],light,satin:true});
    wing([[3.14,4.27,-2.64,.28,.21],[4.17,2.01,-4.35,1.16,.74],[4.73,-.32,-4.89,1.36,.89],
      [4.77,-2.23,-6.04,1.24,.87],[4.78,-3.24,-7.59,.63,.46],[4.47,-3.03,-8.69,.009]],
      [.43,.071,.054]);
    wing([[4.84,1.02,-2.21,.31,.17],
      side>0?[4.74,-1.63,-3.39,0.81,0.61]:[5.27,-1.63,-3.16,.99,.74],
      side>0?[4.83,-3.43,-4.46,0.99,0.78]:[5.79,-3.43,-4.08,1.13,.88],
      side>0?[5.29,-4.51,-6.07,0.89,0.61]:[5.69,-4.51,-5.89,.91,.64],[5.43,-5.32,-7.77,.64,.45],[5.18,-5.13,-9.39,.009]],
      [.39,.061,-.036],true);
    wing([[4.12,-.92,-3.38,.18,.14],[4.51,-3.33,-4.03,1.11,.79],[4.93,-5.27,-5.27,1.39,1.11],
      [5.21,-6.85,-5.89,.94,.74],[5.59,-7.98,-7.04,.42,.24],[6.14,-8.43,-8.59,.006]],
      [.493,.048,.019]);
    wing([[4.47,-1.02,-3.04,.18,.14],[5.07,-3.83,-3.66,1.17,.87],[5.4,-5.61,-3.68,1.12,.83],
      [5.2,-7.35,-4.34,.86,.65],[4.36,-8.61,-4.67,.55,.46],[2.94,-9.29,-5.23,.01]],
      [.38,.064,-.011]);
    flare([[1.21,3,-3.8,.58,.23],[1.4,.33,-5.25,2.35,1.4],[1.64,-2.33,-5.92,2.45,1.56],
      [1.66,-5.55,-5.7,2.02,1.18],[2.54,-8.5,-5.83,1.22,.85],
      [4.2,-10.31,-5.96,.018]],{fire:side<0?.95:1.4},true);
    flare([[3.18,3.9,-2.79,.32,.21],[3.69,.94,-4.38,1.83,1.27],[3.83,-2.33,-4.71,2.11,1.33],
      side>0?[4.18,-5.5,-4.67,1.42,0.99]:[4.72,-5.5,-4.54,1.68,1.03],
      side>0?[3.43,-7.46,-4.86,0.61,0.53]:[6.53,-7.27,-3.91,.88,.63],
      side>0?[2.87,-9.12,-5.33,0.011]:[8.32,-7.86,-3.34,.011]],{fire:.89});
    flare([[4.03,2.95,-1.49,.26,.24],[5.01,-.48,-2.61,1.41,.86],
      side>0?[4.93,-3.49,-3.02,1.23,.97]:[5.62,-3.49,-2.96,1.61,1.13],
      side>0?[4.6,-5.76,-3.22,0.86,0.59]:[6.71,-5.76,-2.62,1.09,.72],
      side>0?[3.56,-7.1,-3.92,0.47,0.31]:[8.09,-6.51,-1.94,.64,.37],
      side>0?[2.9,-8.1,-4.81,0.012]:[9.27,-6.56,-1.1,.012]]);
    flare([[3.53,1.91,-3.14,.31,.14],[3.33,-.83,-5.16,1.33,.79],[3.29,-3.18,-6.15,1.35,.94],
      [3.04,-5.48,-6.46,.97,.64],[3.43,-7.54,-6.1,.52,.38],
      [4.39,-9.14-side*.62,-5.89,.015]],{fire:side>0?.92:1.4,light:[.379,.045]});
    flare([[.46,.54,-5.1,.49,.46],[.55,-2.12,-6.17,1.63,1.09],
      [.97,-4.41,-6.38,1.49,1.17],[2.45,-6.71,-6.16,.8,.73],[3.88,-7.29,-5.83,.011]],
      {fire:side<0?.77:1.4},true);
    flare([[3.45,.66,-2.22,.21,.18],[4.59,-2.29,-3.06,1.56,1.15],
      [4.74,-5.43,-3.53,1.83,1.17],[5.34,-8.54,-5.14,1.07,.84],[5.17,-10.49-side*.21,-6.48,.017]],
      {fire:side>0?.82:1.4},true);
  }
  // The crest has one direction of growth. Start the shorter upper locks
  // at different heights, in front of the longer, darker lengths below.
  const falling=(path:Knot[],finish:Finish={},tone=ruby)=>
    lock(back,path,tone,{axis:rear,satin:true,...finish});
  falling([[-.76,-.14,-5.33,.29,.25],[-.58,-2.51,-6.21,1.91,1.03],
    [-.41,-5.14,-6.64,1.83,1.02],[-.85,-7.51,-6.7,1.27,.79],
    [-1.61,-8.97,-6.41,.56,.41],[-2.91,-9.91,-6.19,.009]],{},rootRed);
  falling([[1.97,.31,-6.01,.21,.16],[2.19,-2.24,-6.56,1.55,.96],
    [2.04,-4.55,-7.03,1.62,.93],[1.72,-6.69,-6.86,1.16,.76],
    [1.77,-8.37,-6.48,.72,.41],[2.57,-9.52,-6.19,.009]],{fire:.867},carmine);
  falling([[-2.37,2.76,-4.92,.29,.23],[-3.19,.47,-6.27,1.27,.86],
    [-3.16,-2.51,-7.18,1.61,.91],[-2.85,-4.39,-7.01,1.34,.87],
    [-2.67,-6.18,-6.78,.93,.61],[-3.13,-7.98,-6.71,.52,.37],
    [-4.21,-9.21,-6.29,.009]],{light:[.317,.061,.023]});
  falling([[.26,.86,-5.79,.16,.11],[.29,-1.56,-6.88,1.07,.66],
    [-.02,-3.37,-7.62,1.43,.85],[-.14,-5.67,-7.54,1.29,.81],
    [.42,-7.46,-7.13,.91,.53],[1.67,-8.89,-6.74,.43,.29],
    [3.11,-9.49,-6.71,.009]],{fire:.827},carmine);
  falling([[2.33,4.09,-4.67,.16,.08],[3.11,2.36,-5.83,1.17,.65],
    [3.47,.02,-6.39,1.53,.85],[3.66,-2.07,-7.14,1.32,.86],
    [3.69,-4.89,-7.29,1.08,.68],[4.23,-6.63,-7.26,.57,.44],
    [5.64,-8.04,-7.29,.008]],{light:[.223,.081,-.009]});
  falling([[1.37,5.07,-4.34,.24,.14],[1.53,3.58,-5.92,1.4,.91],
    [1.1,1.12,-7.01,1.87,.99],[.32,-1.69,-7.39,1.84,1.01],
    [.25,-4.27,-7.93,1.41,.77],[.87,-6.11,-7.95,.78,.51],
    [2.16,-7.53,-7.86,.008]],{light:[.233,.061,-.008]});
  falling([[-1.3,4.27,-4.51,.18,.13],[-1.49,2.63,-6.33,1.13,.78],
    [-1.33,.21,-7.42,1.28,.82],[-1.76,-2.03,-7.69,1.07,.76],
    [-2.36,-3.86,-7.81,.87,.61],[-3.57,-5.47,-7.68,.49,.37],
    [-4.91,-6.18,-7.27,.007]],{light:[.187,.057,.018]});
  falling([[-.32,2.21,-6.54,.11],[-.78,.13,-7.84,.57,.48],
    [-.85,-2.06,-8.19,.76,.58],[-.71,-3.98,-8.41,.62,.47],
    [-.88,-5.27,-8.38,.42,.27],[-1.47,-6.58,-8.11,.008]],{});
}

function fringe(head:Sculpt,anchor:Fasten) {
  const bang=(path:Knot[],finish:Finish={},dark=false)=>
    lock(head,path,dark?carmine:ruby,{axis:[0,.51,1],satin:true,...finish});
  for(const s of [-1,1]) {
    const side=(path:Knot[],finish:Finish={},dark=false)=>
      bang(reflect(path,s),{axis:[s*.55,.45,1],...finish},dark);
    // Follow the ridge at the side of the head all the way into the
    // receding locks. The large side flare alone leaves the skull exposed.
    side([[.53,6.63,1.61,.19,.17],[2.88,5.87,.38,1.17,.64],[4.35,4.27,-1.52,1.66,.95],
      [5.13,1.77,-2.37,1.71,1.05],[5.42,-.57,-2.73,1.43,.94],
      [5.66,-2.46,-3.48,.93,.58],[5.54,-3.48,-4.7,.49,.31],[5.39,-3.9,-5.74,.007]],
      {axis:[s,.76,.29],light:[.384,.067,.031]});
    side([[2.79,5.71,1.58,.11,.1],[4.43,4.21,.29,1.11,.61],[5.36,2.34,-.3,1.19,.79],
      [5.93,.58,-1.21,1.07,.81],[6.29,-.56,-2.68,.73,.56],[6.27,-.91,-4.49,.021]],
      {axis:[s,.27,.62],light:[.45,.082,-.039],gleam:[.426,-.2,.716,3]});
    side([[4.35,2.83,.42,.11,.07],[5.46,.43,-.26,.88,.65],[5.85,-1.12,-1.01,.91,.8],
      [6.13,-2.21,-2.42,.86,.67],[6.2,-2.81,-4,.39,.31],[6.02,-2.37,-5.48,.006]],
      {axis:[s,.12,.53]});
    side([[1.29,6.36,.26,.21,.14],[3.88,5.12,.92,1.47,.78],[5.29,2.36,.22,1.88,1.06],
      [5.89,.48,-.91,1.34,.92],[6.63,-.51,-2.71,.84,.67],[7.93,.02,-4.14,.018]],
      {light:[.347,.067,.012],gleam:[0]},true);
    side([[4.13,2.21,-1.22,.32,.18],[5.06,-.53,-2.55,1.43,.81],[5.31,-3.04,-2.98,1.36,.88],
      s>0?[5.54,-5.14,-2.95,1.01,0.73]:[6.27,-5.79,-2.71,1.21,.87],
      s>0?[5.11,-5.88,-3.48,0.54,0.36]:[7.43,-6.46,-3.18,.67,.4],
      s>0?[4.57,-6.19,-4.18,0.011]:[8.08,-6.19,-4.85,.011]],
      {fire:s<0?.72:1.5},true);
    const ends=anchor([s*4.09,-2.65,2.33],0,s,'temple');
    const axis:Point=[s*.55,.45,1];
    lock(ends,reflect([[4.23,1.94,2.09,.36,.23],[4.39,-.88,1.71,.46,.41],[3.79,-4.22,1.65,.34,.39],
      [3.84,-7.17,1.87,.39,.43],[4.31,-9.11,s<0?1.89:2.31,.44,.27],[3.96,-10.48,s<0?2.46:3.32,.012]],s),
      carmine,{axis,fire:s>0?.86:1.5});
    lock(ends,reflect([[3.97,2.82,1.83,.36,.19],[4.25,.35,2.24,.74,.56],[4.2,-2.48,1.91,.43,.41],
      [3.64,-5.39,2.27,.48,.41],[4.22,-8.57,s<0?2.21:2.77,.52,.47],[4.15,-10.27,s<0?2.64:3.68,.39,.26],
      [3.44,-11.76,s<0?2.79:3.92,.009]],s),ruby,{axis,fire:s<0?.67:1.4});
    if(s<0)rightFan(ends);
    side([[3.17,2.34,3.16,.32,.19],[3.7,.28,2.67,.97,.49],
      [4.02,-1.46,2.03,.56,.47],[3.657,-2.6,2.3,.39,.29],
      [3.18,-3.24,2.91,.206,.162],[2.72,-3.63,3.57,.006]],
      {axis:[s*.65,.19,1]},true);
  }
  // Right side of the part fans across the athlete's left temple.
  bang([[-1.4,6.63,2.03,.29,.19],[.8,6.73,2.34,1.11,.53],[2.92,5.47,2.64,1.38,.84],
    [4.64,3.24,2.37,1.48,.86],[5.71,1.06,1.28,1.34,.86],
    [6.43,-.08,-.79,.84,.65],[7.89,.45,-3.29,.009]],{light:[.435,.07,.033],gleam:[.49,-.3,.48,2]});
  bang([[-1.36,6.87,2.08,.31,.22],[.53,6.51,3.22,1.22,.56],[2.74,5.01,3.62,1.66,.87],
    [3.89,2.57,3.52,1.58,.94],[4.7,1.01,3.16,1.14,.69],
    [5.99,-.18,1.07,.69,.49],[7.61,.03,-1.38,.011]],{light:[.417,.065,.047],gleam:[.83,-.896,.6,3]});
  bang([[-1.41,6.82,2.34,.39,.24],[-.46,6.13,3.91,1.01,.63],[1.23,4.71,4.94,1.76,.83],
    [2.46,2.42,4.98,1.67,.86],[3.85,1.29,4.71,1.02,.57],[5.23,.82,4.46,.51,.43],
    [6.03,1.59,4.16,.01]],{light:[.414,.082,.019],gleam:[1,-.852,.861,1]});
  bang([[-1.27,5.79,3.31,.3,.23],[-.33,3.92,5.09,.88,.52],[.72,2.12,5.78,1.03,.59],
    [2.29,1.03,5.41,.87,.52],[3.99,.81,5.1,.58,.35],[5.22,1.12,4.9,.31,.27],[5.86,1.93,4.62,.012]],
    {fire:.57,light:[.377,.057,-.021],gleam:[0]});
  // Right-eye side. Long shallow crescents leave the near lash clear.
  bang([[-1.63,6.57,2.32,.27,.2],[-3.58,5.16,2.39,1.26,.64],[-5.1,3.03,1.57,1.54,1.05],
    [-5.85,1.14,.78,1.18,.86],[-6.78,0,-.78,.71,.57],[-8.51,.17,-2.54,.01]],
    {light:[.37,.062,-.021],gleam:[.56,-.227,.718,3]},true);
  bang([[-1.61,6.79,2.41,.21,.15],[-2.71,5.78,3.68,1.16,.63],[-4.39,3.6,3.38,1.47,.97],
    [-5.5,1.21,2.58,1.05,.71],[-6.65,.17,1.62,.61,.47],[-8.36,.52,-.57,.008]],
    {light:[.457,.069,.027],gleam:[.63,-.87,.55,3]});
  bang([[-1.72,6.81,2.52,.29,.21],[-2.08,5.59,4.21,1.14,.61],[-2.61,3.48,5.11,1.36,.71],
    [-3.83,1.34,4.49,1.27,.77],[-5.44,.07,3.46,.84,.52],[-6.97,-.69,2.51,.39,.26],
    [-8.82,-.76,1.31,.01]],{light:[.376,.072,-.035],gleam:[1,-.727,.918,4]});
  // Centre blade runs between the eyes. Its curved red return is visible
  // in profile, so the design stays distinct when the face turns.
  bang([[-1.48,6.89,2.16,.27,.19],[-1.11,5.28,4.91,1.21,.63],
    [-.36,2.29,5.73,.95,.58],[.02,.09,5.66,.51,.31],[.07,-1.63,5.48,.013]],
    {light:[.368,.083,.011],gleam:[0]},true);
  bang([[-1.62,6.88,2.56,.23,.19],[-1.58,5.72,4.66,.81,.62],[-1.46,3.6,5.75,1.19,.71],
    [-1.16,.9,5.62,1.08,.61],[-.55,-1.18,5.6,.66,.32],[-.07,-2.23,5.65,.24,.17],
    [.57,-3.21,5.8,.006]],{light:[.355,.063,-.027],gleam:[1,-.93,.883,2],fire:.833});

  const tuft=anchor([-1.34,6.61,2.36],0,0,'crest');
  lock(tuft,[[-1.33,6.52,2.24,.17,.13],[-3.43,8.06,1.13,.26,.21],[-5.93,8.97,-.26,.347,.23],
    [-7.84,8.54,-1.88,.31,.21],[-8.67,7.44,-3.08,.174,.153],[-9.04,5.77,-4.07,.008]],
    crimson,{light:[.47,.087,.042],thin:true,axis:[-.61,.12,1]});
  lock(tuft,[[-1.23,6.61,2.42,.19,.13],[-4.09,7.94,4.57,.266,.23],[-6.42,7.38,6.78,.297,.195],
    [-8.11,5.26,7.85,.173,.131],[-8.55,3.29,8.21,.123,.078],[-9.25,1.96,8.44,.009]],
    crimson,{thin:true,light:[.39,.077,.02],axis:[-.62,.12,1]});
}

// Three loose lengths on the unbraided side share the temple bend. The
// first two pass behind the earring, then curl forward over the strap.
function rightFan(head:Sculpt) {
  const colour={...crimson,base:'#CD2D39',light:'#E43D42',tip:'#FC562A'};
  const front:Point=[-.28,.09,1];
  lock(head,[[-5.14,.33,-.89,.22,.19],[-5.89,-2.24,-1.53,.87,.56],
    [-6.72,-4.82,-1.47,.91,.55],[-6.96,-7.53,-.52,.985,.68],
    [-6.99,-9.55,2.12,.648,.438],[-7.12,-10.66,2.69,.345,.248],[-7.11,-11.72,3.17,.01]],
    carmine,{axis:front,fire:.815,light:[.417,.056,.015]});
  lock(head,[[-4.9,-.3,-1.27,.21,.19],[-5.67,-2.91,-1.54,.71,.55],
    [-6.44,-5.62,-1.44,.657,.45],[-6.35,-7.94,-.04,.898,.528],[-6.38,-9.72,2.54,.734,.42],
    [-6.14,-11.39,3.46,.518,.312],[-5.63,-12.85,3.922,.204,.144],[-4.73,-13.66,4.01,.012]],
    colour,{axis:front,fire:.69,light:[.51,.036,.03]});
  lock(head,[[-5.83,-2.59,-1.74,.14,.13],[-6.78,-4.03,-1.86,.49,.36],
    [-6.92,-6.39,-1.03,.534,.41],[-7.17,-7.88,.66,.4,.28],
    [-7.84,-8.95,.73,.217,.169],[-8.56,-9.25,.27,.008]],
    ruby,{axis:front,fire:.73,light:[.293,.057,-.013]});
}

function plait(head:Sculpt,softWeave:boolean) {
  const spine=[[5.63,1.38,-3.28,1.06],[6.87,-3.81,-3.55,1.31],[6.84,-8.54,.73,1.54],
    [6.32,-13.17,4.99,1.44],[5.81,-17.98,6.39,1.22],[5.61,-22.1,6.62,.73]];
  const tuck=(y:number)=>1.45*smooth(-.88,-4.88,y)*smooth(-9.26,-6.77,y);
  const core=Array.from({length:21},(_,i)=>curve(spine,i/20));
  // The recessed core is a shadow mass. Glare on its round cap reads
  // as a fastener above the first weave when Val raises her head.
  head.tube([[4.34,2.48,-3.28,.009,.009],...core.map(([x,y,z,w]):Knot=>[x,y,z-tuck(y),w*.675,w*.808])],'#75172D',[.47,0,.014],undefined,3,20);
  // Three continuous locks cross in alternating front/back order. Every
  // vertex is bound by the same six-section over-shoulder rig as the tie.
  const turns=16.8,rows=288;
  const phase=.741;
  for(let strand=0;strand<3;strand++){
    const knots:Knot[]=Array.from({length:rows+1},(_,i)=>{
      const t=i/rows;
      const [x,y,z,r]=curve(spine,t);
      const phi=(turns*t/6+strand/3)*tau+phase;
      const bloom=smooth(.005,.092,t)*smooth(1,.966,t);
      const lift=smooth(.11,.36,t);
      const mag=r*(.14+.86*bloom);
      const tx=Math.sin(phi),tz=-Math.sin(2*phi);
      const width=r*(.612+.01*lift)*(.45+.55*bloom);
      // Pressure flattens the concealed side at the shoulder. Ease the
      // exposed turns forward at the vest while retaining the tie point.
      const shoulder=mag*Math.max(0,tz)*.157*lift*smooth(.71,.45,t);
      const clearance=.175*smooth(-13,-16,y)*smooth(-21,-19,y);
      return [x+.642*mag*tx,y+shoulder,z+mag*tz*(tz<0?.225:.605)-tuck(y)+clearance,width,width*.96];
    });
    const frames=loft(knots,[0,.11,1],rows);
    const outward=frames.map((row,i)=>{
      const [x,y,z]=curve(spine,i/rows);
      return unit(sub(row.p,[x,y,z-tuck(y)]));
    });
    if(greenhouse)head.ribbon(24,rows,phase+strand);
    head.grid(24,rows,(u,_t,_i,j)=>{
      const row=frames[j],a=u*tau;
      const d=Math.cos(a),h=Math.sin(a);
      const n=add(scale(row.w,h),scale(row.n,d));
      const own=outward[j];
      const under=softWeave?smooth(.95,-.65,dot(n,own))*.79:smooth(.726,-.12,dot(n,own));
      const crest=n[1]+.255*n[2]-.08*n[0];
      const wash=dye('#AE142E','#E42F43',smooth(-.36,.39,crest));
      const warm=dye(wash,'#F85660',.304*smooth(.13,.3,crest));
      const shade=Math.min(1,.917*under+.87*smooth(-.39,-.86,crest));
      const c=dye(warm,'#440D23',shade);
      if(softWeave){
        const thread=.5+.5*Math.cos(9*a+.06*j+strand);
        return {p:pointOn(row,a),c:dye(c,'#ff8364',.105*thread**4*(1-under)),art:[.18,0,.26]};
      }
      return {p:pointOn(row,a),c,art:[.195+.318*under,0,.154]};
    },true);
    const brush=(t:number,a:number,flank=false)=>{
      const loc=t*rows,k=Math.floor(loc);
      const on=(j:number)=>{
        const f=frames[j];
        const plane=flank?Math.atan2(-f.w[0]+.11*f.w[2],-f.n[0]+.11*f.n[2]):
          Math.atan2(f.w[2]+.126*f.w[1],f.n[2]+.126*f.n[1]);
        const angle=plane+a;
        const h=Math.sin(angle),d=Math.cos(angle);
        return add(pointOn(f,angle),add(scale(f.n,d*.018),scale(f.w,h*.018)));
      };
      return lerp(on(k),on(k+1),loc-k);
    };
    for(let l=0;l<8;l++){
      const center=(.375+l*.5-phase/tau-strand/3)*6/turns;
      if(center<.201||center>.967)continue;
      const k=Math.round(center*turns),s=l%2?1:-1;
      const flex=Math.cos(k*1.704),arc=Math.cos(k*2.614);
      const focus=.143+.31*arc;
      // A thin cut follows the lower edge of each overlapping length.
      head.grid(14,1,(u,v)=>{
        const t=center+.058*(u-.445);
        const a=s*(-.985+.268*(u-.33)+.27*flex+(v-.5)*.101*Math.sin(Math.PI*u));
        return {p:brush(t,a),c:'#690E27',art:[.64,0,.061]};
      });
      // The returning arc of a lock remains visible in profile. Break
      // those lengths with a short curved slash just inside the bend.
      if(k!==8&&k!==13){
        head.grid(19,1,(u,v)=>{
          const t=center-.038-.005*flex+u*(.045+.008*arc);
          const angle=1.36+.31*flex+.24*Math.sin(Math.PI*u)+.46*(u-.47);
          const a=s*(angle+(v-.5)*(.1+.048*arc)*Math.sin(u*Math.PI));
          return {p:brush(t,a),c:'#82132B',art:[.724,0,.083]};
        });
      }
      // The two widest turns over the shoulder also expose their flank
      // to the far camera. Let the burgundy split die inside each turn.
      if(k===7||k===9||k===13){
        head.grid(28,1,(u,v)=>{
          const t=center-(k===9?.033:.025)+u*(k===9?.049:.041);
          const angle=.073+.18*flex+.17*Math.sin(u*Math.PI)-.651*u;
          return {p:brush(t,angle+(v-.5)*.156*Math.sin(u*Math.PI),true),
            c:'#6C0D23',art:[.743,0,.055]};
        });
      }
      // The broad loops face the same key as the crown. A few catch a
      // sliver on their return edge, and some fall in complete shade.
      const power=[.34,.13,.68,.21,.56,.085,.74,.195,.611,.102,.415,.08,.24][k-4];
      if(power<.09)continue;
      const scallop=[[0,0,0],[.145,-.09,.19],[.34,-.13,.33],[.39,-.04,.73],[.51,-.29,.23],
        [.623,-.107,.053],[.745,-.656,.143],[.88,-.12,.185],[1,.09,.09]];
      const flick=[[0,-.53,-.53],[.18,-.26,-.04],[.37,-.09,.083],[.42,-.155,.464],
        [.53,-.083,.261],[.766,-.11,.118],[1,.28,.28]];
      const glint=[[0,-.18,-.18],[.24,-.03,.1],[.59,-.19,.051],[.704,-.064,.338],
        [.824,.06,.197],[1,.107,.107]];
      const points=k%2?glint:k%3?flick:scallop;
      head.grid(24,3,(u,v)=>{
        const j=Math.max(1,points.findIndex(p=>p[0]>=u));
        const [a,b,c]=points[j-1],[d,e,f]=points[j];
        const lift=mix(mix(b,c,v),mix(e,f,v),(u-a)/(d-a));
        const t=center-.0035+.003*flex+((k%2?.017:.021)+.005*arc)*(u-.5);
        const lean=(u-.5)*(.267+.416*arc);
        const q=s*(focus+lean+.535*lift);
        const color=dye('#E9434A','#FFDBD4',power*(.272+.76*Math.sin(Math.PI*u)));
        return {p:brush(t,q),c:color,art:[.857,0,.09]};
      });
    }
  }
  const collar:Point=[5.61,-22.1,6.62];
  for (let j=-1;j<=1;j++) {
    head.grid(28,8,(u,v)=>{
      const a=u*tau,r=.77+.115*Math.sin(Math.PI*v);
      const c=dye('#974129',gold,.23+.77*Math.sin(Math.PI*v));
      return {p:add(collar,[r*Math.sin(a),(j+v-.5)*.251,.07+r*Math.cos(a)]),c,art:[.54,0,.99]};
    },true);
  }
  head.tube([[5.23,-22.42,7.43,.001],[5.1,-22.16,7.44,.049],[5.26,-21.87,7.39,.008]],
    '#FFFAF4',line,undefined,4,6);
  for(let i=-2;i<=2;i++) {
    const z=7.24-Math.abs(i)*.34;
    lock(head,[[5.61,-22.29,6.67,.23,.19],[5.61+i*.266,-23.14,z,.524,.482],
      [5.45+i*.56,-24.51,z-.051,.704,.445],
      [5.22+i*.836,-26.54+Math.abs(i)*.61,z-.152,.416,.332],
      [5.05+i*1.28,-29.22+Math.abs(i)*1.263,z-.539,.009]],i===0?crimson:ruby,
      {fire:i===-1?.85:1.5,light:[.422,.108,.03],gleam:[i===1?.48:i===-1?.27:0]});
  }
}
