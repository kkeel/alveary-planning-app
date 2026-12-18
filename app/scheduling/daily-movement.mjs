import {allDays,sections,studentForKey,dropWeekday,addWeekday} from "./organization.mjs";
import {resolveDailyAlignment} from "./daily-alignment.mjs";
import {openSpaceBlock,reconcileDailySpacing} from "./daily-spacing.mjs";
import {combinedOccurrenceIds} from "./desk-groups.mjs";

// Move the actual occurrence, never every occurrence of the activity.
// Destination is a relative boundary in the existing family projection.
// Each participant keeps the relative order of all their other activities.
export function moveDailyOccurrence(state,{ids,day,section,beforeId,studentIds,batches,duration,openingStudentId}){
 const unchanged=reason=>({state,reason});
 if(!ids.length||!allDays.includes(day)||!sections.includes(section))return unchanged("Invalid destination.");
 const moving=state.weekday.filter(p=>ids.includes(p.id));
 if(moving.length!==ids.length||new Set(moving.map(p=>studentForKey(p.key))).size!==ids.length)return unchanged("The combined lesson has changed.");
 const source=moving[0];
 if(moving.some(p=>p.day!==source.day||p.section!==source.section))return unchanged("The combined lesson has changed.");
 if(beforeId&&ids.includes(beforeId))return unchanged(null);
 const project=(rows,d,s)=>resolveDailyAlignment({rows,studentIds,batches,day:d,section:s,duration,spacing:state.dailySpacing});
 const destination=project(state.weekday,day,section);
 const target=beforeId?destination.nodes.find(n=>n.placementIds.includes(beforeId)):null;
 if(beforeId&&(!target||target.start===null))return unchanged("Choose an aligned destination.");
 if(beforeId&&destination.conflict)return unchanged("Resolve the lesson order before moving here.");
 const opening=openingStudentId?openingDestination(destination,day,section,openingStudentId,beforeId):null;
 if(openingStudentId&&!opening)return unchanged("This opening is no longer available.");
 const boundary=opening?.start??target?.start??Infinity;
 let next=state;
 for(const p of moving){
  const sid=studentForKey(p.key);
  const lane=destination.lanes.find(l=>l.studentId===sid);
  if(!lane)return unchanged("A participating student is missing.");
  const anchor=opening&&sid===openingStudentId?beforeId:lane.activities.find(a=>!ids.includes(a.placementId)&&a.start!==null&&a.start>=boundary)?.placementId;
  next=dropWeekday(next,p.id,day,section,sid,anchor);
 }
 // Ordinal matching must still identify the exact moved peers. Refuse a move
 // that would swap partners with a different repeated occurrence.
 const keys=batches.find(b=>b.keys.includes(source.key))?.keys??[source.key];
 const matched=combinedOccurrenceIds(next.weekday,keys,source.id);
 if(matched.length!==ids.length||matched.some(id=>!ids.includes(id)))return unchanged("This move would change which repeated lessons are combined.");
 // Do not swap or absorb any other occurrence at the destination either.
 for(const p of state.weekday.filter(p=>p.day===day&&p.section===section&&!ids.includes(p.id))){
  const k=batches.find(b=>b.keys.includes(p.key))?.keys??[p.key];
  const prior=combinedOccurrenceIds(state.weekday,k,p.id).filter(id=>!ids.includes(id));
  const later=combinedOccurrenceIds(next.weekday,k,p.id);
  if(prior.length!==later.length||later.some(id=>!prior.includes(id)))return unchanged("This move would change which repeated lessons are combined.");
 }
 const after=project(next.weekday,day,section);
 if(after.conflict)return unchanged("This move would create conflicting combined lesson orders.");
 if(source.day!==day||source.section!==section){
  const old=project(next.weekday,source.day,source.section);
  const previous=project(state.weekday,source.day,source.section);
  if(old.conflict&&!previous.conflict)return unchanged("This move would create conflicting combined lesson orders.");
  for(const p of state.weekday.filter(p=>p.day===source.day&&p.section===source.section&&!ids.includes(p.id))){
   const k=batches.find(b=>b.keys.includes(p.key))?.keys??[p.key];
   const prior=combinedOccurrenceIds(state.weekday,k,p.id).filter(id=>!ids.includes(id));
   const later=combinedOccurrenceIds(next.weekday,k,p.id);
   if(prior.length!==later.length||later.some(id=>!prior.includes(id)))return unchanged("This move would change which repeated lessons are combined.");
  }
 }
 return {state:reconcileDailySpacing(state,next,ids,duration,!!opening),reason:null};
}

// A visible opening begins after the preceding activity, rather than at the
// start of the card following it. Trailing openings have a real boundary too.
function openingDestination(projected,day,section,studentId,beforeId){
 if(projected.conflict||projected.nodes.some(n=>n.unknown))return null;
 const lane=projected.lanes.find(l=>l.studentId===studentId);
 if(!lane)return null;
 const block=openSpaceBlock(lane,day,section,beforeId??null);
 if(!block.minutes)return null;
 const index=beforeId?lane.activities.findIndex(a=>a.placementId===beforeId):lane.activities.length;
 if(index<0)return null;
 return {start:index===0?0:lane.activities[index-1].end};
}

// Add new occurrences at the selected opening. The chosen student's anchor is
// exact; other students use the same relative boundary. Keep existing ordinal
// partners intact and reject a contradictory combined order atomically.
export function insertDailyOpening(state,additions,{day,section,beforeId,studentId,studentIds,batches,duration}){
 const unchanged=reason=>({state,reason});
 const project=rows=>resolveDailyAlignment({rows,studentIds,batches,day,section,duration,spacing:state.dailySpacing});
 const projected=project(state.weekday);
 const opening=openingDestination(projected,day,section,studentId,beforeId);
 if(!opening)return unchanged("This opening is no longer available.");
 if(!allDays.includes(day)||!sections.includes(section))return unchanged("Invalid destination.");
 if(!additions.length||new Set(additions.map(p=>studentForKey(p.key))).size!==additions.length||!additions.some(p=>studentForKey(p.key)===studentId))return unchanged("Choose an activity for this student.");
 let next=state;
 for(const p of additions){
  const sid=studentForKey(p.key),lane=projected.lanes.find(l=>l.studentId===sid);
  if(!lane||state.weekday.some(q=>q.id===p.id)||!Number.isFinite(duration(p.key))||duration(p.key)<=0)return unchanged("This activity is not ready to place.");
  const anchor=sid===studentId?beforeId:lane.activities.find(a=>a.start!==null&&a.start>=opening.start)?.placementId;
  next=addWeekday(next,p.id,p.key,day,section);
  next=dropWeekday(next,p.id,day,section,sid,anchor);
 }
 const addedIds=new Set(additions.map(p=>p.id));
 for(const p of state.weekday.filter(p=>p.day===day&&p.section===section)){
  const keys=batches.find(b=>b.keys.includes(p.key))?.keys??[p.key];
  const prior=combinedOccurrenceIds(state.weekday,keys,p.id);
  const later=combinedOccurrenceIds(next.weekday,keys,p.id).filter(id=>!addedIds.has(id));
  if(prior.length!==later.length||later.some(id=>!prior.includes(id)))return unchanged("This insertion would change which repeated lessons are combined.");
 }
 if(project(next.weekday).conflict)return unchanged("This insertion would create conflicting combined lesson orders.");
 return {state:reconcileDailySpacing(state,next,[...addedIds],duration,true),reason:null};
}

// Copy a custom activity's existing weekday occurrences to newly selected
// students, preserving each lane's unrelated sequence and using the source's
// relative time as the insertion boundary. Never mutate on a failed projection.
export function extendCombinedOccurrences(state,{sourceKey,newKeys,studentIds,batches,nextBatches,duration,newId}){
 const unchanged=reason=>({state,reason});
 const source=state.weekday.filter(p=>p.key===sourceKey);
 if(!source.length||!newKeys.length)return unchanged("Choose additional students for a scheduled activity.");
 if(newKeys.some(k=>state.weekday.some(p=>p.key===k)))return unchanged("The student already has placements for this activity.");
 if(!nextBatches.some(b=>b.keys.includes(sourceKey)&&newKeys.every(k=>b.keys.includes(k))))return unchanged("The students must share the same activity timing to combine.");
 let next=state;
 const added=[];
 const affected=new Map();
 for(const p of source){
  const period=JSON.stringify([p.day,p.section]);
  let projected=affected.get(period);
  if(!projected){
   projected=resolveDailyAlignment({rows:state.weekday,studentIds,batches,day:p.day,section:p.section,duration,spacing:state.dailySpacing});
   if(projected.conflict||projected.nodes.some(n=>n.unknown))return unchanged("Resolve the lesson order or unknown times before adding students.");
   affected.set(period,projected);
  }
  const node=projected.nodes.find(n=>n.placementIds.includes(p.id));
  if(!node||node.start===null)return unchanged("The activity is not ready to combine.");
  for(const key of newKeys){
   const sid=studentForKey(key),lane=projected.lanes.find(l=>l.studentId===sid);
   if(!lane||!Number.isFinite(duration(key))||duration(key)<=0)return unchanged("A participating student is unavailable.");
   const anchor=lane.activities.find(a=>a.start!==null&&a.start>=node.start)?.placementId;
   const id=newId();
   next=addWeekday(next,id,key,p.day,p.section);
   next=dropWeekday(next,id,p.day,p.section,sid,anchor);
   added.push(id);
  }
 }
 next=reconcileDailySpacing(state,next,added,duration);
 for(const period of affected.keys()){
  const [day,section]=JSON.parse(period);
  if(resolveDailyAlignment({rows:next.weekday,studentIds,batches:nextBatches,day,section,duration,spacing:next.dailySpacing}).conflict)return unchanged("Adding students would create conflicting combined lesson orders.");
 }
 return {state:next,reason:null};
}
