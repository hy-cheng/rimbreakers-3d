import {updateMeter} from './meter';
import {EWebAction,type MatchState} from '../../../src/sim/types';
import catalogue from './catalogue.json';
import initial from './reviews.json';
import sourceCounts from '../../../../Art/Motion/FlowReview/Capture/Recovered/ActionCounts.json';
import './progress.css';

export type Example={seed:number,tick:number,slot:number,player:string};
type Decision={note:string,filmed?:string,version?:string,figure?:string,motion?:string,evidence?:string};
type Ledger=Record<string,Decision>;
const {actions}=catalogue;
const title=(name:string)=>name.replace(/^TT_/,'Triple threat ').replace(/_/g,' ')
  .replace(/([a-z])([A-Z])/g,'$1 $2').replace(/\bL$/,'left').replace(/\bR$/,'right');
export function isFinished(d?:Decision){
  // Never count a rendered fallback, a historic 2D decision, or a review
  // of a different version. Approvals refer to the exact candidate.
  return !!d?.version && !!d.evidence && d.figure===d.version && d.motion===d.version;
}
type Item={id:number,name:string,family:string,count:number,example?:Example,inRegisterScan:boolean};
const rows:Item[]=actions;
export function progress(jump:(to:Example)=>void){
  const button=document.querySelector<HTMLButtonElement>('#progress')!;
  const dialog=document.querySelector<HTMLDialogElement>('#actions')!;
  const details=dialog.querySelector<HTMLElement>('#action-list')!;
  const summary=dialog.querySelector<HTMLElement>('#action-summary')!;
  const search=dialog.querySelector<HTMLInputElement>('#search')!;
  const filter=dialog.querySelector<HTMLSelectElement>('#filter')!;
  const visited=new Map<number,Example>();
  const unexplained=new Set<number>();
  let ledger:Ledger=initial;
  const total=rows.length;
  const mismatch=rows.some(a=>EWebAction[a.id]!==a.name) || Object.keys(EWebAction).length!==2*total;
  function collect(){
    let count=0,active=0,filmed=0;
    for(const a of rows){
      const d=ledger[a.id];
      if(isFinished(d)){count++;filmed++;}
      else if(d){active++;if(d.filmed)filmed++;}
    }
    return {count,active,filmed,left:total-count};
  }
  function refresh(){
    const {count,active,filmed,left}=collect();
    updateMeter(button,'Actions',count,active,total,filmed);
    if(!dialog.open)return;
    const problems=mismatch||unexplained.size;
    summary.textContent=problems?'The simulation has an unregistered action. Refresh the list.':
      filmed+'\u00a0filmed · '+count+'\u00a0finished · '+active+'\u00a0active · '+(left-active)+'\u00a0queued'+
      (visited.size?' · '+visited.size+'\u00a0seen\u00a0here':'');
    const needle=search.value.trim().toLowerCase();
    const list=document.createDocumentFragment();
    for(const a of rows){
      const d=ledger[a.id];
      const complete=isFinished(d),recorded=!!d?.filmed||complete,seen=visited.get(a.id);
      const to=seen??a.example;
      const label=title(a.name);
      if(filter.value==='filmed'&&!recorded||filter.value==='unfilmed'&&recorded||
         filter.value==='seen'&&!seen||filter.value==='active'&&(!d||complete)||
         filter.value==='queued'&&!!d||filter.value==='todo'&&complete||filter.value==='done'&&!complete||
         filter.value==='untested'&&to)continue;
      if(needle&&!(a.id+' '+a.name+' '+label+' '+a.family+' '+(to?.player??'')).toLowerCase().includes(needle))continue;
      const row=document.createElement('li');
      const text=document.createElement('div');
      const group=document.createElement('small');
      group.textContent='#'+a.id+'  /  '+a.family;
      const name=document.createElement('strong');name.textContent=label;
      const note=document.createElement('span');
      note.textContent=d?.note??(to?'Awaiting a complete 3D review.':a.inRegisterScan?
        'Seen in the league sample. Needs an example with the starting six.':'No example in the current sample.');
      text.append(group,name,note);
      const state=document.createElement('b');
      state.className=complete?'done':d?'active':'open';
      state.textContent=complete?'Finished':recorded?'Filmed':d?'In progress':'Queued';
      const action=document.createElement('button');
      action.type='button';
      action.disabled=!to;
      action.textContent=to?'Watch  ▶':'No replay';
      if(!to)action.setAttribute('aria-label','No playable example available for '+label);
      if(to){
        const clip=to.player+' · seed '+to.seed+' · frame '+to.tick;
        const caption='Example · '+clip;
        action.title=caption;
        action.setAttribute('aria-label','Watch '+label+' example · '+clip);
        action.onclick=()=>{dialog.close();jump(to);};
        const detail=document.createElement('small');
        detail.className='sample';detail.textContent=caption;
        text.append(detail);
      }
      const sources=sourceCounts[a.id];
      if(sources){
        const link=document.createElement('a');
        link.href='/experiments/toon/library.html#action='+a.id;
        link.target='_blank';link.rel='noopener';
        link.textContent=sources+' reference'+(sources===1?'':'s')+' ↗';
        link.setAttribute('aria-label',label+' · '+link.textContent);
        text.append(link);
      }
      row.append(text,state,action);
      list.append(row);
    }
    if(!list.childElementCount){
      const empty=document.createElement('p');
      empty.textContent=filter.value==='done'?'No action has passed both 3D reviews yet.':'No matching actions.';
      list.append(empty);
    }
    details.replaceChildren(list);
  }
  function open(){
    if(dialog.open)return;
    document.querySelector('#live-menu')?.setAttribute('aria-expanded','false');
    dialog.showModal();refresh();
  }
  function observe(state:MatchState,seed:number,tick:number){
    let change=false;
    for(const p of state.players){
      if(visited.has(p.actionId))continue;
      if(!rows[p.actionId])unexplained.add(p.actionId);
      else visited.set(p.actionId,{tick,seed,slot:p.index,player:p.name});
      change=true;
    }
    if(change&&dialog.open)refresh();
  }
  refresh();
  button.onclick=open;
  dialog.querySelector('button')!.onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  filter.onchange=search.oninput=()=>{refresh();details.scrollTop=0;};
  import.meta.hot?.accept('./reviews.json',next=>{
    if(next){ledger=next.default;refresh();}
  });
  return {observe,open,collect};
}
