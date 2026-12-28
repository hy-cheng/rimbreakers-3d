import type { Form } from '../../../toon/heads/portrait';
import { dye, line, smooth, type Brush, type Sculpt, type Tint } from '../../../toon/heads/sculpt';
import type { Portrait } from './portraits';

export function details(head:Sculpt,form:Form,fit:Portrait,skin:string,id:string){
  const {nose:[tip,,,wing],jaw:[,,,,,relief],age=0}=fit;
  const broad=smooth(.38,.91,wing);
  const dark=dye(skin,'#3D1020',.786),warm=dye(skin,'#861D25',.499);
  const bright=dye(skin,'#FFEDDA',.396-.127*relief);
  // One side of the nose is a lit edge. The other is a warm plane
  // broken at the tip so its return still reads in a three-quarter view.
  head.stroke([[-.034,tip+1.089,.002],[-.117,tip+.573,.029],
    [-.152-wing*.14,tip+.134,.047],[-.101,tip+.051,.002]],form.at(.047),dye(bright,skin,.473*broad));
  head.stroke([[.031,tip+.641,.001],[wing*.19,tip+.201,.063],
    [wing*.35,tip-.053,.103],[wing*.203,tip-.259,.001]],form.at(.049),warm,[.66,1,0]);
  head.disc(-.085,tip+.056,.088+.091*broad,.038+.024*broad,form.at(.055),bright);
  for(const s of [-1,1]){
    const draw=(points:Brush[],c:Tint=warm)=>{
      head.stroke(points.map(([x,y,w])=>[s*x,y,w]),form.at(.063),c,line);
    };
    draw([[.281*wing,tip-.357,.002],[.719*wing,tip-.278,.032+.048*broad],
      [1.099*wing,tip-.359,.001]],dark);
    if(broad>.41){
      draw([[.744*wing,tip+.524,.002],[wing,tip+.164,.049],[1.021*wing,tip-.077,.002]],dye(bright,skin,.51));
      draw([[.919*wing,tip+.155,.001],[1.084*wing,tip-.091,.052],[1.034*wing,tip-.339,.028],
        [.891*wing,tip-.46,.001]],dark);
      draw([[.137*wing,tip-.376,.001],[.486*wing,tip-.33,.081],[.757*wing,tip-.305,.114],
        [.971*wing,tip-.411,.001]],dye(skin,'#2D0F14',.838));
      draw([[.228*wing,tip+.93,.002],[.423*wing,tip+.516,.032],[.613*wing,tip+.309,.002]],
        dye(skin,'#6A2A1D',.499));
    }
    if(relief>.48){
      draw([[1.243,-2.724,.004],[2.111,-2.849,.034],[3.016,-2.576,.002]]);
      draw([[3.141,-2.391,.002],[3.481,-2.368,.031],[3.834,-2.494,.001]]);
      draw([[.197,-1.718,.002],[.319,-1.044,.054],[.628,-.512,.004]],dark);
    }
    if(age>.31){
      draw([[.338,-.764,.003],[.296,-.09,.046],[.527,.421,.001]]);
      draw([[1.046,-4.242,.004],[1.594,-4.535,.061],[1.966,-5.297,.002]],dark);
      draw([[3.449,-2.227,.002],[3.701,-2.182,.034],[3.983,-2.245,.002]],dark);
      draw([[1.277,-2.627,.001],[1.719,-2.934,.042],[2.633,-3.137,.027],[3.253,-2.932,.002]]);
    }
    if(age>.72){
      draw([[3.382,-3.113,.003],[2.961,-3.346,.062],[2.549,-3.444,.001]]);
      draw([[3.133,-2.621,.001],[3.493,-2.561,.036],[3.933,-2.869,.002]],dark);
      draw([[3.402,-3.39,.002],[2.817,-3.875,.061],[2.58,-4.491,.003]]);
    }
    if(fit.finish[0]>.43){
      for(let i=0;i<5;i++){
        const x=s*(2.119+i*.193),y=-3.332-.061*Math.sin(i*.793);
        head.stroke([[x-.081,y-.132,.001],[x,y,.016],[x+.117,y+.163,.001]],
          form.at(.038),dye(skin,'#CB5145',.587),[.713,1,0]);
      }
      head.disc(s*2.969,-3.12,.119,.037,form.at(.041),bright);
    }
  }
  if(age>.53)for(const y of [.884,1.441]){
    head.stroke([[-2.714,y+.34,.003],[-1.199,y,.038],[0,y-.183,.046],
      [1.132,y-.102,.034],[2.488,y+.394,.002]],form.at(.046),warm);
  }
  if(id==='sami')head.disc(3.248,-2.941,.128,.109,form.at(.071),'#26121E');
  if(id==='chief'){
    head.stroke([[-1.593,-6.26,.003],[-.912,-6.031,.053],[-.133,-5.956,.067],
      [.816,-6.028,.048],[1.423,-6.206,.002]],form.at(.061),dye(skin,'#7B3525',.596));
  }
  if(id==='goro'){
    head.stroke([[-2.468,-6.599,.002],[-1.473,-7.147,.044],[0,-7.386,.079],[1.37,-7.211,.052],
      [2.293,-6.709,.002]],form.at(.053),dye(skin,'#763320',.59));
    for(const s of [-1,1]){
      head.disc(s*2.931,-3.426,.206,.102,form.at(.074),bright);
      head.stroke([[s*3.134,-4.909,.003],[s*3.107,-5.476,.066],[s*2.703,-6.269,.002]],
        form.at(.077),dye(skin,'#763320',.654));
    }
  }
  if(id==='kenji')for(let i=-16;i<=16;i++){
    const t=i/16,x=2.689*t,y=-7.461+.598*t*t+.069*Math.sin(i*19.63);
    const h=.33+.159*Math.cos(i*8.13)-.101*t*t;
    const dark=dye(skin,'#271520',.791+.079*Math.cos(i*1.763));
    head.stroke([[x,y,.003],[x+.066*t,y+h*.467,.033],[x+.149*t+.074*Math.sin(i*11.78),y+h,.003]],
      form.at(.05),dark,[.633,.51,0]);
  }
  if(id==='ro'||id==='drew'){
    freckles(head,form,skin,id==='ro');
    if(id==='drew'){
      const tint=dye(skin,'#6B3522',.58);
      for(let i=0;i<57;i++){
        const x=3.26*Math.sin(2.4*i);
        const y=-7.58+.12*x*x+.93*((i*.618)%1);
        head.stroke([[x,y,.003],[x+.024*x,y+.067,.021],[x+.043*x,y+.123,.001]],form.at(.042),tint);
      }
    }
  }
  if(id==='liv'||id==='len')freckles(head,form,skin,id==='len');
  if(id==='riggs'||id==='dash')stains(head,form,skin,id==='riggs');
}

function freckles(head:Sculpt,form:Form,skin:string,len:boolean){
  const marks=[
    [1.296,-3.228,.048],[1.914,-3.157,.064],[2.331,-3.309,.089],
    [2.727,-3.261,.041],[2.906,-3.418,.069],[3.146,-3.077,.045],[3.32,-3.28,.049],
  ];
  if(len)marks.push([.312,-3.662,.07],[.741,-3.317,.069],[.932,-3.607,.047],
    [1.252,-3.537,.082],[1.664,-3.72,.064],[2.183,-3.774,.061],[2.856,-3.697,.043],
    [3.227,-3.669,.077],[3.357,-4.134,.065],[2.719,-4.099,.048],[2.472,-4.264,.041],
    [2.13,-4.119,.073],[1.667,-4.021,.045],[1.472,-4.226,.036],[.565,-3.971,.054]);
  for(const s of [-1,1])for(const [x,y,r] of marks){
    const spots=dye(skin,len?'#86402C':'#9E401F',len?.694:.581);
    head.disc(x*s,y+.084*Math.sin(x*6*s),r,r*.828,form.at(.059),spots);
  }
}

function stains(head:Sculpt,form:Form,skin:string,riggs:boolean){
  // The mechanic's oily palm print wraps around his right jaw. Dash
  // has two shorter soot streaks higher up, just below the goggles.
  const marks=riggs?[
    [-3.451,-5.57,.281,.789,-.29],[-3.614,-5.123,.212,.703,-.491],
    [-3.18,-5.164,.201,.577,-.979],[-3.689,-5.922,.119,.396,.376],
    [-3.291,-5.926,.141,.537,.316],[-3.3,-6.322,.139,.196,.104],
  ]:[
    [-2.846,-3.407,.244,.771,-1.197],[-2.641,-3.648,.199,.652,-.602],
    [-2.302,-3.39,.119,.411,-.39],[-2.53,-3.983,.096,.317,.239],
    [2.59,-3.289,.176,.697,1.117],[2.746,-3.569,.206,.524,.506],
  ];
  marks.forEach(([x,y,w,h,a],i)=>{
    head.grid(13,17,(u,v)=>{
      const r=2*u-1,t=2*v-1;
      const jag=.887+.149*Math.sin(24*t+i)+.114*Math.cos(17*r+13*t);
      const weight=smooth(.984,.472,Math.hypot(r,t)/jag);
      const px=x+1.736*w*r*Math.cos(a)+h*t*Math.sin(a);
      const py=y-1.736*w*r*Math.sin(a)+h*t*Math.cos(a);
      const c=dye(skin,'#231D23',weight*(riggs?.978:.857));
      return {p:form.at(-.008+.115*weight+.001*i)(px,py),c,art:[.344,1,0]};
    });
  });
  for(const [x,y,r] of riggs?[[-3.811,-4.423,.076],[-2.892,-5.483,.061],[-2.787,-5.311,.089],
      [-3.307,-6.199,.136],[-3.833,-5.555,.089]]:[[-3.251,-3.143,.059],[-2.884,-3.966,.103],[2.136,-3.464,.044],[3.064,-3.072,.072]]){
    head.disc(x,y,r,r*.893,form.at(.071),dye(skin,'#2F2A31',.799));
  }
}
