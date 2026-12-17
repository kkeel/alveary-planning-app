import type {WeekdayPlacement,ScheduleState} from "./organization.mjs";
import type {DailySpacing} from "./daily-spacing.mjs";
import type {Batch} from "./desk-groups.mjs";
export type DailyNode={id:string;placementIds:string[];studentIds:string[];minutes:number;unknown:boolean;shared:boolean;start:number|null;end:number|null};
export type DailyLane={studentId:string;activities:{placementId:string;nodeId:string;minutes:number;start:number|null;end:number|null}[];gaps:{beforePlacementId:string;minutes:number}[];intentionalGaps:DailySpacing[];unresolvedSpacing:DailySpacing[];scheduledMinutes:number;intentionalMinutes:number;automaticMinutes:number;elapsedMinutes:number|null};
export type DailyAlignment={nodes:DailyNode[];lanes:DailyLane[];conflict:{nodeIds:string[];placementIds:string[];blockedNodeIds:string[]}|null};
export function resolveDailyAlignment(input:{rows:WeekdayPlacement[];studentIds:string[];batches:Pick<Batch,"keys">[];day:string;section:string;duration:(key:string)=>number;spacing?:DailySpacing[]}):DailyAlignment;

export type DailyOrderOption={id:string;studentId:string;remaining:number;distance:number;rows:WeekdayPlacement[]}&({kind:"move";placementId:string;relativeToId:string;direction:"before"|"after"}|{kind:"match";changes:{studentId:string;beforeIds:string[];afterIds:string[]}[]});
export function dailyOrderReview(input:Parameters<typeof resolveDailyAlignment>[0]):{aligned:DailyAlignment;options:DailyOrderOption[]};
export function applyDailyOrderReview(state:ScheduleState,input:Parameters<typeof resolveDailyAlignment>[0],optionId:string):ScheduleState;
export function dailyOrderPreview(input:Parameters<typeof resolveDailyAlignment>[0],review:ReturnType<typeof dailyOrderReview>,optionId?:string):{option:DailyOrderOption|undefined;rows:WeekdayPlacement[];studentIds:string[]};
export function teacherGuidedOverlaps(aligned:DailyAlignment,guidanceForPlacement:(id:string)=>string|null|undefined):{first:DailyNode;second:DailyNode;minutes:number}[];
export function teacherOverlapKey(day:string,section:string,overlap:ReturnType<typeof teacherGuidedOverlaps>[number]):string;
export function teacherOverlapMinutes(overlaps:ReturnType<typeof teacherGuidedOverlaps>):number;
