import type {Body} from '../../../toon/roster';
import {is,type Pattern,cream,white,ink} from './design';
import {bar,both,clip,fill,gold,line,snap,twill,type Ctx} from './ink';

function buttons(c:Ctx,id:string){
  const officer=is.cop(id);
  const stitch=officer?'#29386799':'#6656719E';
  line(c,stitch,.113,'M-.61 61V76.82M.55 61V76.82');
  line(c,'#FFF8E975',.126,'M-.46 61V76.82');
  if(officer)line(c,'#455B999B',.19,'M-3.41 79.42L0 76.51L3.41 79.42');
  for(let y=63.21;y<78;y+=3.17)snap(c,-.04,y,.337,officer?gold:'#EFE1E2');
  if(id==='chuck')return;
  const top='#4E4B6988';
  const pocket='M1.87 73.1H5.96L5.9 69.23L4.07 68.49L1.88 69.3Z';
  // Sheer cotton follows the shirt dye. Only the folded lip catches light.
  fill(c,officer?'#FFFFFF38':'#FFFFFF09',pocket);line(c,top,.139,pocket);
  line(c,officer?top:'#FFFFFF55',.118,'M1.91 72.46H5.96');
  if(!officer)return;
  c.save();c.scale(-1,1);
  line(c,top,.14,pocket);
  const flap='M1.7 73.09H6.11V71.98L3.76 71.31L1.7 71.9Z';
  fill(c,'#A6B9EE',flap);line(c,'#243962',.143,flap);
  snap(c,3.97,72.23,.33,gold);
  if(id==='vera')bar(c,'#2E3558',2.45,73.82,2.81,.57);
  c.restore();
}

function blazer(c:Ctx,id:string,b:Body,back:boolean){
  // Follow the raised lapels on Brick and Slim all the way to the button
  // stance. Their white shirts show inside the opening when the tie lifts.
  if(back){
    line(c,'#110D18',.14,'M0 82V58');
    line(c,'#49383E',.116,'M.16 82V58');
    both(c,()=>{
      line(c,'#0C0A1480',.12,'M9.1 78Q5.24 69 5.32 60');
      fill(c,'#583D4547','M4.7 76L6.84 75.64L4.41 70.28Z');
    });
    return;
  }
  c.save();c.scale(1/b.build,1);
  fill(c,'#FFF3F4','M-4.2 82L-2.67 73.82L-.24 66.84H.29L2.77 73.82L4.27 82Z');
  fill(c,'#684F6355','M-3.84 80L-2.54 75.66L-.57 76.5L-3.66 80M3.31 78.92L.16 71.91L1.6 72.4Z');
  c.restore();
  const x=id==='slim'?5.86:5.06;
  c.save();c.translate(x,73.5);c.rotate(.1);
  fill(c,white,'M-1.83 0L-.83 .79L-.21 .51L.62 1.12L1.63 .93L1.71 0Z');
  bar(c,'#160F19',-2.08,-.36,4.19,.47);bar(c,'#48373C',-1.89,-.25,3.8,.31);
  c.restore();
  line(c,'#110F18',.31,'M.33 66.51L0 61.74V59');
  line(c,'#75555D8C',.105,'M.11 66.51L-.14 61.74V59');
  for(const h of [66.17,62.93])snap(c,.01,h,.47,'#54454D');
  both(c,()=>{
    line(c,'#231923',.11,'M5.83 71L4.87 60');
    fill(c,'#08061696','M.4 66Q3.04 65.53 7.34 67L2.88 65.35L4.9 63.86Z');
    fill(c,'#6A505649','M8.37 69L4.98 66.22L7.74 67.43Z');
  });
}

function marshal(c:Ctx,back:boolean,p:Pattern){
  const hi=p.team?.primary??'#FF8114',lo=p.team?.shadow??'#C64311',tape='#E4D9CE';
  const cloth=()=>{
    bar(c,hi,-13,58,26,26);
    for(const y of [62.88,68.74]){
      bar(c,gold,-13,y,26,2.7);
      bar(c,tape,-13,y+.64,26,1.41);
      line(c,lo,.12,`M-12 ${y}H12M-12 ${y+2.7}H12`);
    }
    both(c,()=>{
      const d='M6.38 82Q7.26 75.89 6.56 69.9';
      line(c,gold,2.41,d);line(c,tape,1.29,d);
      fill(c,'#9E2A0E66','M3 63L9 64.22L5.77 62.91L10 62.85L7.68 61.03L9.57 61.66L12 60.42L4.72 60.66Z');
    });
  };
  if(back)cloth();
  else{
    const opening='M-4.67 83Q-2.96 78.2-3.14 66.16L-5.15 58H-13V84ZM4.67 83Q2.96 78.2 3.14 66.16L5.15 58H13V84Z';
    clip(c,opening,cloth);
    line(c,lo,.21,opening);
  }
}

function pit(c:Ctx,id:string,back:boolean,p:Pattern){
  const tank=id==='zola';
  if(!back&&!tank)fill(c,white,'M-2.9 82L0 75L2.3 82Z');
  both(c,()=>{
    if(tank){
      line(c,'#D0D3D4',.17,'M9.21 75Q3.32 75.76 4.8 69.39L6 61.1');
      line(c,gold,.46,'M8.17 80Q4.26 77.91 7.02 73M6.77 68.64L5.04 63.82L5.7 61.2');
    }else{
      const edge='M4.49 82L6.96 77.24L6.1 71.23L7.36 67.79L5.51 65.68L6.21 60.76';
      fill(c,p.edge,edge+'H0V67.3L3.11 70.48L1.83 74.32L4.11 76.68Z');
      line(c,gold,.47,edge);
      if(back)line(c,cream,.149,'M4.58 78.94L2.67 73.9L3.64 70.03L4.67 65.32');
      else{
        bar(c,ink,1.64,73.42,3.88,.85);
        bar(c,'#A4A6A5',1.81,73.53,3.52,.49);
        bar(c,cream,1.8,73.68,1.43,.34);
        line(c,ink,.55,'M2.73 65.02L5.03 67.76');line(c,'#D3C7B1',.19,'M2.73 65.02L5.02 67.76');
      }
    }
  });
}

export function profession(c:Ctx,id:string,b:Body,back:boolean,p:Pattern){
  if(is.suit(id))blazer(c,id,b,back);
  if(is.cop(id)||is.office(id)){
    if(!back)buttons(c,id);
    else{
      line(c,'#35294266',.12,'M-11 76.87Q0 74.94 11 76.87M.23 75.8V69.3M-.22 75.8V69.3');
      fill(c,'#55344924','M-2 75.99L-.13 67.73L-1.72 69.51L-2.06 65.4Z');
    }
    if(id==='chuck')marshal(c,back,p);
    if(is.cop(id)){
      both(c,()=>{
        const path='M4.4 81.43L4.86 79.55L10.2 77.56L10.2 80.52L5.39 82.01Z';
        fill(c,'#171B34',path);
        for(const x of [6.3,7.54])line(c,gold,.64,`M${x} 81.49l.59-2.38`);
        snap(c,5.39,80.66,.29,gold);
      });
    }
  }
  if(is.pit(id))pit(c,id,back,p);
}

export function workPants(c:Ctx,id:string,p:Pattern){
  if(is.suit(id)||is.office(id)){
    twill(c,'#0508171A',.27);
    both(c,()=>{
      fill(c,'#0C071998','M2.76 60L2.44 54.31L3.52 56.37L4.73 50.03L4.22 57.81L4.98 58.1L4.35 59.69Z');
      fill(c,'#D1ADBA27','M4.36 60L5.1 55L5.7 57.11L7 60Z');
    });
  }else if(is.cop(id)){
    both(c,()=>{
      const line1='M6.43 61Q8.34 53.57 8.56 39';
      fill(c,p.edge,line1+'H14V62Z');
      line(c,white,.86,line1);line(c,'#90B4FF',.42,'M7.68 61Q9.05 54 10.52 39');
    });
  }else if(is.pit(id)){
    both(c,()=>{
      const turn=id==='zola'?'M6.27 61L6.03 56L7.68 53L7.44 47':'M5.46 62L6.04 55.69L7.91 52.66L7.4 46';
      fill(c,p.team?.secondary??'#292632',turn+'H13V62Z');
      line(c,id==='zola'?cream:gold,.61,turn);
    });
  }
}
