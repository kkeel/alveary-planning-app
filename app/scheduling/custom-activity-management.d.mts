import type {Activity,CustomActivity} from "./activity-resolver.mjs";
import type {ScheduleState} from "./organization.mjs";
import type {DemoPlanSnapshot} from "../components/DemoPlanContext";
export function customActivityKey(definitionId:string,studentId:string):string;
export function registerCustomActivity(state:ScheduleState,definition:CustomActivity,weekly?:number):ScheduleState;
export function customPlacementCount(state:ScheduleState,definitionId:string,studentIds?:string[]):number;
export function removeCustomActivity(state:ScheduleState,definitionId:string,studentIds?:string[]):ScheduleState;
export function editCustomActivity(state:ScheduleState,definitionId:string,patch:{title:string;studentIds:string[];arrangement:"Combined"|"Separate"},options:{students:Pick<DemoPlanSnapshot["students"][number],"id"|"displayName">[];activities:Activity[];plan:Pick<DemoPlanSnapshot,"courses"|"sharedArrangements"|"assignmentArrangements">;choices:Record<string,string>;preferredKey:string;newId:()=>string}):{state:ScheduleState;reason:string|null};
