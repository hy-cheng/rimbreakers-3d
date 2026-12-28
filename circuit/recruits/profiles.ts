import { bodySize } from '../../play/height';
import type { Body } from '../../toon/roster';

// Width moves the shoulder sockets. Arm girth sets the sleeve and muscle
// around them. The remaining measurements model the dressed surface
// without stretching limbs. Numbers belong to the art, not the lineup key.
type Dimensions = [skin:string, number:string, width:number, arm:number,
  ribs:number, waist:number, abdomen:number, thigh:number];
function fit(mens:boolean, [skin,number,width,arm,ribs,waist,abdomen,thigh]:Dimensions) {
  return {skin,number,width,arm,ribs,waist,abdomen,thigh,mens};
}
const men=(...p:Dimensions)=>fit(true,p);
const women=(...p:Dimensions)=>fit(false,p);

export const profiles = {
  kitt: women('#DE8646','',.944,.929,.967,.86,-.12,.992),
  imani: women('#8A492F','',.941,1.092,.924,.879,-.096,1.037),
  ro: women('#FAAD76','',.989,1.02,1.016,.974,-.04,1.048),
  nae: women('#EDA16E','',.932,.986,.916,.854,-.11,.985),
  zia: women('#C97748','',1.002,1.045,1.05,.966,-.02,1.118),
  indy: women('#B76639','',1.041,1.153,1.065,.941,.024,1.079),
  leni: women('#EC9D65','',.915,.912,.943,.875,-.13,.952),
  mako: women('#F3A46E','',.986,1.055,.982,.917,-.06,1.009),
  bly: women('#995032','',.955,.982,.989,.877,-.08,1.022),
  jace: men('#B96136','',.949,1.288,1.044,.82,-.101,1.057),
  andre: men('#814125','',1.23,1.858,1.215,1.108,.26,1.182),
  rui: men('#F7B480','',.869,1.052,.945,.89,-.095,.928),
  drew: men('#F1A97B','',1.092,1.395,1.083,.978,.036,1.096),
  taz: men('#C16A3A','',1.033,1.41,1.058,.914,-.074,1.045),
  buzzer: men('#A95931','',.89,1.018,.928,.88,-.07,.959),
  super: men('#E7A573','',1.166,1.54,1.126,1.247,2.78,1.143),
  skip: men('#D4844C','',.85,1.039,.907,.839,-.09,.916),
  reef: men('#97502E','',1.073,1.484,1.137,.951,.03,1.119),
  flip: women('#C47F56','',.921,.928,.871,.815,-.11,.895),
  facet: men('#BC7B54','',1.119,1.548,1.15,.969,.061,1.083),
  cue: women('#FFCEAE','',.89,.895,.922,.852,-.107,.936),
  fader: men('#88442A','',1.101,1.534,1.128,1.025,.095,1.106),
  trip: men('#9F5233','',.91,1.095,.946,.857,-.08,.971),
  relay: women('#81422D','',1.114,1.284,1.093,.993,.046,1.134),
  //                              width     arm    ribs   waist   front     leg
  koa:       men('#CE7844', '77',  1.119,  1.495,  1.087,  0.996,  0.130,  1.044),
  bram:      men('#FFB389', '88',  1.257,  1.992,  1.253,  1.092,  0.460,  1.338),
  mack:      men('#C46A39', '45',  1.191,  1.602,  1.160,  1.564,  5.264,  1.045),
  lani:    women('#E6976A', '23',  0.993,  1.002,  1.020,  0.972,  0.010,  1.055),
  maris:   women('#D98754', '35',  0.949,  0.961,  0.990,  0.958, -0.040,  1.028),
  remy:      men('#D07A40',  '0',  0.858,  0.967,  0.910,  0.921, -0.130,  0.911),
  nico:      men('#F2AE7B', '14',  0.907,  1.071,  0.950,  0.946, -0.140,  0.955),
  yori:    women('#FFD6AE', '22',  0.952,  0.984,  0.990,  0.941, -0.080,  1.011),
  sami:    women('#DD8C5F', '15',  0.917,  0.927,  0.950,  0.946, -0.060,  0.967),
  brick:     men('#FFC59F',   '',  1.269,  1.535,  1.240,  1.132,  0.590,  1.037),
  kat:     women('#F39B68', '25',  0.971,  0.966,  1.040,  0.923, -0.100,  1.117),
  slim:      men('#FFD4B8',   '',  0.832,  0.904,  0.860,  0.859, -0.230,  0.864),
  sol:     women('#F49D6C', '23',  0.967,  0.988,  0.980,  0.966, -0.110,  1.016),
  lark:    women('#FFDAC8',  '2',  0.946,  0.952,  1.010,  0.963, -0.060,  1.052),
  len:       men('#F1B586',   '',  0.838,  0.931,  0.900,  0.904,  0.030,  0.895),
  chuck:     men('#EFA76E',   '',  1.178,  1.431,  1.180,  1.197,  1.210,  1.081),
  vera:    women('#A55837',   '',  1.063,  1.143,  1.020,  1.023,  0.020,  1.094),
  lux:     women('#BE683F',  '3',  0.912,  0.924,  0.950,  0.930, -0.050,  1.017),
  paz:     women('#FFA978', '19',  0.942,  0.953,  1.010,  0.953, -0.070,  0.978),
  della:   women('#C77546', '52',  1.218,  1.815,  1.187,  1.124,  0.360,  1.149),
  tank:      men('#FFB383', '55',  1.294,  2.106,  1.333,  0.965, -0.040,  1.274),
  pip:       men('#F7B986',   '',  0.805,  0.884,  0.870,  0.841, -0.170,  0.834),
  odette:  women('#FFC2A1', '60',  0.988,  1.021,  1.060,  0.978,  0.010,  0.992),
  jun:       men('#F4AC79',  '6',  0.929,  1.112,  0.980,  0.964,  0.020,  0.977),
  mei:     women('#FFD0A9', '28',  0.941,  0.963,  0.970,  0.952, -0.030,  0.991),
  hana:    women('#FFD0C1',  '8',  0.927,  0.923,  0.980,  0.942, -0.080,  0.974),
  seoyun:  women('#FFDAC9', '17',  0.917,  0.907,  0.990,  0.961, -0.050,  0.948),
  liv:     women('#FFD3B6', '14',  0.961,  1.037,  1.010,  1.004,  0.040,  1.038),
  caspian:   men('#E79661', '33',  0.916,  1.087,  0.972,  0.905, -0.130,  0.934),
  shin:      men('#FFD4B7', '23',  0.892,  1.045,  0.948,  0.896, -0.140,  0.918),
  luz:     women('#EF9154', '28',  0.948,  0.971,  0.970,  0.913, -0.120,  1.095),
  vivi:    women('#BC6840', '36',  0.989,  1.008,  1.020,  0.978, -0.010,  1.067),
  bree:    women('#BF6739', '16',  0.959,  1.003,  0.990,  0.924, -0.110,  1.055),
  tess:    women('#FFCEAC', '42',  0.927,  0.946,  0.970,  0.946, -0.070,  0.984),
  chief:     men('#E8A775',   '',  1.235,  1.512,  1.385,  1.310,  2.890,  1.091),
  cruz:      men('#F4A46B', '34',  0.903,  1.097,  0.990,  0.943, -0.030,  0.947),
  ember:   women('#CC774B',   '',  1.034,  1.102,  1.040,  0.985,  0.020,  1.044),
  goro:      men('#F7B07C',   '',  1.227,  1.495,  1.161,  1.499,  5.593,  1.135),
  kenji:     men('#F6BA8F',   '',  0.905,  1.032,  0.950,  0.913, -0.050,  0.935),
  toshi:     men('#F0AA70',   '',  0.887,  0.996,  0.960,  0.933,  0.160,  0.914),
  riggs:     men('#E69A70',   '',  1.168,  1.423,  1.170,  1.022,  0.190,  1.067),
  zola:    women('#B96034',   '',  1.045,  1.094,  1.040,  0.970,  0.080,  1.056),
  dash:      men('#FAB47C',   '',  0.891,  1.036,  0.950,  0.924, -0.080,  0.916),
  atlas:     men('#D08650', '48',  1.222,  1.797,  1.237,  1.072,  0.350,  1.149),
  zuri:    women('#BB6033',  '4',  0.924,  0.939,  0.960,  0.958, -0.040,  0.959),
  paloma:  women('#E89964', '22',  0.958,  0.983,  1.020,  0.946, -0.090,  1.027),
  reina:   women('#FFDDCB',  '6',  0.918,  0.922,  0.970,  0.930, -0.120,  0.982),
  idris:     men('#874633', '17',  0.902,  1.048,  0.960,  0.888, -0.160,  0.919),
  rhea:    women('#C97849', '91',  1.087,  1.130,  1.078,  0.991,  0.070,  1.072),
  ren:     women('#FFD0AD', '18',  0.961,  0.975,  1.000,  1.000,  0.000,  1.000),
};

export type Recruit = keyof typeof profiles;
// Art-only dimensions for preview and substitutions until a roster height exists.
export const visualInches = {
  kitt:69,
  imani:75,
  ro:72,
  nae:71,
  zia:74,
  indy:73,
  leni:68,
  mako:70,
  bly:76,
  jace:74,
  andre:82,
  rui:73,
  drew:79,
  taz:77,
  buzzer:71,
  super:76,
  skip:71,
  reef:76,
  flip:70,
  facet:78,
  cue:66,
  fader:76,
  trip:71,
  relay:77,
} as const;
export type AdditionalLook = keyof typeof visualInches;
export function additionalLook(id:string):id is AdditionalLook {
  return Object.hasOwn(visualInches,id);
}
export const recruitIds = Object.keys(profiles) as Recruit[];
export function isRecruit(id:string):id is Recruit {
  return Object.hasOwn(profiles,id);
}

// Circuit registers its own IDs on the shared rig at bundle time. Return
// metres here so the game and contacts apply the size scale exactly once.
export function recruitBody(id:Recruit, inches:number):Body {
  const {width,mens,skin,number,arm}=profiles[id];
  const size=bodySize(inches);
  const height=inches*.0254;
  const build=width*(size==='small'?.965:size==='large'?1.04:1);
  const shoulder=(mens?10.45:8.25)*build;
  const hip=(mens?5:4.84)*(1+(build-1)*.53);
  const muscle=arm*(size==='small'?.982:size==='large'?1.022:1);
  return {id:id as Body['id'],height,unit:height/100,width,build,number,skin,
    shoulder,hip,muscle,size,mens,power:arm>(mens?1.32:1.12),accent:'#FDD102'};
}
