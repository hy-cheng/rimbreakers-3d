import { CanvasTexture, SRGBColorSpace } from 'three';
import type { Paper } from './platformMesh';

export function scenicMap(w:number,h:number,draw:(ctx:Paper)=>void){
  const sheet=document.createElement('canvas');
  sheet.width=w; sheet.height=h;
  draw(sheet.getContext('2d')!);
  const tex=new CanvasTexture(sheet);
  tex.colorSpace=SRGBColorSpace; tex.anisotropy=4;
  return tex;
}
