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

// Convert only the selected portion of an automatic gap into intentional
// spacing. The resolver supplies any remaining automatic time.
export function positionOpenSpace(gaps,rows,source,target,minutes,newId){
 if(!validMinutes(minutes)||minutes>source.minutes||!validAnchor(rows,{...source,beforePlacementId:target}))return gaps;
 if(source.id){
  const old=gaps.find(g=>g.id===source.id);
  if(!old||old.studentId!==source.studentId||old.day!==source.day||old.section!==source.section||old.minutes!==source.minutes)return gaps;
  return minutes===old.minutes?moveSpacing(gaps,rows,old.id,target):splitSpacing(gaps,rows,old.id,newId,minutes,target);
 }
 return addSpacing(gaps,rows,{id:newId,studentId:source.studentId,day:source.day,section:source.section,beforePlacementId:target,minutes});
}


// Display one block per insertion point, even when automatic and intentional
// minutes coexist. Keep the underlying reserved amount for edits and removal.
export function openSpaceBlock(lane,day,section,beforePlacementId){
 const records=lane.intentionalGaps.filter(g=>g.beforePlacementId===beforePlacementId);
 const reserved=records.reduce((sum,g)=>sum+g.minutes,0);
 const automatic=lane.gaps.filter(g=>g.beforePlacementId===beforePlacementId).reduce((sum,g)=>sum+g.minutes,0);
 return {day,section,studentId:lane.studentId,beforePlacementId,minutes:reserved+automatic,recordIds:records.map(g=>g.id),reserved};
}
export function editOpenSpace(gaps,rows,source,target,minutes,newId,action="move"){
 if(!Number.isInteger(minutes)||minutes<0||minutes>1440||!validAnchor(rows,{...source,beforePlacementId:target}))return gaps;
 const ids=source.recordIds??(source.id?[source.id]:[]);
 if(action==="remove")return gaps.filter(g=>!ids.includes(g.id));
 if(action==="resize"){
  const rest=gaps.filter(g=>!ids.includes(g.id));
  return minutes?addSpacing(rest,rows,{id:newId,day:source.day,section:source.section,studentId:source.studentId,beforePlacementId:target,minutes}):rest;
 }
 if(minutes<=0||minutes>source.minutes||target===source.beforePlacementId)return gaps;
 // Move selected minutes, consuming existing reservations first. Automatic
 // minutes are newly positioned; remaining automatic time is recalculated.
 let left=minutes;
 let next=gaps.flatMap(g=>{
  if(!ids.includes(g.id)||left<=0)return [g];
  const consumed=Math.min(left,g.minutes);left-=consumed;
  return consumed===g.minutes?[]:[{...g,minutes:g.minutes-consumed}];
 });
 // Existing reservations at the destination are part of the same block.
 const atTarget=next.filter(g=>g.studentId===source.studentId&&g.day===source.day&&g.section===source.section&&g.beforePlacementId===target);
 const total=minutes+atTarget.reduce((sum,g)=>sum+g.minutes,0);
 if(total>1440)return gaps;
 next=next.filter(g=>!atTarget.includes(g));
 return addSpacing(next,rows,{id:newId,day:source.day,section:source.section,studentId:source.studentId,beforePlacementId:target,minutes:total});
}
