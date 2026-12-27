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

// Full-depth courtside studio. Walk-up channel between the front
// commentary desks and the bank of replay operators behind them.
function studio(g:Gallery,main:boolean,side=0) {
  const half = main ? 5.4 : 2.7;
  const width = half*2, wall = main ? -3.79 : -3.35;
  g.box(0,1.95,(wall-6.4)*.5,width,3.94,6.4+wall,dark);
  g.box(0,.075,-1.82,width,.29,4.14,slate);
  g.box(0,2.18,wall,width,3.86,.22,black);
  g.box(0,3.57,wall+.16,width,.079,.21,g.edge);
  g.box(0,3.79,-3.56,width,.279,5.66,slate);
  g.box(0,3.958,-3.97,width,.088,4.9,steel);
  for(let i=0;i<3;i++) {
    g.box(0,3.588,-.92-i*1.04,width-.24,.146,.144,dark);
    g.box(0,3.504,-.92-i*1.04,width-.37,.025,.089,i===1 ? white : g.color);
  }
  for (const s of sides) {
    const x = half*s;
    g.box(x-s*.09,1.9,-2.92,.195,3.8,6.36,slate);
    g.box(x-s*.14,1.93,.081,.346,3.86,.59,dark);
    g.box(x-s*.234,1.905,.389,.108,3.81,.045,g.color);
    g.box(x-s*.058,1.844,.336,.075,3.69,.211,steel);
    for (let i=0;i<6;i++)g.box(x-s*.227,1.91,-.68-i*.402,.118,3.01,.154,i===1?g.bright:g.edge);
    // The columns are raked toward the booth. Narrow slot lights on
    // the leading edge break up the dark frame at a distance.
    const top:Point=[x-s*.94,3.45,.203];
    g.rod([x-s*.11,1.31,.28],top,.224,steel);
    g.rod([x-s*.19,1.31,.38],[top[0]-.06*s,3.45,.308],.057,g.bright);
    g.box(s*(half-.7),3.856,-.79,1.41,.265,2.12,slate,0,0,-s*.23);
  }
  // Guard the raised deck and keep spectators back from the visor.
  g.box(0,4.023,-4.742,width,.242,2.885,dark);
  g.box(0,4.124,-3.33,width,.097,.144,g.edge);
  g.box(0,4.324,-3.301,width,.349,.083,slate);
  g.box(0,4.532,-3.248,width,.043,.038,g.color);
  for (const y of [4.692,4.926]) g.rod([-half,y,-3.32],[half,y,-3.32],.04,steel);
  for (let i=0;i<=width/1.35;i++) g.box(-half+1.35*i,4.568,-3.32,.041,.742,.039,steel);
  // The visor projects over the operators. In profile, the fascia returns
  // all the way back along the two curved end lights.
  g.box(0,3.62,-.091,width-.34,.661,1.54,dark);
  g.box(0,3.955,-.04,width-.23,.141,1.64,g.edge);
  g.box(0,3.967,.788,width-.29,.043,.038,g.bright);
  g.box(0,3.319,.63,width-.4,.075,.175,g.color);
  g.box(0,3.613,.68,width-.58,.4,.06,slate);
  g.ribbon(0,3.613,.716,width-.67,.375);
  for (let i=0;i<(main?7:3);i++) {
    const x= (i-(main?3:1))*1.341;
    for (let j=0;j<2;j++) monitor(g,x,2.11+j*.847,wall+.204,1.21,(i+3*j+1+(side>0?2:0))%4);
  }
  g.box(0,.63,wall+.856,width-.5,.85,1.49,0x172843);
  g.box(0,1.085,wall+.9,width-.5,.087,1.64,steel);
  g.box(0,1.055,wall+1.716,width-.5,.053,.039,g.color);
  const seats = main ? 7 : 3;
  for(let i=0;i<seats;i++) {
    const x = (i-(seats-1)*.5)*1.33;
    g.guest(x,.687,wall+1.21,(i*7+5+(side>0?3:0))%10,.81,0xc9ebff,1.34);
    g.box(x-.186,1.232,wall+1.58,.051,.28,.08,slate);
    g.box(x-.186,1.41,wall+1.58,.571,.349,.073,dark,-.01,-.14);
    g.box(x-.186,1.545,wall+1.596,.444,.018,.042,g.edge);
    g.rod([x+.26,1.101,wall+1.47],[x+.16,1.447,wall+1.26],.033,black);
  }
  g.box(0,.318,-1.123,width-.312,.196,1.16,0x151e38);
  g.box(0,.413,-1.125,width-.32,.078,1.15,g.edge);
  g.box(0,.461,-1.124,width-.34,.049,1.14,slate);
  for (let i=0;i<2;i++) {
    g.box(0,4.137+i*.31,-4.42-i,width,.198,1.06,slate);
    const count = main?15:7;
    for(let j=0;j<count;j++) g.guest(.652*(j-(count-1)*.5),4.241+i*.31,-4.3-i,
      (j*3+i*4+2)%10,.35,0x9dc2ff);
  }
}

function badge(g:Gallery,show:boolean) {
  g.box(0,3.503,.712,2.96,.646,.201,black);
  for (const s of sides) g.box(s*1.455,3.503,.834,.054,.53,.065,g.bright,-.28);
  g.lettering(0,3.513,.819,2.675,.523,show?'GAMETIME':'ON AIR','#f2f9ff',show?'#112856':'#ae1d3d');
}

// An illuminated desk with a return on each end. Keep the full 5.8 m
// club plate clear at the same depth as the Live venue-name mount.
function commentary(g:Gallery,home:boolean) {
  g.box(0,.725,.335,6.12,1.45,.635,dark);
  g.box(0,1.44,.27,6.24,.14,.861,steel);
  g.box(0,1.525,.255,6.27,.042,.9,g.edge);
  g.box(0,1.561,.207,6.16,.044,.734,slate);
  g.box(0,.528,-.456,5.814,.907,.961,0x142043);
  g.box(0,.948,-.385,5.842,.15,1.078,slate);
  if (!home) {
    g.ribbon(0,.73,.66,5.87,1.26);
    g.box(0,.742,.674,3.89,.98,.069,black);
    g.lettering(0,.737,.716,3.69,.897,'GAMETIME','#e7f9ff','#08152c');
  }
  for(const s of sides) {
    g.box(s*2.995,.73,.657,.077,1.326,.06,g.bright);
    g.box(s*3.12,.685,.155,.439,1.37,.438,g.edge,0,0,s*.47);
    for(let j=0;j<3;j++)g.box(s*3.12,.525+j*.164,.353,.32,.046,.051,g.bright,s*.16,0,s*.47);
    for(let i=0;i<2;i++) {
      const x=s*(.719+1.37*i);
      g.guest(x,.946,-.365,2+i+(s+1)*2,1,0xf7fbff,1.51);
      g.box(x,1.611,.064,.502,.051,.265,black);
      g.box(x,1.78,.193,.522,.33,.04,slate,0,-.331);
      g.box(x,1.772,.217,.072,.074,.021,g.bright,.775,-.331);
      g.rod([x+s*.454,1.58,.083],[x+s*.454,1.86,-.06],.026,black);
      g.rod([x+s*.454,1.86,-.06],[x+s*.239,1.96,-.17],.026,black);
      g.rod([x+s*.29,1.94,-.15],[x+s*.193,1.98,-.184],.075,dark);
      g.box(x-s*.41,1.598,.254,.236,.014,.282,white,0,0,s*.14);
    }
  }
}


// Roll-up fly packs between the two low club benches. This bank
// stays with the near cutaway stands throughout the orbit.
export function reverseStudio(g:Gallery) {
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

export function gameStudio(g:Gallery,home:boolean) {
  g.place(0,0,-10.8);
  studio(g,true);
  badge(g,false);
  commentary(g,home);
  for (const side of sides) {
    g.place(0,0,-10.8);
    // Interrupt the long ribbons with the two camera positions.
    for(const [x,w] of [[6.47,2.78],[11.969,4.08]]) {
      g.box(side*x,.526,.56,w,1.052,.53,dark);
      g.box(side*x,1.069,.55,w+.05,.06,.531,steel);
      g.box(side*x,.081,.819,w+.02,.051,.063,g.color);
      g.ribbon(side*x,.562,.832,w-.097,.867);
      for (const s of sides)g.box(side*x+s*w*.5,.501,.55,.065,1.02,.589,slate);
    }
    for(const x of [4.014,8.911]) {
      g.box(x*side,.078,.146,1.58,.156,1.922,dark);
      g.box(x*side,.167,.146,1.578,.04,1.924,slate);
      g.box(x*side,.119,1.114,1.548,.04,.016,g.color);
    }
    g.place(side*4.014,.191,-10.34,-side*.396);
    tvCamera(g,side+2);
    g.place(side*8.911,.191,-10.26,-side*.602);
    tvCamera(g,side+3);
    g.place(side*16.2,0,-side*8.1,-side*Math.PI/2);
    studio(g,false,side);
    badge(g,true);
    g.box(0,.398,.236,4.97,.795,.439,dark);
    g.box(0,.807,.233,5.04,.063,.488,steel);
    g.ribbon(0,.433,.462,4.85,.692);
    // Cross the feeds. One camera holds the corner, the other the key.
    g.place(side*16.629,.237,-side*8.1,-side*Math.PI/2+(side<0 ? .32 : .561));
    tvCamera(g,side<0?5:6);
  }
}
