// The stripes show active work. Only matching review decisions earn solid green.
export function updateMeter(button:HTMLButtonElement,label:string,done:number,active:number,total:number,filmed:number){
  const queued=total-done-active;
  const pct=(n:number)=>100*n/Math.max(1,total)+'%';
  button.style.setProperty('--done',pct(done));
  button.style.setProperty('--filmed',pct(filmed));
  button.style.setProperty('--started',pct(done+active));
  button.querySelector('small')!.textContent=done+' done';
  button.querySelector('output')!.textContent=filmed+' / '+total+' filmed';
  const phrase=label+' · '+filmed+' of '+total+' filmed · '+done+' finished · '+active+' in progress · '+queued+' queued';
  button.title=phrase;
  button.setAttribute('aria-label',phrase);
}
