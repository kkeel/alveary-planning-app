import type {WorkingDraft} from "../../supabase/functions/demo-working-schedule/snapshot.mjs";
export type ScheduleSaveState={phase:"idle"|"loading"|"ready"|"error";revision:number;draft:WorkingDraft|null;epoch:number;pending:boolean;dirty:boolean;error:string|null;conflict:boolean;familyBlocks:boolean};
export type WorkingScheduleRequest={action:"load"}|{action:"save";revision:number;draft:WorkingDraft;writeId:string};
export type ScheduleStore={getSnapshot:()=>ScheduleSaveState;subscribe:(fn:()=>void)=>()=>void;load:(discard?:boolean)=>Promise<void>;ensureLoaded:()=>Promise<void>|undefined;stage:(draft:WorkingDraft)=>void;retry:()=>Promise<void>|undefined;stop:()=>void};
export const idleScheduleState:ScheduleSaveState;
export const workingScheduleFreshMs:number;
export function createWorkingScheduleStore(request:(input:WorkingScheduleRequest)=>Promise<{revision:number;draft?:WorkingDraft|null;familyBlocks?:boolean}>,newId?:()=>string,now?:()=>number):ScheduleStore;
