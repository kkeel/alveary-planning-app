import {allDays,sections,studentForKey,dropWeekday} from "./organization.mjs";
import {resolveDailyAlignment} from "./daily-alignment.mjs";
import {combinedOccurrenceIds} from "./desk-groups.mjs";

// Move the actual occurrence, never every occurrence of the activity.
// Destination is a relative boundary in the existing family projection.
// Each participant keeps the relative order of all their other activities.
export function moveDailyOccurrence(state,{ids,day,section,beforeId,studentIds,batches,duration}){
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
 const boundary=target?.start??Infinity;
 let next=state;
 for(const p of moving){
  const sid=studentForKey(p.key);
  const lane=destination.lanes.find(l=>l.studentId===sid);
  if(!lane)return unchanged("A participating student is missing.");
  const anchor=lane.activities.find(a=>!ids.includes(a.placementId)&&a.start!==null&&a.start>=boundary)?.placementId;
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
 return {state:next,reason:null};
}
