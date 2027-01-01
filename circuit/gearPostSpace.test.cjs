const {test}=require('node:test');
const assert=require('node:assert/strict');
// Saved 60 Hz games. Each tick holds the closing defender (hip, then both legs)
// and the floor position of a second defender and the High Rise handler, in
// millimetres, as the change from the tick before.
// Shoes were saved without their rotation, so a still shoe with a raised ankle
// is read as rolling over its planted toe.
const through=
  "-8640 860 -893 -8588 860 -810 -8245 548 -807 -7924 97 -715 -8692 860 -976 -8372 687 -1264 -8428 134 -1341 -9101 -1412 -7891 -1305|"+
  "-1 4 -23 -1 4 -23 20 29 -35 0 24 0 -1 4 -23 -31 -13 -44 -160 12 -10 32 -20 -3 2|"+
  "12 4 -17 11 5 -16 25 24 -26 24 28 -12 13 4 -18 -13 -21 -24 -70 2 1 26 -16 -1 1|"+
  "16 5 -19 14 4 -18 33 34 -38 0 27 0 19 4 -20 15 -13 -11 10 -11 -3 22 -16 1 0|"+
  "17 3 -18 15 4 -18 24 22 -28 0 19 0 18 4 -19 16 -14 -6 33 -22 -10 19 -12 0 0|16 3 -18 15 2 -16 18 10 -19 0 10 0 17 2 -18 15 -12 -7 27 -17 -8 16 -9 -1 0|"+
  "16 2 -16 15 3 -16 13 -3 -9 25 2 -13 17 2 -17 9 -14 -9 0 -10 0 13 -6 0 1|15 2 -17 15 2 -17 26 27 -27 52 40 -31 16 2 -18 13 -6 -12 0 0 0 9 -5 0 0|"+
  "16 2 -18 15 2 -18 25 32 -37 -17 28 0 16 2 -18 12 -6 -14 0 0 0 6 -3 0 0|17 1 -20 17 1 -19 19 14 -29 -76 10 23 17 1 -20 11 -7 -15 0 -1 0 2 -1 0 0|"+
  "18 0 -22 17 0 -22 12 -24 -8 -104 -13 31 19 -1 -22 13 -9 -18 0 0 0 1 1 1 1|21 -3 -24 21 -2 -24 -1 -56 10 -108 -33 25 21 -2 -23 14 -11 -20 0 0 0 0 4 3 1|"+
  "24 -5 -24 23 -5 -24 -12 -59 13 -117 -20 13 24 -6 -25 15 -12 -23 0 2 0 0 6 4 1|"+
  "26 -8 -26 26 -8 -26 2 -37 -14 -99 31 -20 26 -7 -26 16 -15 -26 0 2 0 -2 8 5 2|"+
  "29 -9 -26 29 -10 -26 12 -27 -39 -69 59 -53 29 -10 -27 16 -16 -28 0 5 0 -2 11 6 2|"+
  "30 -12 -27 30 -11 -27 18 -22 -63 -31 59 -78 32 -12 -27 15 -18 -30 0 7 0 -2 14 6 2|"+
  "32 -12 -28 31 -12 -27 24 -7 -84 12 37 -86 33 -11 -28 15 -17 -33 0 14 0 -3 17 5 3|"+
  "31 -11 -27 30 -12 -26 40 22 -88 43 22 -81 31 -11 -27 11 -13 -35 0 21 0 -4 19 3 4|"+
  "27 -9 -26 26 -9 -26 83 69 -29 59 19 -86 29 -9 -27 3 -10 -37 0 25 0 -4 22 -3 6|"+
  "22 -4 -24 19 -5 -23 53 94 -47 62 19 -85 24 -4 -25 -9 -5 -35 0 21 0 -4 26 -10 9|"+
  "15 -1 -24 12 -1 -23 8 27 -47 37 -23 -47 18 0 -25 -5 -9 -18 0 7 0 -4 28 -19 12|"+
  "9 4 -24 5 4 -22 -6 17 -46 23 -23 -46 13 4 -25 -5 -6 -14 0 5 0 -5 30 -25 11|6 4 -24 0 3 -23 -9 0 -37 19 -21 -21 13 4 -27 -1 -9 -9 0 4 0 -5 33 -31 12|"+
  "58 58 104 49 59 106 25 -141 409 10 -173 330 67 58 103 315 111 182 285 -43 -63 -4 35 -33 2|"+
  "58 3 106 57 3 106 -7 -37 194 74 -77 255 58 2 106 69 17 94 148 -64 -12 -5 38 -40 18|"+
  "52 0 96 55 0 96 53 1 101 94 -23 109 49 1 97 66 37 67 109 19 -31 -6 39 -47 12|"+
  "46 -2 86 51 -2 85 57 -1 75 73 -11 73 41 -3 87 47 9 81 15 27 88 -6 41 -51 14|"+
  "41 -5 77 46 -4 76 52 -4 61 56 -7 59 36 -4 78 47 16 69 19 34 79 -14 44 -43 14|"+
  "36 -5 68 39 -6 67 38 -14 53 44 -19 49 32 -5 69 44 22 58 20 38 70 -17 48 -36 13|"+
  "30 -7 59 35 -7 57 41 -8 32 0 0 0 27 -7 60 39 23 50 21 38 62 -19 47 -28 11|26 -7 51 28 -8 50 31 -10 28 0 -1 0 23 -7 51 33 23 43 19 35 51 -21 47 -12 6|"+
  "22 -7 41 24 -7 40 24 -9 23 0 0 0 20 -7 43 26 21 36 16 29 43 -15 42 -10 4|16 -7 32 18 -6 32 18 -9 18 0 0 0 15 -6 33 20 15 28 13 21 34 -8 35 -8 6|"+
  "13 -4 24 13 -5 23 47 29 24 67 37 87 11 -5 24 11 7 20 10 9 24 -4 29 -9 6|7 -5 15 9 -5 15 -7 -22 3 17 -37 9 7 -4 16 3 -4 10 6 -8 15 -3 28 -9 7|"+
  "4 -5 6 4 -5 6 6 -3 2 0 0 0 3 -5 6 -6 -17 1 2 -24 7 -2 25 -11 8|0 -8 0 1 -8 0 5 -4 -1 0 0 0 -1 -8 0 -11 -25 -5 0 -37 0 -3 23 -9 7|"+
  "0 -10 0 0 -10 -1 5 -5 -1 0 0 0 0 -10 0 -9 -30 -1 6 -43 13 -5 22 -8 6|0 -11 0 0 -12 0 6 -6 -2 0 0 0 0 -11 1 -6 -31 5 11 -44 25 -2 16 -6 4|"+
  "0 -12 0 0 -12 0 5 -5 -2 0 0 0 0 -11 0 -6 -30 6 11 -42 22 -10 20 -4 4|0 -11 0 1 -11 0 6 -6 -1 0 0 0 0 -11 0 -4 -25 5 8 -32 16 -15 21 -3 4|"+
  "0 -10 0 0 -10 0 4 -4 -2 0 0 0 0 -9 0 -3 -16 3 5 -20 9 -18 21 -3 4|0 -5 0 0 -6 0 2 -3 -1 0 0 0 0 -6 0 1 -3 0 0 -3 0 -21 18 -2 4|"+
  "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1 0 0 -1 0 -21 17 -3 6|0 6 0 0 6 0 -2 3 1 0 0 0 0 6 0 -3 1 1 0 -1 0 -22 14 -4 5|"+
  "0 11 0 0 12 0 -5 5 2 0 0 0 0 11 0 -4 3 1 0 -1 0 -21 12 -5 5|0 16 0 0 16 0 -8 8 2 0 0 0 0 15 0 -7 4 3 0 0 0 -20 14 -6 3|"+
  "0 18 0 0 19 0 -9 8 3 0 0 0 0 18 0 -8 5 3 0 0 0 -23 14 -6 -2|0 19 0 0 19 0 -10 9 3 0 0 0 0 19 0 -8 5 4 0 0 0 -23 13 -4 -6|"+
  "0 17 0 0 18 0 -9 9 2 0 0 0 0 16 0 -8 5 3 0 0 0 -25 13 -2 -7|1 57 1 4 57 -1 -33 25 10 0 0 0 -4 57 3 -33 19 18 0 0 0 -25 11 0 -9|"+
  "1 39 1 9 38 -4 -24 16 6 0 0 0 -6 39 5 -29 13 18 0 0 0 -25 10 3 -9|3 17 0 1 9 1 6 10 -29 12 9 -22 4 8 -1 -3 1 2 0 0 0 -23 9 6 -9|"+
  "6 10 -1 4 3 -1 14 11 -48 22 9 -43 7 4 -3 -16 5 -24 0 0 0 -21 9 8 -8|9 9 -2 12 7 -4 3 4 -35 13 8 -14 7 6 -1 -20 6 -19 0 0 0 -20 7 13 -6|"+
  "11 9 -3 18 10 -7 1 7 -40 15 10 -21 5 10 2 -27 7 -11 0 0 0 -18 7 13 -4|14 9 -3 23 13 -12 2 8 -45 16 14 -21 4 13 6 -30 7 -1 0 0 0 -16 6 13 0|"+
  "17 7 -4 28 12 -18 -3 7 -45 20 8 -29 6 12 10 -30 7 8 0 0 0 -14 5 12 2|19 5 -4 29 10 -22 -5 5 -46 23 3 -33 9 9 14 -24 4 14 0 0 0 -12 5 10 5|"+
  "23 2 -5 27 5 -24 -5 3 -46 26 0 -37 17 5 15 -16 3 17 0 0 0 -10 3 8 7|26 -1 -6 28 0 -25 -4 2 -43 29 -3 -39 25 0 13 -8 1 15 0 0 0 -8 3 6 8|"+
  "28 -3 -8 27 -3 -22 -3 1 -38 34 -5 -40 30 -3 7 -4 0 9 0 0 0 -6 2 3 9|30 -5 -9 28 -6 -18 -4 4 -40 56 -7 -54 33 -5 1 15 -1 1 0 0 0 -4 1 1 8|"+
  "32 -6 -10 31 -6 -15 9 0 -27 78 -6 -54 33 -6 -5 21 -2 -6 0 0 0 -2 1 -2 6|33 -6 -9 32 -6 -12 25 0 -20 53 6 -19 34 -6 -7 21 -2 -6 -1 1 -1 -2 -1 -2 5|"+
  "34 -5 -8 33 -5 -10 33 -4 -11 56 -1 -18 35 -4 -7 21 -1 -6 0 3 -1 0 -1 -2 2|35 -4 -8 35 -5 -8 40 -6 -5 58 -6 -14 35 -4 -8 21 -2 -3 0 3 -2 1 -1 -3 2|"+
  "35 -3 -7 36 -3 -7 45 -5 -4 60 -5 -13 35 -3 -7 21 11 -16 3 18 15 1 -2 -2 0|36 -1 -7 36 -1 -7 48 -5 -2 62 -4 -13 36 -1 -7 23 2 -2 2 9 13 2 -1 -2 -1|"+
  "36 1 -6 35 0 -6 23 -9 7 0 -21 0 36 1 -5 22 -1 5 4 8 15 2 -2 -3 -3|37 2 -6 36 2 -6 20 1 -6 0 -2 0 37 2 -5 23 -1 10 4 6 17 3 -2 -2 -2|"+
  "36 3 -5 36 3 -6 20 2 -3 0 -1 0 36 4 -5 0 13 14 8 12 20 2 -2 -3 -4|36 5 -5 36 5 -6 20 3 -1 0 -2 0 36 5 -4 27 5 6 25 10 28 3 -2 -2 -4|"+
  "35 6 -4 35 6 -5 21 3 1 0 -1 0 36 6 -4 34 6 -1 54 7 38 2 -1 -3 -4|36 6 -4 35 6 -5 21 3 4 0 -1 0 36 6 -3 43 2 -5 84 5 42 3 -2 -2 -5|"+
  "35 6 -4 35 6 -4 20 3 5 0 -1 0 36 7 -3 47 -6 3 92 -3 37 2 -2 -2 -4|34 6 -2 34 6 -3 21 5 5 0 1 0 34 6 -1 46 -8 11 69 -11 15 2 -1 -3 -4|"+
  "34 6 0 33 6 -2 31 4 3 28 1 -4 35 5 1 44 -8 13 60 -11 9 2 -1 -1 -4";
const glancing=
  "-8129 847 -870 -8031 848 -870 -7890 484 -1120 -7804 209 -639 -8227 846 -871 -8472 504 -1067 -8402 189 -608 -8974 -996 -7872 -1661|"+
  "-1 -8 -28 -2 -8 -22 10 -1 -26 -19 -1 -21 -1 -8 -32 -6 -12 -18 0 18 0 -12 10 -5 8|"+
  "-8 -6 -18 -8 -6 -13 3 6 -22 -23 6 -21 -8 -6 -24 4 -20 -12 0 0 0 -12 9 -8 10|"+
  "-15 12 10 -19 -47 9 -47 -24 -32 -24 -1 -21 -19 -47 11 9 -34 -44 -15 0 -24 -9 9 -16 11|"+
  "-17 25 12 -16 6 16 -29 18 -3 -31 -16 -22 -16 6 14 7 46 -54 -35 42 -55 -8 8 -22 11|"+
  "-20 30 14 -20 34 17 -20 33 19 -26 -24 -18 -19 34 13 -2 117 -62 -72 33 -114 -6 6 -29 13|"+
  "-24 32 15 -23 47 17 -18 30 36 -23 -27 -15 -22 47 13 -8 75 -10 -38 18 -61 -5 5 -35 12|"+
  "-17 28 10 -17 46 13 -15 20 44 -18 -28 -12 -17 47 6 -13 26 17 -5 0 -7 -4 4 -33 5|"+
  "-20 23 12 -20 39 13 -18 15 49 -12 -21 -7 -18 39 8 -13 -9 37 21 -19 33 -3 3 -32 10|"+
  "-21 16 12 -22 28 14 -18 12 44 -3 -10 -2 -21 28 10 -7 -8 34 9 -37 1 -3 3 -33 12|"+
  "-24 10 15 -23 17 15 -18 11 31 0 0 0 -23 18 12 6 -1 20 -3 -21 -8 -1 1 -32 11|"+
  "-24 -2 15 -24 29 14 -19 15 53 0 0 0 -22 29 11 -13 19 18 -8 0 -12 -1 1 -28 13|"+
  "-20 -11 14 -20 2 12 -13 2 18 0 0 0 -20 2 13 -10 0 12 -23 -16 -18 -1 0 -23 13|"+
  "13 -15 13 1 -15 6 19 1 -15 0 1 0 -1 -16 10 -19 -17 18 -67 -8 20 0 0 -20 12|"+
  "16 -16 12 20 -23 13 32 -2 -22 0 0 0 20 -23 15 19 -29 21 -42 -18 11 0 0 -16 11|"+
  "17 -15 11 20 -25 15 29 -3 -15 0 0 0 21 -24 9 31 -33 17 -22 -16 10 1 0 -14 12|17 -12 9 19 -22 16 25 -2 -7 0 0 0 21 -20 6 36 -28 10 -1 -9 7 -2 0 -10 10|"+
  "-84 -25 -112 -88 -38 -98 -25 -33 -41 81 -1 10 -78 -39 -119 -22 9 -178 -25 -1 -198 -7 3 -2 7|"+
  "-56 -9 -102 -56 -9 -99 -47 24 -135 -138 66 -46 -54 -9 -105 -61 -13 -101 -55 -59 -241 -8 1 -6 7|"+
  "-21 -8 -99 -24 -7 -94 -32 -42 -51 -92 -23 -28 -18 -8 -104 21 20 -129 28 17 -124 -11 1 -4 7|"+
  "-36 -7 -89 -41 -7 -82 -49 -32 -44 -117 -7 -29 -32 -7 -96 12 25 -115 10 27 -108 -11 1 -4 6|"+
  "-47 -8 -74 -51 -7 -67 -50 -15 -48 -99 -6 -57 -42 -8 -80 2 26 -91 -11 34 -85 -23 -5 -4 5|"+
  "-41 -8 -65 -46 -9 -60 -37 -4 -54 -69 -5 -71 -36 -8 -70 5 25 -75 -15 37 -71 -14 2 -2 3|"+
  "-35 -8 -56 -39 -8 -53 -31 -3 -51 -59 -3 -67 -32 -8 -61 8 23 -58 -16 38 -59 -18 1 -2 1|"+
  "-30 -8 -48 -34 -9 -45 -26 -2 -44 -49 -3 -62 -27 -8 -50 7 20 -44 -16 35 -49 -11 7 0 2|"+
  "-25 -8 -39 -27 -8 -37 -21 -3 -36 -40 -3 -52 -22 -8 -42 7 16 -32 -15 29 -40 -11 9 -1 3|"+
  "-20 -7 -31 -22 -6 -29 -21 -9 -21 -29 -16 -39 -18 -6 -33 4 9 -22 -12 21 -32 -13 7 1 3|"+
  "-14 -5 -23 -16 -6 -21 -8 -2 -12 0 0 0 -13 -5 -23 2 1 -14 -8 9 -22 -14 5 2 5|"+
  "-9 -4 -14 -10 -4 -14 -6 -3 -7 0 0 0 -7 -4 -15 -1 -10 -8 -4 -8 -14 -15 5 3 4|-4 -6 -6 -5 -6 -5 0 -2 -5 0 0 0 -3 -6 -7 -3 -22 -3 -1 -24 -6 -16 7 4 3|"+
  "0 -8 0 0 -8 0 3 -4 -2 0 0 0 0 -8 0 -3 -29 3 5 -37 1 -16 9 5 2|0 -10 0 -1 -10 0 4 -5 -3 0 0 0 1 -9 -1 -3 -32 6 10 -43 12 -18 10 3 0|"+
  "0 -11 0 0 -12 0 4 -6 -3 0 0 0 0 -11 0 -1 -34 9 17 -44 23 -17 12 2 -1|0 -12 0 0 -12 1 5 -6 -4 0 0 0 0 -12 0 -2 -32 10 14 -42 21 -16 12 1 -2|"+
  "0 -11 0 -1 -11 0 4 -5 -3 0 0 0 1 -11 0 -1 -26 8 11 -32 16 -16 12 0 0|0 -10 0 0 -10 0 4 -5 -2 0 0 0 0 -9 0 0 -16 5 6 -20 9 -14 11 0 0|"+
  "0 -5 0 0 -6 0 2 -3 -2 0 0 0 0 -6 -1 1 -4 -1 0 -3 0 -14 10 0 0|0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1 0 0 -1 0 -12 10 1 0|"+
  "0 6 0 0 6 0 -2 3 2 0 0 0 0 6 0 -3 1 1 0 -1 0 -10 8 0 0|0 11 0 0 12 0 -5 6 3 0 0 0 0 11 0 -4 3 3 0 -1 0 -10 8 1 1|"+
  "0 16 0 0 16 0 -6 8 4 0 0 0 0 15 0 -6 4 3 0 0 0 -8 7 1 1";

const {outputFiles}=require('esbuild').buildSync({stdin:{resolveDir:__dirname,contents:`
export {createGearPostSpace} from './gearPostSpace';
export {soleHeight} from '../toon/shoes';
export {hipY,kneeY} from '../toon/mesh';
export {Quaternion,Vector3} from 'three';
`},bundle:true,write:false,platform:'node',format:'cjs'});
const mod={};
new Function('module','require','document',outputFiles[0].text)(mod,require,{createElement:()=>({getContext:()=>({})})});
const {createGearPostSpace,soleHeight,hipY,kneeY,Quaternion,Vector3}=mod.exports;
const legs=[0,5,6,7,12,13,14],floor=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

function unpack(text){
  let last;
  return text.split('|').map(line=>{
    const d=line.split(' ').map(Number);
    last=last?d.map((x,i)=>x+last[i]):d;
    return last.map(x=>x/1000);
  });
}
const pitches=Array.from({length:240},(_,i)=>i*.005);
const pitch=h=>pitches.reduce((a,b)=>Math.abs(soleHeight(b)-h)<Math.abs(soleHeight(a)-h)?b:a);

// slots: closing defender, second defender, handler.
function replay(text,{slots=[0,2,4],mirror=1,cued=()=>true,from=0,again=false,space=createGearPostSpace()}={}){
  const rows=unpack(text),[q,other,p]=slots,out=[];
  const at=(r,i)=>new Vector3(r[i],r[i+1],r[i+2]*mirror);
  for(let n=from;n<rows.length;n++){
    const r=rows[n],joints=new Map(legs.map((j,i)=>[j,at(r,i*3)]));
    const unit=at(rows[0],3).distanceTo(at(rows[0],6))/(hipY-kneeY);
    const person=(hip,own)=>{
      const pose=Array.from({length:57},(_,j)=>({at:(own?.get(j)??hip).clone().divideScalar(unit),rotation:new Quaternion()}));
      if(own)for(const j of [7,14]){
        const i=legs.indexOf(j)*3,b=rows[n-1];
        if(b&&Math.hypot(r[i]-b[i],r[i+2]-b[i+2])<.004)
          pose[j].rotation.setFromAxisAngle(new Vector3(1,0,0),pitch(r[i+1]/unit));
      }
      return {b:{unit},floor:{x:hip.x,y:hip.z},
        frame:{pose,origin:new Vector3(),ball:new Vector3(),contact:false,guided:false}};
    };
    const actors=Array.from({length:6},(_,i)=>person(new Vector3(30+i*3,1,30)));
    actors[q]=person(joints.get(0),joints);
    actors[other]=person(new Vector3(r[21],1,r[22]*mirror));
    actors[p]=person(new Vector3(r[23],1,r[24]*mirror));
    const before=actors.map(a=>({frame:a.frame,floor:a.floor,pose:JSON.stringify(a.frame)}));
    const team=i=>+(i!==q&&i!==other);
    const state={live:n/60,paused:false,players:actors.map((a,i)=>({index:i,team:team(i),x:a.floor.x,y:a.floor.y,z:0,air:0,down:0}))};
    const cues=cued(n)?[{id:'highRise',slot:p,tier:3,phase:'post',age:n+60,duration:999,serial:1}]:[];
    space.apply(state,actors,cues);
    if(again){
      const held=actors[q].frame;
      space.apply({...state,paused:true},actors,cues);
      assert.equal(actors[q].frame,held);
    }
    actors.forEach((a,i)=>{
      // The source frame is read only, and only the closing defender may move.
      assert.equal(JSON.stringify(before[i].frame),before[i].pose);
      if(i!==q){assert.equal(a.frame,before[i].frame);assert.equal(a.floor,before[i].floor);}
    });
    const f=actors[q].frame,world=j=>f.pose[j].at.clone().add(f.origin).multiplyScalar(unit);
    out.push({n,moved:f!==before[q].frame,base:joints,now:new Map(legs.map(j=>[j,world(j)])),
      disc:actors[q].floor,other:actors[other].floor,post:actors[p].floor,
      shift:world(0).sub(joints.get(0)).setY(0)});
  }
  return out;
}
const flat=f=>({x:f.x,z:f.y});
const gap=(r,own='now')=>floor(r[own].get(0),flat(r.post));

test('a defender shoved through a High Rise post goes around it',()=>{
  const run=replay(through);
  assert.ok(Math.min(...run.map(r=>gap(r,'base')))<.11);
  assert.ok(Math.min(...run.map(r=>gap(r)))>.42);
  const worst=run.reduce((a,b)=>gap(a,'base')<gap(b,'base')?a:b);
  const early=run.find(r=>r.n===worst.n-6);
  assert.ok(early.shift.length()>.08,'the arc starts before the shove');
  for(const r of run)assert.ok(floor(r.now.get(0),flat(r.other))>.57,'second defender at '+r.n);
});
test('the arc keeps one side, moves smoothly and comes home',()=>{
  const run=replay(through),peak=run.reduce((a,b)=>a.shift.length()>b.shift.length()?a:b);
  assert.ok(peak.shift.length()<.45);
  for(let i=1;i<run.length;i++){
    assert.ok(run[i].shift.distanceTo(run[i-1].shift)<.04,'step at '+i);
    if(run[i].shift.length()>.03)assert.ok(run[i].shift.dot(peak.shift)>0,'side at '+i);
    if(i>1){
      const bend=run[i].shift.clone().add(run[i-2].shift).addScaledVector(run[i-1].shift,-2);
      assert.ok(bend.length()<.012,'jerk at '+i);
    }
  }
  assert.ok(run.at(-1).shift.length()<.01);
});
test('planted shoes hold and both legs keep their length',()=>{
  const run=replay(through);
  let held=0;
  for(let i=1;i<run.length;i++)for(const [hip,knee,ankle] of [[5,6,7],[12,13,14]]){
    const a=run[i-1],b=run[i],still=floor(a.base.get(ankle),b.base.get(ankle))<.0005;
    // A flat ankle sits 88 mm up in this recording.
    // The defender may take a short step of their own to close up afterwards.
    const stepping=[a,b].some(r=>r.now.get(ankle).y-r.base.get(ankle).y>.001);
    if(still&&!stepping&&a.base.get(ankle).y<.09&&b.base.get(ankle).y<.09){
      held++;
      assert.ok(floor(a.now.get(ankle),b.now.get(ankle))<.002,`shoe ${ankle} at ${i}`);
    }
    for(const [j,k] of [[hip,knee],[knee,ankle]])
      assert.ok(Math.abs(b.now.get(j).distanceTo(b.now.get(k))-b.base.get(j).distanceTo(b.base.get(k)))<.004);
  }
  assert.ok(held>30);
});
test('the same play works for other slots and at the mirrored side',()=>{
  const a=replay(through),b=replay(through,{slots:[5,3,1],mirror:-1});
  a.forEach((r,i)=>assert.ok(Math.hypot(r.shift.x-b[i].shift.x,r.shift.z+b[i].shift.z)<1e-6));
});
test('a glancing push, and any play without the cue, stay as sampled',()=>{
  assert.ok(replay(glancing).every(r=>!r.moved));
  assert.ok(replay(through,{cued:()=>false}).every(r=>!r.moved));
});
test('a cue that ends mid-arc still brings the defender home smoothly',()=>{
  const run=replay(through,{cued:n=>n<27});
  for(let i=1;i<run.length;i++)assert.ok(run[i].shift.distanceTo(run[i-1].shift)<.04);
  assert.ok(Math.min(...run.map(r=>gap(r)))>.42);
  assert.ok(run.at(-1).shift.length()<.01);
});
test('pauses, resets and mid-play joins do not add the room twice',()=>{
  const plain=replay(through),paused=replay(through,{again:true});
  plain.forEach((r,i)=>assert.ok(r.shift.distanceTo(paused[i].shift)<1e-9));
  const space=createGearPostSpace();
  replay(through,{space});
  const rewound=replay(through,{space});
  plain.forEach((r,i)=>assert.ok(r.shift.distanceTo(rewound[i].shift)<1e-9));
  space.reset();
  // A camera cut early in the approach picks the same way round. A cut in the
  // last third of a second has lost the side the defender came from, and only
  // promises that the first picture already carries the room.
  for(const from of [2,5]){
    const joined=replay(through,{space,from});
    assert.ok(Math.min(...joined.map(r=>gap(r)))>.4,'joined at '+from);
    space.reset();
  }
  assert.ok(replay(through,{space,from:20})[0].shift.length()>.1);
});
test('a shove the other way is never drawn closer than it was played',()=>{
  const rows=unpack(through),turn=rows[22][2];
  let last;
  const text=rows.map((r,n)=>{
    const dz=n<23?0:2*(turn-r[2]);
    const q=r.map((x,i)=>Math.round(1000*(i<21&&i%3===2?x+dz:x))),d=last?q.map((x,i)=>x-last[i]):q;
    last=q;
    return d.join(' ');
  }).join('|');
  const run=replay(text),least=own=>Math.min(...run.map(r=>gap(r,own)));
  assert.ok(least('now')>=least('base'));
  for(let i=1;i<run.length;i++)assert.ok(run[i].shift.distanceTo(run[i-1].shift)<.045);
});
