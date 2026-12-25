import {updateMeter} from './meter';
import clubs from '../../../src/leagueTeams.json';
import initial from './characters.json';

type Review={likeness:string,kit:string,game:string,note:string,filmed?:string,version?:string,figure?:string,motion?:string,evidence?:string};
const done=(d?:Review)=>!!d?.version && !!d.evidence && d.likeness==='Passed' && d.kit==='Passed' &&
  d.game==='Passed' && d.figure===d.version && d.motion===d.version;
const roster=clubs.flatMap(c=>c.players.map(p=>({id:p.id,number:p.number,name:p.name,club:c.name})));
const text=(tag:string,label:string,style='')=>{
  const node=document.createElement(tag);
  node.className=style;node.textContent=label;
  return node;
};
export function characterProgress(court:string[]){
  const button=document.querySelector<HTMLButtonElement>('#roster-progress')!;
  const dialog=document.querySelector<HTMLDialogElement>('#characters')!;
  const summary=dialog.querySelector<HTMLElement>('#character-summary')!;
  const list=dialog.querySelector<HTMLUListElement>('#character-list')!;
  const filter=dialog.querySelector<HTMLSelectElement>('select')!;
  const search=dialog.querySelector<HTMLInputElement>('input')!;
  const rank=(id:string)=>court.includes(id)?court.indexOf(id):court.length;
  const rows=[...roster].sort((a,b)=>rank(a.id)-rank(b.id)||a.name.localeCompare(b.name));
  let reviews:Record<string,Review>=initial;
  function collect(){
    const count=rows.filter(p=>done(reviews[p.id])).length;
    const active=rows.filter(p=>reviews[p.id]&&!done(reviews[p.id])).length;
    const filmed=rows.filter(p=>reviews[p.id]?.filmed||done(reviews[p.id])).length;
    return {count,active,filmed,left:rows.length-count,total:rows.length};
  }
  function refresh(){
    const {count,active,filmed,left,total}=collect();
    updateMeter(button,'Characters',count,active,total,filmed);
    if(!dialog.open)return;
    summary.textContent=filmed+'\u00a0filmed · '+count+'\u00a0finished · '+active+'\u00a0active · '+(left-active)+'\u00a0queued';
    const needle=search.value.toLowerCase().trim();
    const content=document.createDocumentFragment();
    for(const p of rows){
      const d=reviews[p.id],finished=done(d),on=court.includes(p.id),active=!!d&&!finished;
      const recorded=!!d?.filmed||finished;
      if(filter.value==='filmed'&&!recorded||filter.value==='unfilmed'&&recorded||
        filter.value==='court'&&!on||filter.value==='active'&&!active||
        filter.value==='todo'&&!!d||filter.value==='done'&&!finished)continue;
      if(needle&&!(p.name+' '+p.id+' '+p.club+' '+p.number).toLowerCase().includes(needle))continue;
      const row=document.createElement('li'),item=document.createElement('div');
      const art=new Image();art.className='figure';art.alt='';art.loading='lazy';
      art.src='/league/'+p.id+'.webp';art.title=p.name+' · approved illustration';
      const label=text('div','','label');
      label.append(text('strong',p.name),text('small','#'+p.number+'  /  '+(on?'On court':p.club)));
      const studio=document.createElement('a');
      const preview=new URLSearchParams({first:p.id,second:p.id==='val'?'dani':'val',solo:'1',pose:'stand',mute:'1'});
      studio.href='/experiments/toon/index.html?'+preview;
      studio.target='_blank';studio.rel='noopener';studio.textContent='Studio ↗';
      studio.setAttribute('aria-label','View '+p.name+' in Studio');
      label.append(studio);
      item.append(label);
      if(d){
        item.append(text('span',d.note));
        const checks=text('div','','checks');
        for(const [label,phase] of [['Face',d.likeness],['Kit',d.kit],['Live',d.game]]){
          const block=text('span',label+'  ');
          block.append(text('em',phase,phase==='Passed'||phase==='Approved design'?'keep':phase==='Revising'?'work':''));
          checks.append(block);
        }
        item.append(checks);
      }
      const phase=text('b',finished?'Finished':recorded?'Filmed':active?'In progress':'Queued',finished?'done':active?'active':'open');
      row.append(art,item,phase);content.append(row);
    }
    if(!content.childNodes.length)content.append(text('p',filter.value==='done'?'No character has passed all three checks yet.':'No matching players.'));
    list.replaceChildren(content);
  }
  function open(){
    if(dialog.open)return;
    document.querySelector('#live-menu')?.setAttribute('aria-expanded','false');
    dialog.showModal();refresh();
  }
  button.onclick=open;
  dialog.querySelector('button')!.onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
  filter.onchange=search.oninput=()=>{refresh();list.scrollTop=0;};
  import.meta.hot?.accept('./characters.json',next=>{
    if(next){reviews=next.default;refresh();}
  });
  refresh();
  return {collect,open};
}
