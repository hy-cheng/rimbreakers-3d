import { CatmullRomCurve3 } from 'three';
import type { Colors } from './roster';
import { bell, mix, type Tailor, v } from './mesh';

// One continuous cross section from the collar down into the lining,
// over the folded opening, under the bag and back into the jacket.
// The ends gather inside the shoulder seams, leaving the right arm bare.
export function foldedHood(m:Tailor,c:Colors) {
  const section = new CatmullRomCurve3([
    [80.65,-2.25],[81.08,-2.95],[79.42,-4.38],[78.04,-5.7],
    [78.62,-6.39],[78.48,-7.05],[77.72,-7.53],[76.74,-7.24],
    [75.85,-7.55],[73.94,-7.77],[71.48,-7.1],[70.79,-6.36],
    [70.75,-5.58],[72.68,-4.78],[76.35,-4.2],[79.15,-3.2],
  ].map(([y,z])=>v(0,y,z)),true);
  function surface(u:number,t:number) {
    const p=section.getPoint(t);
    const span=Math.max(0,1-u*u)**.64;
    const slack=bell(t-.33,.124);
    // Nest the inner return below the nape on a chin-up shoulder check.
    const inset=1.04*bell(u-.05,.52)*bell(t-.069-Math.round(t-.069),.108);
    const folds=.29*bell(t-.54+.085*u,.041)-.22*bell(t-.486+.06*u,.031)
      +.16*bell(t-.397-.065*u,.026)-.09*bell(u,.036)*bell(t-.55,.18);
    return v(5.65*u,
      79.48+.12*u + span*(p.y-79.48+(.68*u-.46)*slack+.17*Math.sin(5*u)-inset),
      -1.17+span*(p.z+1.17-folds));
  }
  m.panel('hood');
  m.finishMask=[0,.086,.038,.5];
  m.grid(Array.from({length:65},(_,j)=>
    Array.from({length:73},(_,i)=>surface(i/36-1,j/64))),
    (_,j)=>j>=4&&j<15?c.shadow:c.primary,false);

  // Broken crest highlights and compressed creases follow the same
  // surface as the shell, keeping the edges seated while the neck turns.
  function fold(a:number,b:number,start:number,end:number,arc:number,
    color:string,width:number,top=false) {
    const path=Array.from({length:39},(_,i)=>{
      const t=i/38, u=mix(a,b,t);
      const p=surface(u,mix(start,end,t)+arc*Math.sin(Math.PI*t));
      if(top)p.y+=.022;
      else p.z-=.018;
      return p;
    });
    m.cord(path,path.map((_,i)=>.006+width*Math.sin(i*Math.PI/38)**.61),color,7);
  }
  m.finishMask=[0,.01,.045,.12];
  fold(-.974,.973,.29,.29,0,c.primary,.126,true);
  fold(-.809,-.085,.297,.272,.001,c.shine,.064,true);
  fold(.158,.921,.288,.292,-.008,c.shine,.046,true);
  fold(-.88,.24,.407,.487,.018,c.shadow,.061);
  fold(-.82,-.14,.49,.535,.027,c.primary,.044);
  fold(.15,.82,.48,.405,.009,c.fold,.046);
  fold(-.66,.53,.602,.535,.022,c.fold,.034);
  fold(.21,.85,.55,.462,.012,c.shine,.059);
}
