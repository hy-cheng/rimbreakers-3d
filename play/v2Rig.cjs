// The compact Web kit omits club numbers. Only substitute that lookup,
// never body profiles, joint dimensions, action IDs or animation data.
const fs=require('node:fs');
const path=require('node:path');
const teams=path.resolve(__dirname,'../../leagueTeams.json');
module.exports=require('esbuild').build({
  stdin:{resolveDir:__dirname,contents:`
    export {createFinishStep} from './actions/finishStep';
    export {createSwat} from './swat';
    export {rest} from '../toon/rig';
    export {Vector3,Quaternion} from 'three';
    export {createDragSupport,dragShot} from './actions/dragShot';
    export {v,Joint} from '../toon/mesh';
    export {soleHeight} from '../toon/shoes';
    export {gameAthlete} from './size';
    export {EWebAction as A,PlayPhase as P,WebActionFlags as F} from '../../sim/types';
  `},bundle:true,write:false,platform:'node',format:'esm',
  plugins:fs.existsSync(teams)?[]:[{name:'no-jersey-numbers',setup(build){
    build.onResolve({filter:/leagueTeams\.json$/},args=>{
      if(path.basename(args.importer)==='roster.ts'&&path.resolve(args.resolveDir,args.path)===teams)
        return {path:teams,namespace:'numbers'};
    });
    build.onLoad({filter:/.*/,namespace:'numbers'},()=>({contents:'[]',loader:'json'}));
  }}]
}).then(({outputFiles})=>import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64')));
