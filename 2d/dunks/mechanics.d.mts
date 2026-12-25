export function grips(a:number[],b:number[],u:number):number[];
export function leg(a:number[],b:number[],u:number,side:number,twist:number):[number,number,number,number];
export function elbow(shoulder:readonly number[],x:number,y:number,side:number,pole?:number):[number,number,number,number];
export function makePoles(samples:number[][],side:number):(phase:number)=>number;
