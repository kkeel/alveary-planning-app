import type {ScheduleState} from "./organization.mjs";
import type {Batch} from "./desk-groups.mjs";
export function moveDailyOccurrence(state:ScheduleState,input:{ids:string[];day:string;section:string;beforeId?:string;studentIds:string[];batches:Batch[];duration:(key:string)=>number}):{state:ScheduleState;reason:string|null};
