// node export.cjs <folder with face.png and hero.png> <output.html>
const fs=require('node:fs'),path=require('node:path');
const [input,out]=process.argv.slice(2);
const js=require('esbuild').buildSync({
 entryPoints:[path.join(__dirname,'viewer.ts')],bundle:true,globalName:'Lark',minify:true,write:false
}).outputFiles[0].text;
const license=fs.readFileSync(path.resolve(path.dirname(require.resolve('three')),'../LICENSE'),'utf8');
const page=fs.readFileSync(path.join(__dirname,'studio.html'),'utf8')
 .replace(/@@(face|hero)@@/g,(_,id)=>'data:image/png;base64,'+fs.readFileSync(path.join(input,id+'.png')).toString('base64'))
 .replace('/*bundle*/',()=>js.replace(/<\/script/gi,'<\\/script'))
 .replace('<!--license-->',()=>'<!-- '+license+' -->');
fs.writeFileSync(out,page);
