export type ScheduleView="Weekly"|"Daily"|"Loop"|"Weekly Planner"|"Term Agenda"|"Timetable"|"Blocks";
export type ScheduleViewPreferences={
 view:ScheduleView;lastGridView:"Weekly"|"Daily";lastChecklistView:"Weekly Planner"|"Term Agenda";lastTimeView:"Timetable"|"Blocks";loopOrientation:"Student"|"Loop";
 desk:boolean;periodFilter:"Both"|"Morning"|"Afternoon";dailyDensity:"compact"|"expanded";cardDetails:{guidance:boolean;arrangement:boolean};
 showConflicts:boolean;showCompleted:boolean;checklistDayColors:Record<string,string>;clockMorning:string;clockAfternoon:string;
};
export function normalizeSchedulePreferences(raw:unknown):ScheduleViewPreferences;
export function scheduleEntryPreferences(style:string|null,saved:ScheduleViewPreferences):ScheduleViewPreferences;
export function consumeScheduleEntryStyle(href:string):string|null;
export function schedulingPreferenceKey(userId:string|null,year?:string):string|null;
export function readSchedulePreferences(storage:Pick<Storage,"getItem">,key:string|null):ScheduleViewPreferences;
export function writeSchedulePreferences(storage:Pick<Storage,"setItem">,key:string|null,preferences:ScheduleViewPreferences):boolean;
export type SectionTimeDisplay="totals"|"start"|"none"|"both";
export function sectionTimeDisplay(hidden:readonly string[],starts:readonly string[],id:string,allowBoth?:boolean):SectionTimeDisplay;
export function sectionTimeDisplayFlags(mode:SectionTimeDisplay):{hideTotals:boolean;showStart:boolean};
