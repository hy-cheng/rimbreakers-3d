// Pair a compressed dark seam with the catching edge of its folded
// allowance. Distances are measured in the garment's rest-space atlas.
type Ctx=CanvasRenderingContext2D;
export function lockstitch(c:Ctx,d:string,dx:number,dy:number){
  const path=new Path2D(d);
  c.save();
  c.strokeStyle='#100B233D';c.lineWidth=.18;c.stroke(path);
  c.translate(dx,dy);
  c.strokeStyle='#FFF4D848';c.lineWidth=.079;c.stroke(path);
  c.translate(dx,dy);
  c.setLineDash([.135,.145]);
  c.strokeStyle='#160F294F';c.lineWidth=.092;c.stroke(path);
  c.restore();
}

// Cut on the bias inside each inset. Keep gaps broad enough to leave a
// directional pattern under the atlas mip filter.
export function weave(c:Ctx,panel:string,kind:'mesh'|'shell'|'twill'|'knit'){
  c.save();
  c.clip(new Path2D(panel));
  const mesh=kind==='mesh',knit=kind==='knit';
  const pitch=mesh ? .49 : knit ? .37 : .56;
  const dx=mesh?0:knit?2:kind==='shell'?-12:17;
  c.beginPath();
  for(let i=-58;i<=58;i++){
    const x=i*pitch;
    c.moveTo(x-dx*.5,8+(mesh&&i%2 ? .32 : 0));c.lineTo(x+dx*.5,84);
  }
  c.setLineDash(mesh?[.095,.545]:knit?[.21,.16]:kind==='shell'?[]:[.53,.19]);
  c.lineWidth=mesh ? .148 : .084;c.strokeStyle=mesh?'#140A273A':'#130B232C';c.stroke();
  c.translate(.082,.067);
  c.lineWidth=.065;c.strokeStyle='#FFF3D929';c.stroke();
  c.restore();
}
