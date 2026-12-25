export interface Uniform {
  primary: string;
  secondary: string;
}

const key = 'rimbreakers.uniforms.v1';
const valid = /^#[\da-f]{6}$/i;
export function rgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, n >> 8 & 255, n & 255];
}

export function makeUniform(primary: string, secondary: string): Uniform {
  if (!valid.test(primary) || !valid.test(secondary)) throw Error('Invalid uniform color');
  return { primary, secondary };
}

export function contrastInk(primary: string) {
  const [r,g,b] = rgb(primary).map(n => n <= 10 ? n / 3294.6 : ((n / 255 + .055) / 1.055) ** 2.4);
  return .2126*r + .7152*g + .0722*b > .19 ? '#000000' : '#ffffff';
}

let uniforms: (Uniform | undefined)[] = [];
try {
  const saved = JSON.parse(localStorage.getItem(key) ?? '[]');
  uniforms = [0,1].map(i => saved[i] ? makeUniform(saved[i].primary, saved[i].secondary) : undefined);
} catch { /* Storage may be disabled or contain a previous schema. */ }

const leagueNavy = '#12213C';
let clubColors: [string,string] | undefined;
export function broadcastUniforms(home:string, away:string) {
  clubColors = [home,away];
  uniforms = [
    {primary:home, secondary:leagueNavy},
    {primary:leagueNavy, secondary:away},
  ];
}
export function broadcastColor(team: number) { return clubColors?.[team]; }
export function teamUniform(team: number) { return uniforms[team]; }
export function saveUniforms(next: (Uniform | undefined)[]) {
  uniforms = next.slice();
  try { localStorage.setItem(key, JSON.stringify(uniforms)); }
  catch { /* Keep session colors when the browser disallows persistence. */ }
}
