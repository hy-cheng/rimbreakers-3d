import type {PlayerState} from '../../../sim/types';
export enum ScoreStyle { Ordinary=0, RunningHook=1, SpinLayup=2, OneLegFade=3, PostTurn=4, BetweenRetreat=5 }
export const scoringStyle=(p:PlayerState)=>(p as PlayerState & {scoreStyle?:number}).scoreStyle??ScoreStyle.Ordinary;
