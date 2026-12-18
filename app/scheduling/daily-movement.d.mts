import type {ScheduleState} from "./organization.mjs";
import type {Batch} from "./desk-groups.mjs";
export function moveDailyOccurrence(state:ScheduleState,input:{ids:string[];day:string;section:string;beforeId?:string;openingStudentId?:string;studentIds:string[];batches:Batch[];duration:(key:string)=>number}):{state:ScheduleState;reason:string|null};

export function insertDailyOpening(state:ScheduleState,additions:{id:string;key:string}[],input:{day:string;section:string;beforeId?:string;studentId:string;studentIds:string[];batches:Batch[];duration:(key:string)=>number}):{state:ScheduleState;reason:string|null};

export function extendCombinedOccurrences(state:ScheduleState,input:{sourceKey:string;newKeys:string[];studentIds:string[];batches:Batch[];nextBatches:Batch[];duration:(key:string)=>number;newId:()=>string}):{state:ScheduleState;reason:string|null};
