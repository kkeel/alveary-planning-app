import type {WeekdayPlacement} from "./organization.mjs";
export type DailySpacing={id:string;studentId:string;day:string;section:string;beforePlacementId:string|null;minutes:number};
export function addSpacing(gaps:DailySpacing[],rows:WeekdayPlacement[],gap:DailySpacing):DailySpacing[];
export function moveSpacing(gaps:DailySpacing[],rows:WeekdayPlacement[],id:string,beforePlacementId:string|null):DailySpacing[];
export function resizeSpacing(gaps:DailySpacing[],id:string,minutes:number):DailySpacing[];
export function removeSpacing(gaps:DailySpacing[],id:string):DailySpacing[];
export function splitSpacing(gaps:DailySpacing[],rows:WeekdayPlacement[],id:string,newId:string,minutes:number,beforePlacementId:string|null):DailySpacing[];
export function partitionSpacing(gaps:DailySpacing[],rows:WeekdayPlacement[],studentId:string,day:string,section:string):{active:DailySpacing[];unresolved:DailySpacing[]};
export function resetSpacing(gaps:DailySpacing[],studentId:string,day:string,section:string):DailySpacing[];
export type OpenSpaceSource=Omit<DailySpacing,"id">&{id?:string;recordIds?:string[];reserved?:number};
export function positionOpenSpace(gaps:DailySpacing[],rows:WeekdayPlacement[],source:OpenSpaceSource,target:string|null,minutes:number,newId:string):DailySpacing[];
export function openSpaceBlock(lane:{studentId:string;intentionalGaps:DailySpacing[];gaps:{beforePlacementId:string;minutes:number}[]},day:string,section:string,beforePlacementId:string|null):OpenSpaceSource;
export function editOpenSpace(gaps:DailySpacing[],rows:WeekdayPlacement[],source:OpenSpaceSource,target:string|null,minutes:number,newId:string,action?:"move"|"resize"|"remove"):DailySpacing[];

export function reconcileDailySpacing(previous:import("./organization.mjs").ScheduleState,next:import("./organization.mjs").ScheduleState,ids:string[],duration:(key:string)=>number,fill?:boolean):import("./organization.mjs").ScheduleState;

export function openingMoveTargets(projected:import("./daily-alignment.mjs").DailyAlignment,source:OpenSpaceSource):string[];
export function editBoundedOpenSpace(gaps:DailySpacing[],rows:WeekdayPlacement[],projected:import("./daily-alignment.mjs").DailyAlignment,source:OpenSpaceSource,target:string|null,minutes:number,newId:string):DailySpacing[];

export function openingSplitTargets(projected:import("./daily-alignment.mjs").DailyAlignment,source:OpenSpaceSource):{up:string|null;down:string|null};

export function laneOpenings(projected:import("./daily-alignment.mjs").DailyAlignment,day:string,section:string,studentId:string):OpenSpaceSource[];
