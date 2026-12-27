import { type Gallery, type Point, sides } from './bowlGallery';

const white = 0xdff8ff, steel = 0x6484a8, slate = 0x25385a, dark = 0x0e182a, black = 0x070e1b;

// The screen wall alternates a telestrator, colour bars and audio meters.
// There are no static scores or game clocks to contradict live play.
function monitor(g:Gallery,x:number,y:number,z:number,w:number,feed:number) {
  const h=w*.568;
  g.box(x,y,z-.06,w+.084,h+.084,.112,black);
  g.box(x,y-h/2-.018,z,.072,.014,.02,feed===0 ? 0xff3c42 : g.bright);
  g.sign('feed'+feed,x,y,z+.004,w,h,c=>{
    const grad=c.createLinearGradient(0,0,68,120);
    grad.addColorStop(0,'#174369'); grad.addColorStop(1,'#091322');
    c.fillStyle=grad; c.fillRect(0,0,256,128);
    c.fillStyle='#1c80c3'; c.fillRect(4,4,248,13);
    c.fillStyle='#def9ff'; c.fillRect(11,9,45,3);
    c.fillStyle=feed===0 ? '#ff5155' : '#58ffe1'; c.fillRect(231,8,12,6);
    if (feed===1) {
      for (const [i,color] of ['#ecf3ff','#fdd102','#62ebff','#1fBB75','#e64a94','#ce3444','#2835a0'].entries()) {
        c.fillStyle=color;
        c.fillRect(11+i*33,23,33,61);
        c.fillStyle=i%2 ? '#d3dbe8' : '#29384a'; c.fillRect(11+i*33,88,33,12);
      }
      c.fillStyle='#151b2d'; c.fillRect(10,102,231,18);
    } else if (feed===2) {
      for(let i=0;i<24;i++) {
        const h=5+4*Math.cos(i*.83)+3*Math.sin(i*1.7);
        for(let j=0;j<h;j++) {
          c.fillStyle=j<7?'#41ddf6':j<10?'#fdd102':'#ff4a36';
          c.fillRect(14+i*9.6,105-j*6,6,4);
        }
      }
    } else {
      c.strokeStyle='#a8e6ff'; c.lineWidth=2;
      c.strokeRect(31,23,194,87);
      c.beginPath(); c.moveTo(128,23); c.lineTo(128,110); c.stroke();
      c.beginPath(); c.arc(128,66,14,0,Math.PI*2); c.stroke();
      for(const s of sides) {
        c.beginPath();c.arc(128+s*97,66,43,-Math.PI/2+s*Math.PI/2+Math.PI/2,Math.PI/2+s*Math.PI/2+Math.PI/2);
        c.stroke();
        c.strokeRect(128+s*97,53,-s*36,26);
      }
      for (const [i,[px,py]] of [[54,39],[70,67],[99,90],[85,54],[129,61],[153,79]].entries()) {
        c.fillStyle=i%2?'#ff6444':'#efffff';
        c.beginPath(); c.arc(feed===0 ? px : 256-px,py,5,0,Math.PI*2); c.fill();
      }
    }
    c.fillStyle='#c6f6ff';c.fillRect(12,116,88,2);
    c.fillStyle='#3384d2';c.fillRect(111,116,106,2);
  });
}

// Local +Z follows the lens axis. Large bodies, sunshades and split
// pedestal legs give the camera a silhouette in both gameplay views.
function tvCamera(g:Gallery,number:number) {
  for (let i=0;i<3;i++) {
    const a=i*Math.PI*2/3;
    const x=Math.sin(a), z=Math.cos(a);
    const shoe:Point=[x*.49,.116,z*.49];
    g.rod([0,.25,0],shoe,.1,slate);
    g.rod(shoe,[x*.126,.863,z*.126],.069,steel);
    g.rod([x*.34,.42,z*.34],[x*.126,.863,z*.126],.092,slate);
    g.rod([shoe[0],.054,shoe[2]],[shoe[0],.117,shoe[2]],.204,black);
    g.box(shoe[0],.17,shoe[2],.14,.054,.12,steel,0,0,a);
  }
  g.rod([0,.17,0],[0,1.12,0],.189,dark);
  g.rod([0,.86,0],[0,1.32,0],.112,0xa7bacc);
  g.rod([0,1.06,0],[0,1.125,0],.25,steel);
  // BNC cable and loop from the head to the base.
  const lead=(i:number):Point=>[.144+.074*Math.sin(i*.79),.231+.144*i,-.146-.372*Math.sin(i*.26)];
  for(let j=0;j<9;j++) g.rod(lead(j),lead(j+1),.023,black);
  g.box(0,1.303,0,.38,.25,.53,black);
  g.box(0,1.61,-.07,.45,.49,.82,slate);
  g.box(0,1.59,-.06,.48,.307,.75,0x9cacc7);
  g.box(0,1.84,-.07,.493,.117,.831,steel);
  g.box(0,1.952,.2,.21,.093,.077,0xed203e);
  g.box(0,1.961,.246,.154,.041,.021,0xff9184);
  for (const s of sides) {
    g.rod([s*.188,1.281,-.132],[s*.359,1.127,-.76],.052,black);
    g.box(s*.246,1.615,-.22,.024,.246,.268,dark);
    for(let j=0;j<4;j++)g.box(s*.257,1.607,-.309+j*.055,.021,.14,.017,steel);
    g.box(s*.241,1.57,.104,.04,.29,.277,g.edge);
  }
  g.box(0,1.552,.486,.601,.513,.484,black);
  g.box(0,1.557,.716,.611,.52,.092,steel);
  g.box(0,1.556,.768,.566,.471,.035,dark);
  g.box(0,1.852,.63,.664,.05,.472,0x38465e);
  for (const [i,c] of [0x04070c,0x699ddb,0x183761,0x080e1e].entries())
    g.rod([0,1.555,.776+i*.017],[0,1.555,.8+i*.017],.448-i*.08,c);
  g.rod([-.06,1.622,.854],[-.06,1.622,.875],.067,white);
  g.box(0,1.952,-.31,.097,.19,.098,dark);
  g.box(0,2.048,-.353,.442,.23,.14,dark);
  g.lettering(0,2.045,-.28,.413,.206,'CAM 0'+number,'#b5e7ff','#193554');
}

// The low replay station travels with the near cutaway.
export function replayStation(g:Gallery) {
  g.place(0,0,10.43,Math.PI);
  for (const s of sides) {
    for (let i=0;i<2;i++) {
      const x=s*(1.958+i*.991), h=i?.687:.834;
      g.box(x,.091,.281,.74,.169,.425,black);
      g.box(x,.167+h*.5,.281,.912,h,.603,dark);
      g.box(x,.171+h*.52,.612,.801,h*.861,.063,slate);
      for (const j of sides) {
        g.box(x+j*.422,.175+h*.5,.589,.047,h,.054,steel);
        g.box(x, .224+h*(j+1)*.449,.611,.874,.038,.051,steel);
        g.box(x+j*.206,.132+h,.631,.119,.112,.035,0x8191a2);
      }
      g.box(x,.143+h*.61,.646,.168,.093,.051,black);
      g.box(x,.156+h*.62,.673,.146,.022,.023,steel);
      g.box(x,.298,.659,.613,.071,.036,g.edge);
    }
    g.guest(s*.72,.022,.174,4+s,.8);
    g.box(s*.72,.367,-.18,.619,.72,.391,slate);
    g.box(s*.72,.525,.604,.61,1.04,.186,dark);
    g.box(s*.72,1.035,.568,.812,.061,.512,steel);
    monitor(g,s*.72,1.24,.621,.72,s+1);
  }
  g.box(0,.484,.61,2.64,.967,.438,dark);
  g.ribbon(0,.495,.835,2.59,.836);
}

// Leave ordinary seats behind the boards. The two broadcast cameras
// stand in breaks in the LED strip, clear of the team name at midcourt.
export function gametimeBoards(g:Gallery,home:boolean) {
  g.place(0,0,-10.8);
  g.box(0,.73,.478,5.98,1.46,.344,dark);
  g.box(0,1.43,.48,5.98,.062,.365,steel);
  if (!home) {
    g.ribbon(0,.73,.66,5.87,1.26);
    g.box(0,.742,.674,3.89,.98,.069,black);
    g.lettering(0,.737,.716,3.69,.897,'GAMETIME','#e7f9ff','#08152c');
  }
  for (const side of sides) {
    g.place(0,0,-10.8);
    // Each platform stops in front of the rail at local z=0.
    for(const [x,w] of [[5.428,4.836],[11.969,4.08]]) {
      g.box(side*x,.526,.56,w,1.052,.53,dark);
      g.box(side*x,1.069,.55,w+.05,.06,.531,steel);
      g.box(side*x,.081,.819,w+.02,.051,.063,g.color);
      g.ribbon(side*x,.562,.832,w-.097,.867);
      for (const s of sides)g.box(side*x+s*w*.5,.501,.55,.065,1.02,.589,slate);
    }
    const x=side*8.911;
    g.box(x,.078,.742,1.58,.156,1.32,dark);
    g.box(x,.167,.742,1.578,.04,1.32,slate);
    g.box(x,.119,1.404,1.548,.04,.016,g.color);
    g.place(x,.191,-10.036,-side*.602);
    tvCamera(g,side>0?2:1);
  }
}
