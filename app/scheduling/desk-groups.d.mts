import type {Activity} from "./activity-resolver.mjs";
import type {ScheduleState,WeekdayPlacement} from "./organization.mjs";
import type {DemoPlanSnapshot} from "../components/DemoPlanContext";
export type Batch={members:Activity[];keys:string[];minutes?:number;weekly?:number|null;section?:string;unlimited?:boolean};
export function deskBatches(activities:Activity[],plan:Pick<DemoPlanSnapshot,"courses"|"sharedArrangements"|"assignmentArrangements">,choices:Record<string,string>,state:ScheduleState):Batch[];
export function placementPattern(rows:WeekdayPlacement[],key:string):string[];
export function alignDays(state:ScheduleState,keys:string[],source:string,newId:()=>string):ScheduleState;
export function reviewOptions(rows:WeekdayPlacement[],keys:string[]):{groups:{key:string;keys:string[];pattern:string[]}[];reason:string};

export function combinedOccurrenceIds(rows:WeekdayPlacement[],keys:string[],id:string):string[];
