import type {Row} from "./sample-catalog-client";
export type SampleLoopActivity={id:string;row:Row;entries:Row[]};
export type SampleLoopGroup={id:string;title:string;color:string;colorMode:"full"|"header";activities:SampleLoopActivity[]};
export function projectSampleLoops(rows:readonly Row[],shown?:readonly Row["period"][],grade?:number):SampleLoopGroup[];
export function planSampleLoopColumns(groups:SampleLoopGroup[],columnCount?:number):SampleLoopGroup[][];
export function planSampleLoopActivities(activities:SampleLoopActivity[],wide:boolean,groupId?:string,columnCount?:number):SampleLoopActivity[][];
