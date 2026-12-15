import type {Activity} from "./activity-resolver.mjs";
import type {ScheduleState,WeekdayPlacement,LoopEntry} from "./organization.mjs";
export function placeAssignment(state:ScheduleState,choices:Record<string,string>,target:Activity|undefined,source:WeekdayPlacement|LoopEntry,rowId:string,id:string):{state:ScheduleState;choices:Record<string,string>;reason?:string};
