import { look } from '../cast';
import type { MatchState } from '../../../sim/types';
import { activate, selection, styleAt } from './play';
import { names } from './styles';

// A local art comparison only. Switch live without restarting a possession
// or replacing the player's roster, controls, camera or uniform preferences.
export function showStyles(state: () => MatchState, redraw: () => void, initial: string | null) {
  activate(initial === '2' ? 1 : 0);
  const pane=document.createElement('aside');
  pane.id='court-looks';
  pane.setAttribute('aria-label','On-court art');
  pane.innerHTML=`
    <style>
      #court-looks {position:absolute;z-index:11;bottom:max(9px,env(safe-area-inset-bottom));left:12px;
        font:700 12px Tomorrow,sans-serif;background:#090D16EE;color:white;padding:4px;border-radius:8px;
        box-shadow:0 1px 6px #090D1630;line-height:1.25}
      #court-looks nav {display:flex;align-items:center;gap:2px}
      #court-looks button {background:transparent;border:0;color:#e9f0fa;padding:8px 10px;font:inherit;
        cursor:pointer;border-radius:5px;white-space:nowrap;letter-spacing:.02em;}
      #court-looks button:hover {background:#242D43}
      #court-looks button[aria-pressed=true] {background:var(--rim-yellow);color:#090D16}
      #court-looks .key:not([hidden]) {text-align:left;display:grid;grid-template-columns:auto 1fr auto;gap:9px 12px;padding:11px 9px 14px}
      #court-looks .key b {font-variant-numeric:tabular-nums;color:var(--rim-yellow)}
      #court-looks .key em {font-weight:500;color:#c4d3eb;font-style:normal}
      @media(max-width:600px){#court-looks {left:6px;bottom:26px;font-size:11px}#court-looks button{padding:8px}}
    </style>
    <div class="key" hidden></div>
    <nav aria-label="Art options">
      <button data-do="key" aria-expanded="false">Styles ▴</button>
      <button data-do="a" title="First six styles">A</button>
      <button data-do="b" title="Second six styles">B</button>
      <button data-do="rotate" title="Move each style to the next player">Rotate</button>
      <button data-do="old">Original</button>
    </nav>`;
  const key=pane.querySelector<HTMLElement>('.key')!;
  function update() {
    const active=selection.original?'old':selection.set?'b':'a';
    for(const btn of pane.querySelectorAll<HTMLButtonElement>('button[data-do]')){
      if(btn.dataset.do==='key'){
        btn.setAttribute('aria-expanded',String(!key.hidden));
        btn.textContent=key.hidden?'Styles ▴':'Styles ▾';
      } else if(btn.dataset.do!=='rotate')btn.setAttribute('aria-pressed',String(btn.dataset.do===active));
    }
    if(!key.hidden) {
      key.replaceChildren();
      for(const player of state()?.players??[]) {
        const n=document.createElement('b'),p=document.createElement('span'),style=document.createElement('em');
        n.textContent='#'+look(player.id,player.team).number;
        p.textContent=player.name || player.id.split('_')[0];
        style.textContent=selection.original?'Original':names[styleAt(player.index)];
        key.append(n,p,style);
      }
    }
  }
  pane.addEventListener('click',event=>{
    const button=(event.target as HTMLElement).closest('button');
    if(!button)return;
    switch(button.dataset.do){
      case 'key': key.hidden=!key.hidden; break;
      case 'old': selection.original=true;break;
      case 'rotate': selection.shift=(selection.shift+5)%6;selection.original=false;break;
      default: selection.set=button.dataset.do==='b'?1:0;selection.original=false;
    }
    update();redraw();
    if(event.detail)button.blur();
  });
  document.getElementById('app')!.appendChild(pane);
  update();
  return update;
}
