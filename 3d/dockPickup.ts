import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import type { Scenery } from './outdoorDetail';

type Point = [number,number,number];

// Park the service truck with the sideline freight so both leave the
// shot together when the camera goes behind this bank of spectators.
export function dockPickup(s:Scenery,x:number,z:number) {
  const base=new Vector3(x,-.016,z);
  const turn=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),-.16);
  const axle=turn.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),Math.PI/2));
  const at=(u:number,v:number,w:number)=>new Vector3(u,v,w).applyQuaternion(turn).add(base);
  const box=(u:number,v:number,w:number,l:number,h:number,d:number,c:number)=>{
    const p=at(u,v,w);
    s.put(p.x,p.y,p.z,l,h,d,c,'box',turn);
  };
  const bar=(a:Point,b:Point,width:number,c:number)=>{
    const p=at(...a),q=at(...b);
    s.beam(p.x,p.y,p.z,q.x,q.y,q.z,width,c);
  };
  const dark=0x19192b, rail=0x393748, chrome=0xbbb3b1, paint=0x246177, cream=0xf4d9b0;
  const amber=0xff8e31, reflector=0xffedd3;

  // Recess the chassis and tyres under flared wheel arches. Leave the
  // top of the bed open, with tie rails and a steel cross-bed tool chest.
  box(0,.43,0,4.88,.33,1.52,dark);
  box(0,.65,0,4.96,.28,1.88,paint);
  box(-1.04,.92,0,2.88,.39,1.88,paint);
  box(-1.79,1.124,0,1.33,.072,1.83,cream);
  box(-1.8,1.172,0,1.12,.037,1.34,0xeacba6);
  box(-.39,1.13,0,1.61,.105,1.9,cream);
  box(-.18,1.826,0,1.32,.087,1.82,cream);
  box(-.18,1.88,0,1.18,.043,1.67,0xffe7bf);
  box(-.1,1.933,0,.29,.065,.93,dark);
  box(-.1,2.003,0,.225,.09,.84,amber);
  box(-.1,2.055,0,.18,.023,.72,0xffc484);
  box(.393,1.246,0,.085,1.08,1.8,cream);
  box(.445,1.475,0,.03,.46,1.55,0x302942);
  box(1.46,.797,0,2.03,.058,1.68,dark);
  for(let i=-4;i<=4;i++)box(1.46,.836,i*.164,1.95,.022,.062,rail);
  box(.73,1.012,0,.52,.366,1.61,0x807b8b);
  box(.73,1.214,0,.56,.06,1.66,chrome);
  box(1.012,1.11,0,.044,.1,.22,dark);
  box(2.42,.946,0,.13,.334,1.88,paint);
  box(2.5,1.026,0,.036,.079,.31,dark);
  box(2.509,.556,0,.149,.165,1.985,chrome);

  box(-2.48,.862,0,.062,.414,1.884,dark);
  box(-2.505,.542,0,.205,.19,1.986,chrome);
  box(-2.58,.438,0,.09,.1,1.68,rail);
  for(let k=0;k<3;k++)box(-2.52,.765+.1*k,0,.036,.034,1.05,chrome);
  for(const sign of [-1,1]){
    box(-2.524,.917,.728*sign,.055,.19,.32,reflector);
    box(-2.524,.754,.75*sign,.055,.07,.28,amber);
    box(-2.28,.59,.92*sign,.37,.24,.085,rail);
    box(2.5,.918,.803*sign,.058,.3,.2,0xcf4034);
    box(2.533,1.006,.803*sign,.028,.063,.194,amber);
    box(1.445,.946,.875*sign,2.066,.334,.13,paint);
    box(1.464,1.116,.874*sign,2.1,.062,.18,chrome);
    box(.605,.97,.947*sign,3.56,.078,.036,cream);
    box(.605,.898,.947*sign,3.56,.046,.036,amber);
    box(-.34,.4,1.006*sign,1.46,.087,.142,rail);
    box(-.34,.45,1.012*sign,1.42,.03,.142,chrome);
    box(.253,.799,.953*sign,.021,.611,.028,dark);
    box(.058,1.053,.97*sign,.21,.056,.058,dark);
    bar([-1.053,1.19,.89*sign],[-.967,1.277,1.091*sign],.056,rail);
    box(-.985,1.315,1.13*sign,.102,.17,.213,dark);
    box(-.925,1.315,1.13*sign,.023,.134,.175,chrome);

    for(const u of [-1.646,1.602]){
      const wheel=(w:number,d:number,width:number,c:number)=>{
        const p=at(u,.4,w*sign);
        s.put(p.x,p.y,p.z,d,width,d,c,'round',axle);
      };
      wheel(.926,.8,.326,dark);
      wheel(1.09,.507,.045,chrome);
      wheel(1.122,.364,.032,rail);
      wheel(1.151,.185,.05,chrome);
      const rim=(a:number):Point=>[u+.452*Math.cos(a),.4+.452*Math.sin(a),.993*sign];
      for(let j=0;j<6;j++)bar(rim(Math.PI*j/6),rim(Math.PI*(j+1)/6),.088,rail);
    }
  }

  // Raked windscreen and narrowing side glass. The warm reflected streaks
  // belong to the panes and follow the rake when viewed from the baseline.
  const xyz:number[]=[],colors:number[]=[];
  const pane=(a:Point,b:Point,c:Point,d:Point,bottom:number,top=bottom)=>{
    xyz.push(...a,...b,...c,...a,...c,...d);
    const lo=new Color(bottom).toArray(),hi=new Color(top).toArray();
    colors.push(...lo,...lo,...hi,...lo,...hi,...hi);
  };
  const corner=(sign:number):Point=>[-1.22,1.15,.915*sign];
  const pillar=(sign:number):Point=>[-.748,1.802,.847*sign];
  pane(corner(-1),corner(1),pillar(1),pillar(-1),0x25233a,0x514467);
  const glint=(w:number,width:number)=>pane(
    [-1.227,1.15,w],[-1.227,1.15,w+width],[-.755,1.802,w+.28+width],[-.755,1.802,w+.28],
    0x3d3d61,0x9c7890);
  glint(-.681,.202); glint(-.424,.052); glint(.359,.089);
  for(const sign of [-1,1]){
    const lower:Point=[.362,1.15,.915*sign], upper:Point=[.362,1.802,.847*sign];
    pane(corner(sign),lower,upper,pillar(sign),0x191d34,0x434665);
    pane([-.61,1.15,.922*sign],[-.37,1.15,.922*sign],[-.096,1.802,.854*sign],
         [-.336,1.802,.854*sign],0x292840,0x79648a);
    bar(corner(sign),pillar(sign),.079,cream);
    bar(lower,upper,.108,cream);
    bar([.024,1.15,.915*sign],[.024,1.802,.847*sign],.052,rail);
    bar(corner(sign),lower,.047,dark);
  }
  const glass=new BufferGeometry();
  glass.setAttribute('position',new Float32BufferAttribute(xyz,3));
  glass.setAttribute('color',new Float32BufferAttribute(colors,3));
  const cab=new Mesh(glass,new MeshBasicMaterial({vertexColors:true,side:DoubleSide,toneMapped:false}));
  cab.name='Dockyard · service truck cab';
  cab.position.copy(base); cab.quaternion.copy(turn);
  s.stage.add(cab);

  // Soft footprint attached to the same camera bank as the truck.
  const footprint=new BufferGeometry();
  const positions:number[]=[],rgba:number[]=[],indices:number[]=[];
  for(const [r,opacity] of [[.69,.83],[1,0]]){
    for(let j=0;j<24;j++){
      const a=j*Math.PI/12;
      const curve=(t:number)=>Math.sign(t)*Math.sqrt(Math.abs(t));
      positions.push(3.42*r*curve(Math.sin(a)),.007,1.66*r*curve(Math.cos(a)));
      rgba.push(.011,.007,.023,opacity);
    }
  }
  for(let j=0;j<24;j++){
    const next=(j+1)%24;
    if(j>0&&next)indices.push(0,j,next);
    indices.push(j,j+24,next,next,j+24,next+24);
  }
  footprint.setAttribute('position',new Float32BufferAttribute(positions,3));
  footprint.setAttribute('color',new Float32BufferAttribute(rgba,4));
  footprint.setIndex(indices);
  const shadow=new Mesh(footprint,new MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
  shadow.position.copy(base); shadow.quaternion.copy(turn);
  s.stage.add(shadow);
}
