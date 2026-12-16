import type {WeekdayPlacement} from "./organization.mjs";
import type {DailySpacing} from "./daily-spacing.mjs";
import type {Batch} from "./desk-groups.mjs";
export type DailyNode={id:string;placementIds:string[];studentIds:string[];minutes:number;unknown:boolean;shared:boolean;start:number|null;end:number|null};
export type DailyLane={studentId:string;activities:{placementId:string;nodeId:string;minutes:number;start:number|null;end:number|null}[];gaps:{beforePlacementId:string;minutes:number}[];intentionalGaps:DailySpacing[];unresolvedSpacing:DailySpacing[];scheduledMinutes:number;intentionalMinutes:number;automaticMinutes:number;elapsedMinutes:number|null};
export type DailyAlignment={nodes:DailyNode[];lanes:DailyLane[];conflict:{nodeIds:string[];placementIds:string[];blockedNodeIds:string[]}|null};
export function resolveDailyAlignment(input:{rows:WeekdayPlacement[];studentIds:string[];batches:Pick<Batch,"keys">[];day:string;section:string;duration:(key:string)=>number;spacing?:DailySpacing[]}):DailyAlignment;
