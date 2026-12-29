import type {DailySpacing} from "./daily-spacing.mjs";
export type Intent={minutes?:number;weekly?:number;section?:string;guidance?:Guidance|null};
export type WeekdayPlacement={id:string;key:string;day:string;section:string;blockId?:string};
export type LoopEntry={id:string;key:string;loopId:string;sessionId?:string};
export type ScheduleState={intentions:Record<string,Intent>;weekday:WeekdayPlacement[];loops:{id:string;title:string;studentId?:string;studentIds?:string[];arrangement?:"Separate"|"Combined";color?:string}[];entries:LoopEntry[];blocks?:import("./family-blocks.mjs").FamilyBlock[];hiddenDaily?:string[];dailySpacing?:DailySpacing[];customActivities?:import('./activity-resolver.mjs').CustomActivity[]};
export const dailyWorkId:string;
export const weekdays:string[];
export const allDays:string[];
export const sections:string[];
export function emptySchedule():ScheduleState;
export function intentKey(activity:string,source:string):string;
export function changeIntent(state:ScheduleState,key:string,patch:Intent):ScheduleState;
export function addWeekday(state:ScheduleState,id:string,key:string,day:string,section:string):ScheduleState;
export function moveWeekday(state:ScheduleState,id:string,day:string,section:string):ScheduleState;
export function removeWeekday(state:ScheduleState,id:string):ScheduleState;
export function reorderWeekday(state:ScheduleState,id:string,delta:number):ScheduleState;
export function addLoop(state:ScheduleState,id:string,title:string,studentId?:string,color?:string):ScheduleState;
export function addLoopEntry(state:ScheduleState,id:string,key:string,loopId:string):ScheduleState;
export function removeLoopEntry(state:ScheduleState,id:string):ScheduleState;
export function reorderLoop(state:ScheduleState,id:string,delta:number,studentId?:string):ScheduleState;
export function dayRows(state:ScheduleState,day:string,section:string,studentId?:string):WeekdayPlacement[];
export function loopRows(state:ScheduleState,loopId:string):LoopEntry[];
export function studentForKey(key:string):string|null;
export function dropWeekday(state:ScheduleState,id:string,day:string,section:string,studentId:string,beforeId?:string):ScheduleState;
export function moveLoopEntry(state:ScheduleState,id:string,loopId:string,beforeId?:string):ScheduleState;

export function loopAllows(state:ScheduleState,loopId:string,studentId:string|null):boolean;
export function colorLoop(state:ScheduleState,id:string,color:string):ScheduleState;

export function remainingLoopInstances(state:ScheduleState,key:string,target:number|null|undefined):number;
export function allocateLoopInstances(state:ScheduleState,id:string,key:string,loopId:string,target:number|null|undefined,beforeId?:string):ScheduleState;
export function groupLoopInstances(rows:LoopEntry[],splitKeys?:string[]):LoopEntry[][];
export function moveLoopInstances(state:ScheduleState,ids:string[],loopId:string,beforeId?:string):ScheduleState;

export function toggleDailyWork(state:ScheduleState,studentId:string,enabled:boolean):ScheduleState;

export type ConnectedCandidate={studentId:string;key:string;identity:string;recommendationId:string;minutes:number;weekly:number|null};
export function commonLoopOptions(state:ScheduleState,loopId:string,studentIds:string[],candidates:ConnectedCandidate[]):ConnectedCandidate[][];
export function addConnectedLoopSession(state:ScheduleState,sessionId:string,loopId:string,studentIds:string[],candidates:ConnectedCandidate[],keys:string[]):ScheduleState;
export function disconnectLoopSession(state:ScheduleState,sessionId:string):ScheduleState;

export type Guidance="Guided"|"Partly Guided"|"Independent";
export function recommendedGuidance(teacher:string|null|undefined):Guidance|null;
export function effectiveGuidance(intent:Intent|undefined,teacher:string|null|undefined):Guidance|null;

export function combinedLoopMembers(state:ScheduleState,loopId:string):string[];
export function addCombinedLoop(state:ScheduleState,id:string,title:string,studentIds:string[],color?:string):ScheduleState;
export function combinedLoopSessions(state:ScheduleState,loopId:string):{id:string;entries:LoopEntry[]}[];
export function moveCombinedLoopSession(state:ScheduleState,loopId:string,sessionId:string,beforeId?:string):ScheduleState;
export function removeCombinedLoopSession(state:ScheduleState,loopId:string,sessionId:string):ScheduleState;

export function addScopedLoop(state:ScheduleState,id:string,title:string,studentIds:string[],color?:string):ScheduleState;

export function reorderLoopSections(ids:string[],from:string,to:string,after?:boolean):string[];

export function packSectionRows(ids:string[],widths:Record<string,number>,rowStarts:string[],compact?:boolean):string[][];
export function moveSectionToRow(rows:string[][],widths:Record<string,number>,from:string,row:number,pos:number,newRow?:boolean,compact?:boolean):string[][];

export type LayoutColumn={width:number;ids:string[]};
export type ColumnLayout=LayoutColumn[][];
export type ColumnLayoutTarget={kind:"row"|"column"|"stack";anchor:string;after:boolean};
export function reconcileColumnLayout(saved:ColumnLayout|undefined,ids:string[],defaultColumns?:number):ColumnLayout;
export function initialActivityLayout(ids:string[],columns?:number):ColumnLayout;
export function reconcileActivityLayout(saved:ColumnLayout|undefined,ids:string[],initial:ColumnLayout):ColumnLayout;
export function projectColumnLayout(rows:ColumnLayout,visible:string[]):ColumnLayout;
export function moveColumnLayoutItem(rows:ColumnLayout,from:string,target:ColumnLayoutTarget):ColumnLayout;
export function resizeLayoutColumn(rows:ColumnLayout,id:string,width:number):ColumnLayout;

export function fitLoopEditor(anchor:{top:number;bottom:number;right:number},viewportWidth:number,viewportHeight:number,contentHeight:number):{width:number;left:number;top:number};
