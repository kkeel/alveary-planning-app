/** A personal display preference, not a schedule or a completion record. */
/** @typedef {"Weekly"|"Daily"|"Loop"|"Weekly Planner"|"Term Agenda"|"Timetable"|"Blocks"} ScheduleView */
/** @typedef {{view:ScheduleView,lastGridView:"Weekly"|"Daily",lastChecklistView:"Weekly Planner"|"Term Agenda",lastTimeView:"Timetable"|"Blocks",loopOrientation:"Student"|"Loop",desk:boolean,periodFilter:"Both"|"Morning"|"Afternoon",dailyDensity:"compact"|"expanded",cardDetails:{guidance:boolean,arrangement:boolean},showConflicts:boolean,showCompleted:boolean,checklistDayColors:Record<string,string>,clockMorning:string,clockAfternoon:string}} ScheduleViewPreferences */
const views=["Weekly","Daily","Loop","Weekly Planner","Term Agenda","Timetable","Blocks"];
const days=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
/** @returns {ScheduleViewPreferences} */
export function normalizeSchedulePreferences(raw){
 const v=raw&&typeof raw==="object"?raw:{};
 const colors=v.checklistDayColors&&typeof v.checklistDayColors==="object"?v.checklistDayColors:{};
 return {
  view:views.includes(v.view)?v.view:"Weekly",
  lastGridView:v.lastGridView==="Daily"||v.lastGridView===undefined&&v.view==="Daily"?"Daily":"Weekly",
  lastChecklistView:v.lastChecklistView==="Term Agenda"||v.lastChecklistView===undefined&&v.view==="Term Agenda"?"Term Agenda":"Weekly Planner",
  lastTimeView:v.lastTimeView==="Blocks"||v.lastTimeView===undefined&&v.view==="Blocks"?"Blocks":"Timetable",
  loopOrientation:v.loopOrientation==="Loop"?"Loop":"Student",
  desk:typeof v.desk==="boolean"?v.desk:true,
  periodFilter:v.periodFilter==="Morning"||v.periodFilter==="Afternoon"?v.periodFilter:"Both",
  dailyDensity:v.dailyDensity==="expanded"?"expanded":"compact",
  cardDetails:{guidance:typeof v.cardDetails?.guidance==="boolean"?v.cardDetails.guidance:true,arrangement:typeof v.cardDetails?.arrangement==="boolean"?v.cardDetails.arrangement:true},
  showConflicts:typeof v.showConflicts==="boolean"?v.showConflicts:true,
  showCompleted:typeof v.showCompleted==="boolean"?v.showCompleted:false,
  clockMorning:typeof v.clockMorning==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v.clockMorning)?v.clockMorning:"08:30",
  clockAfternoon:typeof v.clockAfternoon==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v.clockAfternoon)?v.clockAfternoon:"13:00",
  checklistDayColors:Object.fromEntries(days.filter(day=>typeof colors[day]==="string"&&/^#[0-9a-f]{6}$/i.test(colors[day])).map(day=>[day,colors[day]])),
 };
}
// Exact cross-page destinations are distinct from dashboard style shortcuts.
const viewQuery=Object.freeze({"Weekly":"rhythm","Daily":"daily-rhythm","Weekly Planner":"weekly-checklist","Term Agenda":"term-checklist","Timetable":"timetable","Blocks":"blocks","Loop":"loops"});
export function resolveScheduleEntryView(requested){
 return views.find(view=>viewQuery[view]===requested)??null;
}
export function scheduleCounterpartHref(view,destination){
 const target=destination==="samples"&&view==="Daily"?"Weekly":view;
 return (destination==="samples"?"/scheduling/samples":"/scheduling")+"?view="+viewQuery[target];
}
/** @param {string|null} style @param {ScheduleViewPreferences} saved @param {string|null} [requestedView] @returns {ScheduleViewPreferences} */
export function scheduleEntryPreferences(style,saved,requestedView=null){
 const explicit=resolveScheduleEntryView(requestedView);
 if(explicit)return normalizeSchedulePreferences({...saved,view:explicit,
  lastGridView:explicit==="Weekly"||explicit==="Daily"?explicit:saved.lastGridView,
  lastChecklistView:explicit==="Weekly Planner"||explicit==="Term Agenda"?explicit:saved.lastChecklistView,
  lastTimeView:explicit==="Timetable"||explicit==="Blocks"?explicit:saved.lastTimeView});

 if(style==="grid")return {...saved,view:saved.lastGridView};
 if(style==="checklist")return {...saved,view:saved.lastChecklistView};
 if(style==="time")return {...saved,view:saved.lastTimeView};
 if(style==="loops")return {...saved,view:"Loop"};
 return saved;
}
/** Explicit dashboard style links are one-shot entry requests, not sticky modes. */
export function consumeScheduleEntryStyle(href){
 const url=new URL(href);
 const hasStyle=["grid","checklist","time","loops"].includes(url.searchParams.get("style"));
 const hasView=resolveScheduleEntryView(url.searchParams.get("view"))!==null;
 if(!hasStyle&&!hasView)return null;
 if(hasStyle)url.searchParams.delete("style");
 if(hasView)url.searchParams.delete("view");
 return url.pathname+url.search+url.hash;
}
/** No global or anonymous key; never share preferences between accounts or years. */
export const schedulingPreferenceKey=(userId,year="2027-28")=>userId?"alveary:schedule-view:"+year+":"+userId:null;
export function readSchedulePreferences(storage,key){
 try{return normalizeSchedulePreferences(key?JSON.parse(storage.getItem(key)??"null"):null);}
 catch{return normalizeSchedulePreferences(null);}
}
export function writeSchedulePreferences(storage,key,preferences){
 if(!key)return false;
 try{storage.setItem(key,JSON.stringify(normalizeSchedulePreferences(preferences)));return true;}
 catch{return false;}
}

// Section display reads two independent, legacy-compatible lists without altering the schedule.
export function sectionTimeDisplay(hidden,starts,id,allowBoth=true){
 return starts.includes(id)?hidden.includes(id)?"start":allowBoth?"both":"totals":hidden.includes(id)?"none":"totals";
}
export function sectionTimeDisplayFlags(mode){
 return {hideTotals:mode==="start"||mode==="none",showStart:mode==="start"||mode==="both"};
}

// Dismissals acknowledge one concrete advisory overlap, not the conflict setting.
// Store separately so changing views cannot overwrite them.
const teacherOverlapStorageKey=key=>key?key+":teacher-overlap-dismissals":null;
export function readDismissedTeacherOverlaps(storage,key){
 const storageKey=teacherOverlapStorageKey(key);
 if(!storage||!storageKey)return new Set();
 try{
  const saved=JSON.parse(storage.getItem(storageKey)??"[]");
  return new Set(Array.isArray(saved)?saved.filter(value=>typeof value==="string"):[]);
 }catch{return new Set();}
}
export function rememberDismissedTeacherOverlaps(storage,key,previous,added){
 const next=new Set([...readDismissedTeacherOverlaps(storage,key),...previous,...added]);
 const storageKey=teacherOverlapStorageKey(key);
 if(storage&&storageKey)try{storage.setItem(storageKey,JSON.stringify([...next]));}catch{/* Keep session dismissals when storage is unavailable. */}
 return next;
}

// Sample browsing is separate from the member's editable schedule preferences.
const sampleViews=["Weekly","Weekly Planner","Term Agenda","Timetable","Blocks","Loop"];
export function normalizeSampleViewPreferences(raw){
 const v=raw&&typeof raw==="object"?raw:{};
 return {
  grade:Number.isInteger(v.grade)&&v.grade>=1&&v.grade<=12?v.grade:null,
  view:sampleViews.includes(v.view)?v.view:"Weekly",
  lastChecklist:v.lastChecklist==="Term Agenda"||v.lastChecklist===undefined&&v.view==="Term Agenda"?"Term Agenda":"Weekly Planner",
  lastTime:v.lastTime==="Blocks"||v.lastTime===undefined&&v.view==="Blocks"?"Blocks":"Timetable",
  filter:v.filter==="Morning"||v.filter==="Afternoon"?v.filter:"Both",
  loopPaperOrientation:v.loopPaperOrientation==="landscape"?"landscape":"portrait",
  weeklyPaperOrientation:v.weeklyPaperOrientation==="landscape"?"landscape":"portrait"
 };
}
export function sampleEntryPreferences(requested,saved){
 const exact=resolveScheduleEntryView(requested);
 if(!exact)return saved;
 const view=exact==="Daily"?"Weekly":exact;
 return normalizeSampleViewPreferences({...saved,view,
  lastChecklist:view==="Weekly Planner"||view==="Term Agenda"?view:saved.lastChecklist,
  lastTime:view==="Timetable"||view==="Blocks"?view:saved.lastTime});
}
export function sampleViewPreferenceKey(userId,year="2027-28"){
 const key=schedulingPreferenceKey(userId,year);
 return key?key+":sample-view":null;
}
export function readSampleViewPreferences(storage,key){
 try{return normalizeSampleViewPreferences(key&&storage?JSON.parse(storage.getItem(key)??"null"):null);}
 catch{return normalizeSampleViewPreferences(null);}
}
export function writeSampleViewPreferences(storage,key,preferences){
 if(!key||!storage)return false;
 try{storage.setItem(key,JSON.stringify(normalizeSampleViewPreferences(preferences)));return true;}catch{return false;}
}
export function resolveSampleGrade(available,requested,saved){
 const grade=Number(requested);
 return requested&&available.includes(grade)?grade:available.includes(saved)?saved:available.includes(1)?1:available[0]??null;
}

// One account/year display preference shared by sample and personal subject-colored views.
// Print is intentionally independent: opening a print preview starts at Color Accent.
export const scheduleAppearances=["full","accent","mono"];
export function normalizeScheduleAppearance(value){
 // Preserve the intent of earlier quiet/monochrome digital selections without exposing them.
 return value==="accent"||value==="quiet"||value==="mono"?"accent":"full";
}
export function readScheduleAppearance(storage,key){
 try{return normalizeScheduleAppearance(key&&storage?storage.getItem(key+":appearance"):null);}catch{return "full";}
}
export function writeScheduleAppearance(storage,key,appearance){
 if(!storage||!key)return false;
 try{storage.setItem(key+":appearance",normalizeScheduleAppearance(appearance));return true;}catch{return false;}
}
