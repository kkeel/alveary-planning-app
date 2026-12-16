import {allDays,sections,studentForKey} from "./organization.mjs";

const validMinutes=n=>Number.isInteger(n)&&n>0&&n<=1440;
function validAnchor(rows,gap){
 return typeof gap.studentId==="string"&&gap.studentId.length>0&&allDays.includes(gap.day)&&sections.includes(gap.section)&&
 (gap.beforePlacementId===null||rows.some(p=>p.id===gap.beforePlacementId&&p.day===gap.day&&p.section===gap.section&&studentForKey(p.key)===gap.studentId));
}
export function addSpacing(gaps,rows,gap){
 if(!gap.id||gaps.some(g=>g.id===gap.id)||!validMinutes(gap.minutes)||!validAnchor(rows,gap))return gaps;
 return [...gaps,{...gap}];
}
export function moveSpacing(gaps,rows,id,beforePlacementId){
 const old=gaps.find(g=>g.id===id);
 if(!old||old.beforePlacementId===beforePlacementId)return gaps;
 const next={...old,beforePlacementId};
 return validAnchor(rows,next)?gaps.map(g=>g.id===id?next:g):gaps;
}
export function resizeSpacing(gaps,id,minutes){
 if(!validMinutes(minutes)||!gaps.some(g=>g.id===id&&g.minutes!==minutes))return gaps;
 return gaps.map(g=>g.id===id?{...g,minutes}:g);
}
export function removeSpacing(gaps,id){
 return gaps.some(g=>g.id===id)?gaps.filter(g=>g.id!==id):gaps;
}
export function splitSpacing(gaps,rows,id,newId,minutes,beforePlacementId){
 const old=gaps.find(g=>g.id===id);
 if(!old||!validMinutes(minutes)||minutes>=old.minutes)return gaps;
 const next=addSpacing(gaps,rows,{...old,id:newId,minutes,beforePlacementId});
 return next===gaps?gaps:resizeSpacing(next,id,old.minutes-minutes);
}
// A missing/moved anchor must not silently transfer open time to a different
// student/day/period. Keep it available for explicit recovery or reset.
export function partitionSpacing(gaps,rows,studentId,day,section){
 const active=[],unresolved=[];
 for(const gap of gaps){
  if(gap.studentId!==studentId||gap.day!==day||gap.section!==section)continue;
  (validAnchor(rows,gap)&&validMinutes(gap.minutes)?active:unresolved).push(gap);
 }
 return {active,unresolved};
}
export function resetSpacing(gaps,studentId,day,section){
 return gaps.filter(g=>g.studentId!==studentId||g.day!==day||g.section!==section);
}
