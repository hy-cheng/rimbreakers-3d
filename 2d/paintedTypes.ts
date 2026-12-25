import type { Pose } from '../cartoonRig';

export interface PaintTile {
  image: HTMLImageElement;
  file: string;
  smallFile: string;
  width: number;
  height: number;
  smallWidth: number;
  smallHeight: number;
  pivotX: number;
  pivotY: number;
  rigWidth: number;
  rigHeight: number;
  socket?: [number, number];
  sockets?: [[number, number], [number, number]];
}

export type PaintLayer = (c: CanvasRenderingContext2D) => void;
export interface Painting {
  state: unknown;
  head?: PaintLayer;
  hair?: PaintLayer;
  frontHair?: PaintLayer;
  splitLocks?: boolean;
}
export type Painter = (a: Pose, prev: any, kit: Record<string, PaintTile>, ready: boolean) => Painting | undefined;
