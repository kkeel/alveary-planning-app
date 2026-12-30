import {resolveDailyAlignment} from "./daily-alignment.mjs";
export const CLOCK_SCALE=4;
export const clockMinute=value=>{
 if(typeof value!=="string"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))return null;
 const [h,m]=value.split(":").map(Number);return h*60+m;
};
export const clockValue=minute=>Number.isInteger(minute)&&minute>=0&&minute<1440?String(Math.floor(minute/60)).padStart(2,"0")+":"+String(minute%60).padStart(2,"0"):"";
export const clockLabel=minute=>minute===1440?"12:00 AM (next day)":(Math.floor(minute/60)%12||12)+":"+String(Math.floor(minute%60)).padStart(2,"0")+(minute<720?" AM":" PM");
// The visible track is longer than the actual schedule so the busiest lane
// still has an add destination. This is display-only space, not a saved gap.
export function timetableTrackMinutes(clock,dragging=false){
 return Math.min(1440-clock.start,Math.max(60,Math.ceil(clock.elapsed/10)*10+(dragging?40:10)));
}
// A weekly section shares an absolute-time origin and a display-only end.
export function weeklyClockWindow(clocks,dragging=false){
 const valid=clocks.filter(clock=>clock!==null);
 if(!valid.length)return null;
 const start=Math.min(...valid.map(clock=>clock.start));
 const end=Math.min(1440,Math.max(...valid.map(clock=>clock.start+Math.max(10,Math.ceil(clock.elapsed/10)*10+(dragging?40:10)))));
 return {start,height:end-start};
}
export function timetableFreeSlots(freeStart,height,offsets){
 const starts=[freeStart,...offsets.filter(t=>t>=freeStart+4&&t<height)];
 return starts.flatMap((start,i)=>{
  const end=starts[i+1]??height;
  return end-start>=4?[{start,end}]:[];
 });
}
export function elapsedClock(aligned){
 if(aligned.conflict||aligned.nodes.some(n=>n.unknown||n.start===null||n.end===null)||aligned.lanes.some(l=>l.elapsedMinutes===null))return null;
 const elapsed=Math.max(0,...aligned.lanes.map(l=>l.elapsedMinutes));
 return Number.isFinite(elapsed)&&elapsed>=0?elapsed:null;
}
export function timetablePeriods(morning,afternoon,morningStart,afternoonStart){
 const m=clockMinute(morningStart),a=clockMinute(afternoonStart);
 const morningElapsed=elapsedClock(morning),afternoonElapsed=elapsedClock(afternoon);
 const period=(start,elapsed)=>start===null||elapsed===null||start+elapsed>1440?null:{start,elapsed,end:start+elapsed};
 const morningPeriod=period(m,morningElapsed);
 const actualAfternoon=a===null||!morningPeriod?null:Math.max(a,morningPeriod.end);
 return {Morning:morningPeriod,Afternoon:period(actualAfternoon,afternoonElapsed),afternoonDelayed:actualAfternoon!==null&&actualAfternoon>a};
}
// Explicit start edits are represented as intentional open time, not a hidden
// second schedule. Replace only gaps anchored to this actual occurrence.
export function setTimetableStart(input,placementId,target,newId){
 const aligned=resolveDailyAlignment(input);
 if(elapsedClock(aligned)===null||!Number.isInteger(target)||target<0||target>=1440)return {spacing:input.spacing??[],error:"Resolve lesson order and missing durations first."};
 const node=aligned.nodes.find(n=>n.placementIds.includes(placementId));
 if(!node)return {spacing:input.spacing??[],error:"This lesson is no longer scheduled."};
 if(node.start===target)return {spacing:input.spacing??[],error:null};
 let spacing=[...(input.spacing??[])];
 for(const lane of aligned.lanes){
  const index=lane.activities.findIndex(a=>a.nodeId===node.id);if(index<0)continue;
  const previousEnd=index===0?0:lane.activities[index-1].end;
  if(previousEnd===null||target<previousEnd)return {spacing:input.spacing??[],error:"That time is before an earlier lesson ends. Move the lesson earlier in the sequence first."};
  const beforePlacementId=lane.activities[index].placementId;
  spacing=spacing.filter(g=>!(g.studentId===lane.studentId&&g.day===input.day&&g.section===input.section&&g.beforePlacementId===beforePlacementId));
  const minutes=target-previousEnd;
  if(!Number.isInteger(minutes))return {spacing:input.spacing??[],error:"Start time must fall on a whole minute."};
  if(minutes)spacing.push({id:newId+":"+index+":"+beforePlacementId,studentId:lane.studentId,day:input.day,section:input.section,beforePlacementId,minutes});
 }
 const updated=resolveDailyAlignment({...input,spacing});
 if(elapsedClock(updated)===null||updated.nodes.find(n=>n.placementIds.includes(placementId))?.start!==target)return {spacing:input.spacing??[],error:"The combined lesson cannot begin at that time."};
 return {spacing,error:null};
}
