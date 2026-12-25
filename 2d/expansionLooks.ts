import type { Look } from './cast';

// The court projection and ball contact solver both use these height scales,
// even before the illustrated layers finish decoding.
const guard = .94, tall = 1.03;
export const expansionLooks = {
  kai: {
    style: 'bolt', number: '20', height: .94, build: .96,
    skin: '#ffbe94', shade: '#b96046', hair: '#191626', low: '#100f19', shine: '#584859', trim: '#25488e',
  },
  malik: {
    style: 'crown', number: '50', height: 1.03, build: 1.16,
    skin: '#ae5937', shade: '#673224', hair: '#302225', low: '#17141f', shine: '#6b4a40', trim: '#b82630',
  },
  dante: {
    style: 'comet', number: '27', height: 1.03, build: 1,
    skin: '#ffc399', shade: '#b96a4a', hair: '#563a32', low: '#261b23', shine: '#946956', trim: '#82cbbb',
  },
  rio: {
    style: 'bolt', number: '4', height: .94, build: 1,
    skin: '#d98a5c', shade: '#89442e', hair: '#d2955d', low: '#412736', shine: '#ffe4a2', trim: '#f77721',
  },
  bo: {
    style: 'crown', number: '40', height: 1.03, build: 1.16,
    skin: '#f3b58b', shade: '#a55b43', hair: '#282532', low: '#15121d', shine: '#5c5163', trim: '#986298',
  },
  kenzo: {
    style: 'dj', number: '6', height: 1, build: .92,
    skin: '#aa573a', shade: '#632e28', hair: '#24212c', low: '#10101a', shine: '#655248', trim: '#9bc2af',
  },
  ari: {
    style: 'torch', number: '31', height: 1, build: 1.06,
    skin: '#d27b4c', shade: '#773b2a', hair: '#2c2228', low: '#11121d', shine: '#664a41', trim: '#a67dc9',
  },
  teo: {
    style: 'crown', number: '41', height: 1.03, build: 1.16,
    skin: '#c26b3d', shade: '#793621', hair: '#2a242a', low: '#12121c', shine: '#805348', trim: '#32775a',
  },
  zane: {
    style: 'sunburst', number: '26', height: 1, build: 1.04,
    skin: '#ffc49e', shade: '#c77755', hair: '#c84e25', low: '#5c2320', shine: '#ff9146', trim: '#ff820d',
  },
  ji_yeon_park: {
    style: 'torch', number: '1', height: 1, build: .92,
    skin: '#FFD2BF', shade: '#C6796C', hair: '#352941', low: '#18162D', shine: '#CF3562', trim: '#EE254F',
  },
  freya_lindqvist: {
    style: 'comet', number: '33', height: tall, build: 1.12,
    skin: '#FFD8C6', shade: '#C57A69', hair: '#FFE6BD', low: '#9F6349', shine: '#FFF8E7', trim: '#77B6DD',
  },
  sina_taufa: {
    style: 'crown', number: '44', height: tall, build: 1.16,
    skin: '#FFCBB1', shade: '#BB6658', hair: '#54343B', low: '#221823', shine: '#B86D65', trim: '#D62D39',
  },
  ishani_menon: {
    style: 'dj', number: '5', height: 1, build: .91,
    skin: '#FDC3A5', shade: '#AD5F4D', hair: '#552757', low: '#21182F', shine: '#C579BC', trim: '#B66EE8',
  },
  luana_ferraz: {
    style: 'bolt', number: '2', height: guard, build: .98,
    skin: '#EE9668', shade: '#984132', hair: '#542F3B', low: '#231D30', shine: '#C37776', trim: '#95D7A5',
  },
  tala_dizon: {
    style: 'dj', number: '12', height: guard, build: .89,
    skin: '#FFDBC6', shade: '#C78176', hair: '#3B2E68', low: '#151431', shine: '#B389DE', trim: '#FFCF62',
  },
  defne_aksoy: {
    style: 'comet', number: '3', height: tall, build: 1.02,
    skin: '#FFDACC', shade: '#BE746D', hair: '#532457', low: '#231630', shine: '#C951C7', trim: '#9357CB',
  },
  nadege_pierre_louis: {
    style: 'torch', number: '32', height: tall, build: 1.1,
    skin: '#DB8967', shade: '#853C32', hair: '#432935', low: '#1F1724', shine: '#EFAF54', trim: '#FFAA32',
  },
  saran_batbayar: {
    style: 'torch', number: '55', height: tall, build: 1.14,
    skin: '#FFC8B0', shade: '#BD7366', hair: '#70373D', low: '#311D2B', shine: '#DF8476', trim: '#E9B635',
  },
  nour_el_sayed: {
    style: 'dj', number: '13', height: guard, build: .91,
    skin: '#FFD4BC', shade: '#BD7465', hair: '#165041', low: '#0D262B', shine: '#80CD98', trim: '#EFF6FF',
  },
  kira: {
    style: 'sunburst', number: '30', height: tall, build: .96,
    skin: '#C57755', shade: '#813F33', hair: '#F5E8DF', low: '#876D6D', shine: '#FFFDF4', trim: '#305CDA',
  },
  roxy: {
    style: 'bolt', number: '9', height: guard, build: 1,
    skin: '#FFCAAD', shade: '#B76852', hair: '#E56829', low: '#672D26', shine: '#FFB66D', trim: '#FFC52D',
  },
} satisfies Record<string, Look>;
