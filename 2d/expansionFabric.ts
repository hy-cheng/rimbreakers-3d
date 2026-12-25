// Uniform scale around the neck socket for both painted angles and fallback art.
export const headFit: Record<string, number> = {
  teo: .85, dante: .92, rio: .92, malik: .94, ari: .95,
};
type RigSpec = {folder:string; head:[number,number]; width:number; seat:string};
export const expansionVariants: Record<string,RigSpec> = {
  kai: {folder:'kai',head:[20.2, 18.517],width:22.5,seat:'#25488e'},
  malik: {folder:'malik',head:[26, 20.768],width:26.5,seat:'#b82630'},
  dante: {folder:'dante',head:[22, 19.538],width:23.5,seat:'#15524d'},
  rio: {folder:'rio',head:[21.9, 20.43],width:23,seat:'#222540'},
  bo: {folder:'bo',head:[16.8, 17.493],width:26.5,seat:'#29262e'},
  kenzo: {folder:'kenzo',head:[22.3, 18.756],width:22.5,seat:'#28262c'},
  ari: {folder:'ari',head:[21.8, 20.317],width:24,seat:'#452965'},
  teo: {folder:'teo',head:[23.6, 18.787],width:25.5,seat:'#193e34'},
  zane: {folder:'zane',head:[19.3, 19.146],width:23.5,seat:'#252328'},
  ji_yeon_park: {folder:'jiyeon',head:[19,18],width:22.5,seat:'#d72b4b'},
  freya_lindqvist: {folder:'freya',head:[19,18],width:24.5,seat:'#e6edff'},
  sina_taufa: {folder:'ruby',head:[26,20],width:25,seat:'#9b1e30'},
  ishani_menon: {folder:'ish',head:[18,18],width:22,seat:'#8751c1'},
  luana_ferraz: {folder:'luana',head:[19,18],width:23,seat:'#087869'},
  tala_dizon: {folder:'tala',head:[19,19],width:22,seat:'#1b2448'},
  defne_aksoy: {folder:'defne',head:[19,19],width:24,seat:'#6930a2'},
  nadege_pierre_louis: {folder:'nadege',head:[17,18],width:25,seat:'#22212e'},
  saran_batbayar: {folder:'saran',head:[18,18],width:25,seat:'#126141'},
  nour_el_sayed: {folder:'jade',head:[21,21],width:22,seat:'#191f30'},
  kira: {folder:'kira',head:[24,22],width:23.5,seat:'#2258c7'},
  roxy: {folder:'roxy',head:[22,20],width:23,seat:'#f2b52e'},
};

// Generated swatches from Art/ExpansionRig/dyes.cjs.
const swatches: Record<string,number[]> = {
  kai: [0x0e0e19,0x65646f,0xaeacb7,0xf3f0fa,0xf5f2fa,0x25488e,0x1e3569,0xe74437,0x172445,0x1e376b,0x25488e,0x4865a0],
  malik: [0x0e0e19,0x4f1722,0x851f29,0xb82630,0xc34951,0x24212a,0x1d1b25,0xffe5c2,0x4f1722,0x851f29,0xb82630,0xc34951],
  dante: [0x0e0e19,0x11282d,0x133e3d,0x15524d,0x3a6e69,0x82cbbb,0x5d8f87,0xfff3db,0x11282d,0x133e3d,0x15524d,0x3a6e69],
  rio: [0x0e0e19,0x162047,0x1d2f6e,0x243d93,0x475ca4,0xf77721,0xac551e,0xf5f1fa,0x131528,0x181b34,0x1c2140,0x40445e],
  bo: [0x0e0e19,0x2d1c2e,0x472940,0x603451,0x79546d,0x29262e,0x201e27,0xcb9cca,0x1d1b26,0x292531,0x352f3b,0x55505a],
  kenzo: [0x0e0e19,0x181720,0x201f26,0x28262c,0x4a494d,0x9bc2af,0x6e887f,0xb9de46,0x181720,0x201f26,0x28262c,0x4a494d],
  ari: [0x0e0e19,0x48385c,0x785c94,0xa67dc9,0xb492d1,0x452965,0x33204d,0xfff6fb,0x2e2142,0x493265,0x624186,0x7b5f99],
  teo: [0x0e0e19,0x122023,0x16302c,0x193e34,0x3e5d54,0xf8e5cc,0xada093,0xf6e3ca,0x122023,0x16302c,0x193e34,0x3e5d54],
  zane: [0x0e0e19,0x17161f,0x1e1d24,0x252328,0x48464a,0xff820d,0xb25d11,0xcb2526,0x17161f,0x1e1d24,0x252328,0x48464a],
  jiyeon: [0x101328,0x5a1c35,0x972340,0xd72b4b,0xdd4b66,0x17274e,0x152142,0xf4f7ff,0x5a1c35,0x972340,0xd72b4b,0xdd4b66],
  freya: [0x101328,0x626475,0xa7a8b5,0xeeeef7,0xf1f0f8,0x5ccafd,0x448fb9,0xf4f7ff,0x626475,0xa7a8b5,0xeeeef7,0xf1f0f8],
  ruby: [0x101328,0x19192e,0x211e33,0x292338,0x494456,0xbf2839,0x872134,0xf4f7ff,0x4d1a2e,0x802134,0xb52739,0xc04756],
  ish: [0x101328,0x412a61,0x6a3c91,0x9550c2,0xa56acb,0x252136,0x1e1d32,0xf4f7ff,0x412a61,0x6a3c91,0x9550c2,0xa56acb],
  luana: [0x101328,0x0d3f47,0x0a6560,0x078b7b,0x2c9c8f,0xffd13e,0xb39437,0xf4f7ff,0x0d3f47,0x0a6560,0x078b7b,0x2c9c8f],
  tala: [0x101328,0x171d38,0x1c2545,0x222e53,0x434d6d,0xd32969,0x952254,0xf4f7ff,0x171d38,0x1c2545,0x222e53,0x434d6d],
  defne: [0x101328,0x35245a,0x553283,0x7540ae,0x8a5dba,0xf7ecff,0xada7ba,0xf4f7ff,0x35245a,0x553283,0x7540ae,0x8a5dba],
  nadege: [0x101328,0x17192b,0x1e1f2e,0x242431,0x454550,0xefa43b,0xa87635,0xf4f7ff,0x17192b,0x1e1f2e,0x242431,0x454550],
  saran: [0x101328,0x113132,0x134a3a,0x146442,0x377b5e,0xffdf54,0xb39e46,0xf4f7ff,0x113132,0x134a3a,0x146442,0x377b5e],
  jade: [0x101328,0x656773,0xacadb2,0xf5f6f3,0xf7f7f4,0x83ce64,0x5e9251,0xf4f7ff,0x131728,0x151a29,0x181e29,0x3b4049],
  kira: [0x101328,0x162d67,0x1b439b,0x2059d1,0x4172d8,0xff863b,0xb36135,0xf4f7ff,0x162d67,0x1b439b,0x2059d1,0x4172d8],
  roxy: [0x101328,0x68522b,0xb2862d,0xfebc30,0xfec64f,0x242433,0x1e1f2f,0xf4f7ff,0x68522b,0xb2862d,0xfebc30,0xfec64f],
};
const tones = [0,1.21,1.36,1.50,1.59,2.50,2.34,2.72,1.21,1.36,1.50,1.59];
export function expansionFabric(folder:string, part:string, x:number,y:number,r:number,g:number,b:number):number {
  // Compression sleeves belong to the gear, including their matching forearms.
  if (part !== 'torso_front' && part !== 'torso_back') return 0;
  const ramp = swatches[folder];
  if (!ramp || y < .145 || (y < .247 && Math.abs(x-.5) < (.25-y)*1.19)) return 0;
  let match = 0, best = 3300;
  for (let i=0; i<ramp.length; i++) {
    const c = ramp[i];
    const dr = r-(c>>16), dg = g-((c>>8)&255), db = b-(c&255);
    const d = dr*dr+dg*dg+db*db;
    if (d<best) {
      best = d;
      match = i;
      if (!d) break;
    }
  }
  return tones[match];
}
