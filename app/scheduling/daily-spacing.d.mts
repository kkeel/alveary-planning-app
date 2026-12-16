import type {WeekdayPlacement} from "./organization.mjs";
export type DailySpacing={id:string;studentId:string;day:string;section:string;beforePlacementId:string|null;minutes:number};
export function addSpacing(gaps:DailySpacing[],rows:WeekdayPlacement[],gap:DailySpacing):DailySpacing[];
export function moveSpacing(gaps:DailySpacing[],rows:WeekdayPlacement[],id:string,beforePlacementId:string|null):DailySpacing[];
export function resizeSpacing(gaps:DailySpacing[],id:string,minutes:number):DailySpacing[];
export function removeSpacing(gaps:DailySpacing[],id:string):DailySpacing[];
export function splitSpacing(gaps:DailySpacing[],rows:WeekdayPlacement[],id:string,newId:string,minutes:number,beforePlacementId:string|null):DailySpacing[];
export function partitionSpacing(gaps:DailySpacing[],rows:WeekdayPlacement[],studentId:string,day:string,section:string):{active:DailySpacing[];unresolved:DailySpacing[]};
export function resetSpacing(gaps:DailySpacing[],studentId:string,day:string,section:string):DailySpacing[];
