import type { Lot } from './nightMesh';

const iron=0x19162a, lip=0x76617c;

// The side wall in the elbow of each street can be seen almost head-on
// from the court. Give its windows the same reveals as the front rooms.
export function apartmentEnd(m:Lot,x:number,y:number,z:number,face:number,light:number,style:number) {
  const depth=(t:number)=>z+t*face;
  m.box(x,y,depth(.046),1.412,1.773,.155,iron);
  const glazing=light||0x2b2b48;
  m.face([x-.574,y-.778,depth(.131)],[x+.574,y-.778,depth(.131)],
    [x+.574,y+.725,depth(.131)],[x-.574,y+.725,depth(.131)],glazing,light?.93:.91);
  // A pool of light at sill height falls off into the dark transom.
  for(let i=m.rgb.length-6;i<m.rgb.length;i++)m.rgb[i]*=.23;
  m.box(x,y+.376,depth(.16),1.2,.082,.074,iron);
  m.box(x,y,depth(.16),.057,1.6,.07,iron);
  const shade=style%2?0x604358:0x44354f;
  for(const d of [-1,1])m.box(x+d*.633,y,depth(.13),.101,1.72,.223,shade);
  m.box(x,y-.827,depth(.154),1.548,.124,.437,lip);
  m.box(x,y+.847,depth(.094),1.486,.154,.287,shade);
  if(style%4===1) {
    // AC cassette on brackets, clear of the pane above.
    m.box(x+.267,y-.593,depth(.436),.72,.444,.52,0x695970);
    for(let k=-1;k<=1;k++)m.box(x+.166,y-.598+k*.091,depth(.704),.447,.047,.069,iron);
  } else if(style%4===2){
    for(let i=0;i<3;i++)m.box(x,y+.647-.082*i,depth(.17),1.19,.039,.079,lip);
  }
}

// The number and position of rooms change from floor to floor. The cold
// side never gets the same lit rectangle repeated through a whole tower.
export function cornerHouse(m:Lot,x:number,z:number,face:number,w:number,h:number,variant:number) {
  const wall=(offset:number)=>z+offset*face;
  const trim=[0x624958,0x33335c,0x604561][variant%3];
  m.box(x,h-.341,wall(.131),w+.278,.142,.315,trim);
  for(const dir of [-1,1]){
    m.box(x+dir*(w*.5-.116),h*.5,wall(.077),.181,h,.131,trim);
    for(let j=0;j<4;j++)m.box(x+dir*(w*.5-.122),h-.78-j*.333,wall(.166),.249,.128,.162,lip);
  }
  for(let level=0;level<4;level++){
    const y=4.738+level*2.36;
    if(y+.93>=h)break;
    for(let j=-1;j<=1;j++){
      const which=variant*7+level*17+j*3;
      const lit=which%5<2||level===0&&j===0;
      apartmentEnd(m,x+w*.289*j,y,z,face,lit?[0xffaf81,0xd6818a,0xffbd78][which%3]:0,which);
    }
    if(level===1 || level===0&&h<7.8){
      m.box(x,y-1.086,wall(.442),w-.587,.147,1.185,trim);
      for(const dy of [-.876,-.208])m.box(x,y+dy,wall(.961),w-.83,.066,.068,iron);
      for(let j=-9;j<=9;j++)m.box(x+j*(w-.813)/18,y-.602,wall(.96),.044,.887,.051,iron);
    }
  }
  m.box(x+1.77,h+.418,z-face*2.13,1.804,.885,1.34,trim);
  m.box(x+1.77,h+.89,z-face*2.13,1.96,.106,1.54,iron);
  for(let k=0;k<4;k++)m.box(x+1.77,h+.23+k*.147,z-face*1.429,1.517,.068,.101,iron);
}
