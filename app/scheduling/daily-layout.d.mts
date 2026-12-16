import type {DailyAlignment} from "./daily-alignment.mjs";
export function dailyLayout(alignment:DailyAlignment,mode?:"compact"|"expanded"):{boundaries:number[];tracks:number[]}|null;
export function contiguousRuns(studentIds:string[],participants:string[]):{start:number;end:number}[];
