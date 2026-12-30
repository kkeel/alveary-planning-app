import type {ScheduleState,WeekdayPlacement} from "./organization.mjs";
import type {DailyAlignment,resolveDailyAlignment} from "./daily-alignment.mjs";
import type {DailySpacing} from "./daily-spacing.mjs";
export type FamilyBlock={id:string;title:string;color:string;days:string[];section:"Morning"|"Afternoon";startGoal?:string};
type Input=Parameters<typeof resolveDailyAlignment>[0];
export function ensureDefaultFamilyBlocks(state:ScheduleState,days:string[],morningGoal?:string,afternoonGoal?:string):ScheduleState;
export function foundationalPeriodBlocks(blocks:FamilyBlock[]|undefined):{morning:FamilyBlock;afternoon:FamilyBlock}|null;
export function linkFoundationalPeriods(state:ScheduleState,morningGoal:string,afternoonGoal:string):ScheduleState;
export function familyBlockSection(goal:string|undefined,afternoonGoal:string):FamilyBlock["section"]|null;
export function validateFamilyBlockPlan(blocks:FamilyBlock[],afternoonGoal:string):{error:string|null;conflicts:string[]};
export function applyFamilyBlockPlan(state:ScheduleState,drafts:FamilyBlock[],afternoonGoal:string,inputFor:(source:{day:string;section:string},state:ScheduleState)=>Input):{state:ScheduleState;error:string|null};
export function activeFamilyBlocks(blocks:FamilyBlock[]|undefined,day:string,section:string):FamilyBlock[];
export function blockForPlacement(blocks:FamilyBlock[]|undefined,placement:WeekdayPlacement):FamilyBlock|null;
export function removeFamilyBlock(state:ScheduleState,blockId:string):ScheduleState;
export function assignFamilyBlock(state:ScheduleState,input:Input,placementId:string,blockId:string|null):{state:ScheduleState;error:string|null};
export type BlockGroup={block:FamilyBlock|null;placementIds:string[];alignment:DailyAlignment|null;elapsed:number|null;target:number|null;start:number|null;end:number|null;lateBy:number|null;gapBefore:number|null};
export function resolveFamilyBlocks(input:Input,blocks:FamilyBlock[]|undefined,periodStart:number|null):{groups:BlockGroup[];issues:{kind:"split-combined"|"block-order"|"lesson-order";placementIds:string[]}[];full:DailyAlignment;end:number|null;unresolvedSpacing:DailySpacing[]};

export function moveFamilyBlockOccurrence(state:ScheduleState,input:Input,placementId:string,blockId:string|null,beforeId?:string):{state:ScheduleState;error:string|null};

export function resolveFamilyBlockDay(morningInput:Input,afternoonInput:Input,blocks:FamilyBlock[]|undefined,morningGoal:string,afternoonGoal:string):{Morning:ReturnType<typeof resolveFamilyBlocks>;Afternoon:ReturnType<typeof resolveFamilyBlocks>};
export function scopedFamilyBlockInput(input:Input,blocks:FamilyBlock[]|undefined,blockId:string|null):Input & {spacing:DailySpacing[]};
export function replaceFamilyBlockSpacing(all:DailySpacing[]|undefined,prior:DailySpacing[],next:DailySpacing[]):DailySpacing[];
export function moveFamilyBlockDayOccurrence(state:ScheduleState,inputFor:(source:{day:string;section:string},state:ScheduleState)=>Input,placementId:string,day:string,section:string,blockId:string|null,beforeId?:string):{state:ScheduleState;error:string|null};
