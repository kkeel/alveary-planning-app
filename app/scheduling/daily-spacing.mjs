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

// Reconcile spacing with an explicit placement edit. An opening belongs to the
// insertion point in its original lane, not to the activity that follows it.
// Only a drop into an opening consumes minutes; a normal card insertion does not.
export function reconcileDailySpacing(previous,next,ids,duration,fill=false){
 if(previous===next||!previous.dailySpacing?.length)return next;
 const scope=(p,q)=>p.day===q.day&&p.section===q.section&&studentForKey(p.key)===studentForKey(q.key);
 const lane=(rows,p)=>rows.filter(q=>scope(p,q));
 const successor=(rows,p)=>{const list=lane(rows,p);return list[list.findIndex(q=>q.id===p.id)+1]?.id??null;};
 const changed=new Set(ids.filter(id=>{
  const old=previous.weekday.find(p=>p.id===id),now=next.weekday.find(p=>p.id===id);
  return !old||!now||!scope(old,now)||successor(previous.weekday,old)!==successor(next.weekday,now);
 }));
 if(!changed.size)return next;
 let spacing=previous.dailySpacing.flatMap(g=>{
  if(!changed.has(g.beforePlacementId))return [g];
  const old=previous.weekday.find(p=>p.id===g.beforePlacementId);
  if(!old||old.day!==g.day||old.section!==g.section||studentForKey(old.key)!==g.studentId)return [g];
  const list=lane(previous.weekday,old);
  const anchor=list.slice(list.findIndex(p=>p.id===old.id)+1).find(p=>!changed.has(p.id)&&next.weekday.some(q=>q.id===p.id&&scope(p,q)));
  // An opening before a lesson is not an explicit end-of-period reservation.
  // Do not manufacture trailing time when its last anchor disappears.
  return anchor?[{...g,beforePlacementId:anchor.id}]:[];
 });
 if(fill){
  for(const id of changed){
   const p=next.weekday.find(q=>q.id===id);
   if(!p)continue;
   const anchor=successor(next.weekday,p);
   // Only consume reservations that existed at the destination before the
   // move, not a gap relocated from the source in this same transaction.
   const eligible=new Set(previous.dailySpacing.filter(g=>g.studentId===studentForKey(p.key)&&g.day===p.day&&g.section===p.section&&g.beforePlacementId===anchor).map(g=>g.id));
   let left=duration(p.key);
   if(!Number.isFinite(left)||left<=0)continue;
   spacing=spacing.flatMap(g=>{
    if(!eligible.has(g.id)||g.beforePlacementId!==anchor||left<=0)return [g];
    const take=Math.min(g.minutes,left);
    left-=take;
    return take===g.minutes?[]:[{...g,minutes:g.minutes-take}];
   });
  }
 }
 return {...next,dailySpacing:spacing};
}

// An opening may only be redistributed inside the same student's stretch
// before/between actual combined occurrences. The insertion immediately
// before a combined lesson belongs to the preceding stretch, not the next.
export function openingMoveTargets(projected,source){
 if(projected.conflict||projected.nodes.some(n=>n.unknown)||source.beforePlacementId===null)return [];
 const lane=projected.lanes.find(l=>l.studentId===source.studentId);
 if(!lane)return [];
 const rows=lane.activities,at=rows.findIndex(a=>a.placementId===source.beforePlacementId);
 if(at<0||!openSpaceBlock(lane,source.day,source.section,source.beforePlacementId).minutes)return [];
 const shared=new Set(projected.nodes.filter(n=>n.shared).map(n=>n.id));
 const end=rows.findIndex((a,i)=>i>=at&&shared.has(a.nodeId));
 if(end<0)return []; // no following combined lesson requiring this space
 let start=at;
 while(start>0&&!shared.has(rows[start-1].nodeId))start--;
 return rows.slice(start,end+1).filter(a=>a.placementId!==source.beforePlacementId).map(a=>a.placementId);
}
export function editBoundedOpenSpace(gaps,rows,projected,source,target,minutes,newId){
 if(!target||!openingMoveTargets(projected,source).includes(target)||minutes>source.minutes)return gaps;
 const lane=projected.lanes.find(l=>l.studentId===source.studentId);
 const current=openSpaceBlock(lane,source.day,source.section,source.beforePlacementId);
 if(minutes>current.minutes)return gaps;
 return editOpenSpace(gaps,rows,current,target,minutes,newId);
}

// Split one part to the closest eligible insertion point in either direction.
// Targets are derived from the same boundary guard used for dragging.
export function openingSplitTargets(projected,source){
 const targets=openingMoveTargets(projected,source);
 if(source.minutes<2||!targets.length)return {up:null,down:null};
 const rows=projected.lanes.find(l=>l.studentId===source.studentId).activities;
 const at=rows.findIndex(a=>a.placementId===source.beforePlacementId);
 const eligible=new Set(targets);
 const up=rows.slice(0,at).reverse().find(a=>eligible.has(a.placementId))?.placementId??null;
 const down=rows.slice(at+1).find(a=>eligible.has(a.placementId))?.placementId??null;
 return {up,down};
}

// Project the same visible openings as the Daily board for a single student's
// untimed week preview. Keep anchors and trailing space; never invent space
// from a filtered one-student alignment or a fallback period.
export function laneOpenings(projected,day,section,studentId){
 if(projected.conflict||projected.nodes.some(n=>n.unknown))return [];
 const lane=projected.lanes.find(l=>l.studentId===studentId);
 if(!lane)return [];
 return [...lane.activities.map(a=>a.placementId),null].map(anchor=>openSpaceBlock(lane,day,section,anchor)).filter(g=>g.minutes>0);
}
