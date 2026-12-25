/** Additional jersey drawings indexed by the dyed kit. These stay in local
 * facing space, so the near side seam turns with the player, not the camera. */
type TurnPose = { view: string; twist: number; dir: number; lean: number };

const turns = new WeakMap<CanvasImageSource, Map<number, HTMLCanvasElement>>();

function jersey(id:string, img: CanvasImageSource, turn:number, mirror:boolean) {
  let cache = turns.get(img);
  if (!cache) turns.set(img,cache=new Map());
  const key = turn * 2 + Number(mirror);
  const hit = cache.get(key);
  if (hit) return hit;
  const val = id === 'val_kovacs', freya = id === 'freya_lindqvist';
  const tile = document.createElement('canvas');
  tile.width = 150; tile.height = 244;
  const g = tile.getContext('2d')!;
  const iw = 'width' in img ? Number(img.width) : img.displayWidth;
  const ih = 'height' in img ? Number(img.height) : img.displayHeight;
  // The near panel broadens while the chest rolls away on the far side.
  // Invert the texture only, leaving the folds and seam on the near flank.
  const profile = turn === 2;
  // Anchor neck and waist at the rig's original centre. Between them
  // foreshorten the chest while widening the nearer side of the garment.
  if (mirror) {g.translate(150,0); g.scale(-1,1);}
  g.drawImage(img,0,0,iw,ih*.76,0,0,150,244);
  g.resetTransform();
  if (turn) {
    const pixels = g.getImageData(0,0,150,244);
    const source = new Uint32Array(pixels.data.buffer);
    const bent = g.createImageData(150,244);
    const target = new Uint32Array(bent.data.buffer);
    const end = val ? 180 : 224;
    const smooth = (n:number) => {
      n = Math.max(0,Math.min(1,n));
      return n*n*(3-2*n);
    };
    for(let y=0;y<244;y++){
      const bend = (profile ? .33 : .13) * smooth((y-38)/54) * smooth((end-y)/49);
      for(let x=0;x<150;x++){
        const u = x/149;
        const v = u-bend*Math.max(0,Math.min((u-.08)*1.54, (1-u)*2.9));
        const sy = y+Math.round(bend*(u-.5)*35);
        target[y*150+x]=source[sy*150+Math.round(149*v)];
      }
    }
    g.putImageData(bent,0,0);
  }
  g.globalCompositeOperation='source-atop';
  const paint=(path:string,color:string)=>{
    g.fillStyle=color; g.fill(new Path2D(path));
  };
  paint('M49 38 L71 62 105 47 98 37 86 32Z','#37152c52');
  paint('M9 54 L28 53 14 83 19 77 16 103 33 125 21 120 51 164 15 143Z','#10152e40');
  paint('M104 55 L148 54 148 93 137 71 131 76 128 63Z','#fff5d25c');
  paint('M135 74 L145 65 146 116 136 130 141 98 134 113Z','#fff2cf99');
  if (profile) {
    // A wide, cut-in side panel, with its own piping and underarm shadow.
    paint('M0 52 L46 50 Q43 83 57 103 L77 120 67 147 81 142 62 161 55 181 73 198 26 204 0 126Z','#090d234a');
    paint('M24 56 Q60 60 58 101 L75 122 49 105 37 90Z','#0a102d6e');
    paint('M43 62 Q38 96 70 117 L59 124 Q29 102 43 62Z','#0b0e1cc9');
    paint('M43 68 Q39 99 69 118 L63 120 Q35 103 43 68Z','#e1f6ffad');
    paint(val ? 'M55 126 L70 125 55 146 67 144 42 168 51 147 45 148Z'
      : freya ? 'M46 125 L65 137 61 144 44 132Z M45 138 L60 150 57 156 45 149Z'
      : 'M40 125 Q74 135 47 169 L51 146Z','#e6f9ffb5');
    paint('M22 129 L54 154 39 151 66 167 36 163 22 181Z','#10193165');
    if (!val) paint('M27 167 L68 176 57 180 75 201 31 203Z','#10193140');
  }
  if (val) {
    paint('M18 135 L72 159 53 156 86 176 38 166Z','#220d2d6b');
    paint('M31 178 L116 178 89 182 71 180 43 186Z','#3e0b3536');
    paint('M90 179 L110 181 122 206 106 196Z','#fff5d739');
  } else {
    paint('M20 165 L62 191 49 180 96 202 44 193 70 208 23 203Z','#0d153642');
    paint('M84 204 L118 176 106 194 126 189Z','#fff6d659');
    paint('M61 210 L123 204 115 218 89 215Z','#0b122633');
  }
  cache.set(key,tile);
  return tile;
}

export function drawTrioBody(c: CanvasRenderingContext2D, id: string, a: TurnPose,
  img: CanvasImageSource, w: number, h: number): boolean {
  if (id !== 'val_kovacs' && id !== 'freya_lindqvist' && id !== 'luana_ferraz') return false;
  const turn = a.view==='side' ? 2 : a.twist < .93 ? 1 : 0;
  const tile = jersey(id,img,turn,a.dir<0);
  c.drawImage(tile,-w/2,-h*.75,w,h*.76);
  return true;
}

