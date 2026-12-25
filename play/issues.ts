import type {Incident,Monitor} from './checks';
import type {Example} from './progress';

const jointNames:Record<string,string>={Chest:'chest',Hip:'hips',Spine:'spine',RFoot:'right foot',LFoot:'left foot',
  RFore:'right elbow',LFore:'left elbow',RShin:'right knee',LShin:'left knee',RArm:'right arm',LArm:'left arm'};
const label=(finding:Incident)=>finding.rule.replaceAll('-',' ');
const detail=(f:Incident)=>{
  if(!f.unit)return '';
  const value=(amount:number)=>f.unit==='m'?Math.round(amount*100)+' cm':f.unit==='mm'?
    +(amount/10).toFixed(1)+' cm':+amount.toFixed(1)+' '+f.unit;
  return value(f.value)+' · threshold '+value(f.limit)+'  ·  ';
};
export function motionReport(checks:Monitor,jump:(to:Example)=>void){
  const dialog=document.querySelector<HTMLDialogElement>('#issues')!;
  const list=dialog.querySelector<HTMLElement>('ul')!;
  const summary=dialog.querySelector<HTMLElement>('#issue-summary')!;
  const button=document.querySelector<HTMLButtonElement>('#flags')!;
  const search=dialog.querySelector<HTMLInputElement>('input')!;
  const filter=dialog.querySelector<HTMLSelectElement>('select')!;
  let revision=-1;
  const cell=(tag:string,txt:string,style='')=>{
    const node=document.createElement(tag);node.textContent=txt;node.className=style;return node;
  };
  function title(){
    if(revision===checks.revision)return;
    revision=checks.revision;
    const n=checks.records.reduce((total,r)=>total+Number(r.severity==='error'),0);
    button.querySelector('span')!.textContent=String(n);
    button.title=n+' priority motion flags · Open review (F)';
    button.classList.toggle('found',n>0);
  }
  function refresh(){
    title();
    const count=checks.records.length;
    const urgent=checks.records.filter(x=>x.severity==='error').length;
    summary.textContent=urgent+' priority  ·  '+(count-urgent)+' for review  ·  '+count+' saved';
    const needle=search.value.trim().toLowerCase();
    const view=document.createDocumentFragment();
    for(const f of [...checks.records].sort((a,b)=>b.seed-a.seed||b.last-a.last)){
      const name=label(f);
      const joint=f.joint.split('/').map(a=>jointNames[a]??a).join(' / ');
      if(filter.value==='error'&&f.severity!=='error'||filter.value==='review'&&f.severity!=='review')continue;
      if(needle&&![f.player,f.action,joint,name,f.rule,f.summary,String(f.tick)].join(' ').toLowerCase().includes(needle))continue;
      const li=document.createElement('li'),body=cell('div','');
      const time=f.first===f.last?'Frame '+f.first:'Frames '+f.first+'–'+f.last;
      body.append(cell('small',f.player+'  /  '+f.action+'  /  '+joint,'caption'),cell('strong',name),
        cell('span',f.summary),cell('small',detail(f)+'Seed '+f.seed+'  ·  '+time,'sample'));
      const tag=cell('b',f.severity==='error'?'Priority':'Review',f.severity==='error'?'active':'open');
      const action=document.createElement('button');
      action.type='button';action.textContent='Watch  ▶';action.title=f.player+' at frame '+f.tick;
      action.onclick=()=>{dialog.close();jump(f);};
      li.append(body,tag,action);view.append(li);
    }
    if(!view.childNodes.length)view.append(cell('p',count?'No matching flags in this filter.':'Watching all six players. Flags from this session will appear here.'));
    list.replaceChildren(view);
  }
  function open(){
    if(dialog.open)return;
    document.querySelector('#live-menu')?.setAttribute('aria-expanded','false');
    dialog.showModal();refresh();
  }
  dialog.querySelector('button')!.onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
  filter.onchange=search.oninput=()=>{refresh();list.scrollTop=0;};
  button.onclick=open;
  title();
  return {title,open};
}
