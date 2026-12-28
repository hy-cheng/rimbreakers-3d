import { athlete, sides, tint, type Colors, type MensHero } from './roster';
import { equipment, trackStripe } from './wardrobe';

type Brush = {
  stitch:(path:string,x:number,dy?:number)=>void;
  paint:(path:string,color:string,edge?:string,width?:number)=>void;
  line:(path:string,color:string,width?:number)=>void;
  bar:(x:number,y:number,w:number,h:number,color:string)=>void;
  mirror:(x:number,sign:number,draw:()=>void)=>void;
};

// Measurements are in the same unrolled bind space as fabric.pattern.
// Keep contrasting insets below the armhole and clear of open hems.
// Neck, opening and rolls are sewn. The track suit has one closed side.
export function mensPrint(id:MensHero,c:Colors,shorts:Colors,{paint,line,bar,mirror,stitch}:Brush) {
  const kit=equipment(id)!;
  const trim=c.signature?kit.piping!:id==='kai'?c.secondary:c.print;
  const inset=c.secondary;
  const pale=c.signature?'#FFF6EB':c.print;
  const highlight=tint(c.primary,'#FFF9EE',c.dark?.046:.14);

  function vest(back:number) {
    for(const x of [0,back])mirror(x,x?-1:1,()=>{
      paint('M-7.7 71.9Q-6 66.8 -1 67.6L-4.2 67L-.7 65.8Q-5.3 66.6 -7.7 71.9Z',c.fold);
      paint('M-7.9 65.8Q-2.4 62.2 5.1 66.4L3.8 65L7.4 65.8L3.3 63.9L.7 63.4L2 64.3L-2.4 63.7Z',c.shadow);
      paint('M-4.2 64.9Q-.7 65.4 4.6 68.2L2 66.6L3.1 66.9Q.2 65.2 -4.2 64.9Z',highlight);
      paint('M5.9 71.9L4.8 68.5L3.6 68.1L4.8 69.1Z',c.fold);
      if(id==='kai'){
        stitch('M-7.4 69.1L7.2 73.1',0,.14);
        stitch('M-7.3 64.3L7.4 68.6',0,-.14);
        paint('M-7.4 69.1L7.2 73.1L7.4 68.6L-7.3 64.3Z',inset);
        paint('M-7.3 66.7L3.6 69.1L.4 67.8L7.4 69.7V68.6L-7.3 64.3Z',c.seam);
      }
      if(c.signature&&id==='kenzo'){
        stitch('M-7.7 67.6L-2.4 69.3L-3.2 68L4.4 70.3L6.9 69.9',0,-.16);
        // Keep the broad mint yoke inside both shoulder bindings. The
        // dark shell shows through at the throat and above each sleeve.
        paint('M-8.8 72.7L-6.2 73.2L-4.6 76.4L-2.6 77.5L0 76.9L2.6 77.5L4.6 76.4L6.2 73.2L8.8 72.7L8.3 70.8L6.2 71.4L6.9 69.9L4.4 70.3L-3.2 68L-2.4 69.3L-7.7 67.6Z',inset);
        paint('M-7.7 67.6L-5.5 72.2L-5.9 70.1L-2.4 72.3L-4.5 69.7L-2.4 69.3Z',tint(inset,c.primary,.34));
      }
    });
    // Teo's welts and Bo's pouch are separate raised pieces. A second
    // painted opening would cross the real one as the jacket bends.
    if(c.signature&&(id==='teo'||id==='bo'||id==='kenzo')){
      // Set the varsity sleeve into a narrow welt. Bo's softer rolled
      // armhole falls lower, with a double seam around its facing.
      if(id!=='kenzo')for(const x of [0,back])for(const sign of sides)mirror(x,sign,()=>{
        const path=id==='teo'?'M5.43 79.4Q5.31 73.35 8.57 70.09L8.14 62.04':
          'M6.34 79.4Q5.28 75.4 6.86 70.23L7.19 62.06';
        line(path,c.fold,.4);
        stitch(path,-.26);
        if(id==='bo')stitch(path,.26);
        else line(path,tint(trim,c.primary,.6),.128);
      });
      return;
    }
    for(const sign of sides){
      for(const x of [0,back])mirror(x,sign,()=>{
        if(c.signature&&id==='rio'){
          stitch('M2.9 67L9.6 73',0,.18);
          stitch('M3.8 63.3L9.6 66.1',0,-.18);
          paint('M2.9 66.1L9.6 72.1V66.1L3.8 63.3Z',inset);
          paint('M2.9 67L9.6 73V71.8L3.2 65.8Z',trim);
        }else if(id==='zane'){
          stitch('M8.7 72.8L2.8 67.4L5.3 68.4L4.1 65.2',-.18);
          paint('M8.7 72.8L3.1 66.2L5.2 67.3L3.6 63.6L7.9 67.4Z',trim);
          paint('M8.7 72.8L2.8 67.4L5.3 68.4L4.1 65.2L8.1 68.2Z',inset);
          paint('M4.09 67.76L8.46 72.2L6.31 68.84L7.36 69.31L5.46 66.72L5.96 68.43Z',c.signature?'#F86B24':'#FFF2DF61');
        }else if(id==='dante'){
          stitch('M8.6 72.6L4.1 66.7L5.9 67.3L4.8 63.8',-.166);
          paint('M8.6 72.6L4.1 66.7L5.9 67.3L4.8 63.8L8.9 68.1Z',inset);
          paint('M5.27 67.78L8.42 71.99L6.72 68.37L7.54 68.91L5.62 66.29L6.18 67.79Z','#FFFAEF52');
          line('M6.1 72.2Q7.9 68 8.7 64.2',trim,.32);
        }else if(id==='malik'){
          stitch('M8.9 72.7L5.1 69.1L6.2 66.9L4.8 64',-.34);
          paint('M8.9 72.7L5.1 69.1L6.2 66.9L4.8 64L8.7 65.9Z',inset,trim,.35);
          line('M6.04 69.74L7.5 67.09L6.89 65.29',trim,.138);
          paint('M5.54 69.03L8.54 70.18L6.73 68.84L7.39 68.94L6.53 68.09Z','#fff8df32');
        }else if(id==='kai'){
          stitch('M7.6 72.8L6.6 69.1L7.2 64.1',-.29);
          paint('M7.6 72.8L6.6 69.1L7.2 64.1L8.7 65.5L8.1 69.2L9.1 72.4Z',trim,pale,.23);
        }else{
          stitch('M8.9 72.5Q6.3 69.8 6.7 67.5L5.2 64',-.3);
          paint('M8.9 72.5Q6.3 69.8 6.7 67.5L5.2 64L7.4 65.4L8.4 68.3Z',inset,trim,.29);
        }
      });
    }
  }

  function thigh() {
    if(id==='teo'){
      stitch('M5.9 58.8L4.9 56.1L2 53.4',-.21);
      paint('M5.9 58.8L4.9 56.1L2 53.4L4.6 54.9L4 52.2L4.7 52.5L6.5 58.6Z',inset);
    }else if(id==='ari'){
      stitch('M6.3 58.6L6.9 54.1',-.29);
      paint('M5.4 58.6L2 54.3L4.3 55.6L2.7 52.4L6.6 56.4L4.9 55.8Z',trim);
      line('M6.3 58.6L6.9 54.1',trim,.3);
    }else if(id==='dante'){
      stitch('M5.4 58.6L3.5 55.3L2.1 52.8',-.22);
      paint('M5.4 58.6L6.3 58.8L4.9 55.4L6.4 52.6L5.1 52.8L4.1 54.5L2.1 52.8L3.5 55.3Z',inset);
      line('M4.3 58.5L5.1 52.8',trim,.27);
    }else if(id==='kai'){
      stitch('M4.7 58.8L3.9 55.8L1.8 53.5',-.3);
      paint('M4.7 58.8L3.9 55.8L1.8 53.5L4.2 54.6L5.5 52.4L6.8 52.9L5.6 56.1L6.4 58.5Z',trim,pale,.29);
    }else if(id==='malik'){
      stitch('M4.6 58.7L3.7 55.4L4.4 55.8L2.7 52.6',-.34);
      paint('M4.6 58.7L3.7 55.4L4.4 55.8L2.7 52.6L6.1 54.5L6.6 58.4Z',inset,trim,.32);
    }else if(id==='zane'){
      stitch('M5 58.7L2.3 54.7L4.2 55.3L3.4 52.4',-.2);
      paint('M5 58.7L2.3 54.7L4.2 55.3L3.4 52.4L7 54.6L6.5 58.5Z',trim);
      paint('M4.7 58.7L2 54.9L4.2 55.9L3.8 53.6L6.7 56.6Z',inset);
      line('M5.9 58.2L4.6 52.9',pale,.22);
    }else if(id==='rio'){
      stitch('M4.8 58.5L5.2 52.7',-.45);
      stitch('M6.2 58.5L6.6 52.9',.45);
      line('M4.8 58.5L5.2 52.7M6.2 58.5L6.6 52.9',inset,.62);
    }else if(id==='kenzo'){
      if(c.signature)return;
      paint('M3.5 58.7L6.6 58.7L6.2 52.6L4.8 53.1L4.7 55.4L2.5 56.2Z',inset);
      line('M5.7 58.4L5.4 53.4',trim,.36);
    }else{
      stitch('M2 54.3L6.8 57.2',0,-.43);
      line('M2 54.3L6.8 57.2',c.signature?trim:inset,.42);
    }
  }

  function hip(){
    if(id!=='kenzo'||!c.signature)return;
    // Each half of the shorts map meets at the outseam. Paint it once,
    // matching the lower map's angle at the last printed row (Y49.67).
    const k=4.96/3.5;
    const a=k*trackStripe.mint,b=k*trackStripe.pipe,d=k*trackStripe.edge;
    paint(`M2.7 59.34L3.74 57.1L2.88 56.08L4.2 54.9Q4.52 52.8 ${a} 50.32V49H${d}V50.32L7.83 54.6L6.62 56.2L7.24 58.16L6.89 59.34Z`,inset);
    paint('M2.88 56.08L5.7 57.7L4.22 56.2L5.31 56.68L4.2 54.9Z',tint(inset,c.primary,.42));
    paint(`M5.9 59.34L6.22 58.16L5.6 56.2L6.81 54.6L${b} 50.32V49H${d}V50.32L7.83 54.6L6.62 56.2L7.24 58.16L6.89 59.34Z`,trim);
  }

  function leg(back:number,s:number) {
    // A translucent print lets the same colour continue from the waist
    // to the ankle on each club's trousers, and through the cargo pleats.
    if(kit.trousers){
      if(id==='kenzo'&&c.signature){
        // One narrowing mint side panel, from the seat through the flexing
        // knee to the folded ankle. Keep the lime piping on the outer edge.
        const {mint:a,pipe:b,edge:d}=trackStripe;
        paint(`M${a} 48V46.1Q2.57 42.6 2.92 38.4L3.16 35.28L3.04 31.1L3.45 29.1L3.12 26.75L3.29 22.8L3.74 16.9L3.64 14.32L4.11 11.44L5.78 11.44L5.39 14.32L5.58 16.9L5.43 22.8L5.29 26.75L5.77 29.1L5.48 31.1L5.69 35.28L5.67 38.4Q5.58 42.6 ${d} 46.1V48Z`,inset);
        const fold=tint(inset,c.primary,.39);
        paint('M3.16 35.28L4.76 32.79L3.71 33.35L4.93 31.38L3.04 31.1Z',fold);
        paint('M3.45 29.1L4.83 30.11L4.09 28.54L3.12 26.75Z',fold);
        paint('M3.64 14.32L4.68 15.84L4.45 14.22L4.96 13.81L4.11 11.44Z',fold);
        paint(`M${b} 48V46.1Q4.94 42.6 5.06 38.4L5.07 35.28L4.88 31.1L5.17 29.1L4.71 26.75L4.89 22.8L5.08 16.9L4.91 14.32L5.31 11.44L5.78 11.44L5.39 14.32L5.58 16.9L5.43 22.8L5.29 26.75L5.77 29.1L5.48 31.1L5.69 35.28L5.67 38.4Q5.58 42.6 ${d} 46.1V48Z`,trim);
      }else if(id==='bo'&&c.signature){
        paint('M1.2 45.8L7.1 45.5L7.5 37.7L1.8 36.9Z',shorts.fold,shorts.deep,.24);
        paint('M1.6 43.3L3.1 38.1L4.1 40.6L5.7 37.8L2 37.3Z',shorts.shine);
        paint('M1.05 45.9L7.3 45.6L7.1 42.8L1.3 42.6Z',shorts.shine,shorts.deep,.23);
        line('M2 43.4L2.3 43.4M6.2 43.6L6.5 43.6',trim,.3);
        line('M1.4 24.1L5.8 19.3L4.1 16.7',trim,.31);
      }else{
        paint('M2.3 45.9L6.6 45.8L5.8 40.4L6.8 38.2L4.2 37.1L4.3 40.1Z',inset);
        paint('M3.7 25.7L6.8 24.6L4.7 21.6L6.2 15.7L3.2 16.9L2.4 23Z',inset);
        line('M5.4 45.4L5.1 41.6L5.7 38.4M5.1 24.8L3.9 22.1L4.9 16.9',trim,.3);
      }
      return;
    }
    const bottom=id==='zane'?24:5;
    bar(-s-.5,bottom,back*2+1,54-bottom,kit.tights??athlete(id).gear!);
    if(id==='teo'){
      const pad='M-2.8 33.4Q0 34.5 2.8 33.4L2.5 28.4Q0 27.4 -2.5 28.4Z';
      paint(pad,'#342F37','#17161E',.31);
      paint('M-2.5 33.2Q-.5 34.1 2.4 33.3L2 32.6L-.8 32.9L-2.3 31Z','#47404B');
      line('M-2.1 28.9Q0 28.1 2.1 28.9','#24202C',.17);
    }else if(id==='dante'){
      const pad='M-2.4 33.2Q0 35 2.4 33.2L2 28.3Q0 26.7 -2 28.3Z';
      paint(pad,'#31313F','#141624',.24);
      for(let j=0;j<5;j++)for(let i=0;i<3;i++){
        const x=i*1.08-1.35+(j%2)*.54,y=28.9+j*.94;
        line(`M${x} ${y}l.53 -.29v-.59l-.53 -.31l-.53 .31v.59Z`,'#282936',.086);
      }
      line('M-2.3 32.9Q-1.2 33.8 -.3 33.7','#565668',.12);
    }else{
      // Compression seams taper before the flexion crease. The crop
      // leaves Zane's calf exposed below the three-quarter hem.
      if(id!=='malik')line('M2.8 40.6L2.1 36.7','#E8DCD4',.15);
      if(id!=='zane')line('M2.8 26.3Q3.6 20.2 3.1 15.8','#E8DCD4',.15);
    }
  }

  function cuff(back:number,s:number) {
    const [ground,band]=kit.cuff!;
    const stripe=(y:number,h:number,color:string)=>bar(-s-.4,y,back*2+.8,h,color);
    stripe(48,9,ground);
    if(id==='bo'){
      for(let j=0;j<7;j++)line(`M${-s-.4} ${48+j}l${2*back+.8} 1`,band,.17);
    }else if(id==='dante'){
      stripe(50.35,.52,band);stripe(52.56,.52,band);
    }else{
      if(id==='kai')stripe(50.56,2.45,'#F7F5FF');
      stripe(51.13,1.3,band);
    }
  }
  return {vest,thigh,hip,leg,cuff};
}
