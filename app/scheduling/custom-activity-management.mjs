import {intentKey} from "./organization.mjs";
import {resolveCustomActivities} from "./activity-resolver.mjs";
import {deskBatches} from "./desk-groups.mjs";
import {extendCombinedOccurrences} from "./daily-movement.mjs";
import {reconcileDailySpacing} from "./daily-spacing.mjs";

export const customActivityKey=(definitionId,studentId)=>intentKey(JSON.stringify(["schedule-custom:"+definitionId,studentId]),"custom");
// Store initial frequency in the existing per-student time intention, not a new
// schema field. Unspecified frequency remains unlimited, including legacy drafts.
export function registerCustomActivity(state,definition,weekly){
 const intentions={...state.intentions};
 if(weekly!==undefined){
  if(!Number.isInteger(weekly)||weekly<1||weekly>99)throw Error("Invalid custom activity frequency");
  for(const studentId of new Set(definition.studentIds??[definition.studentId])){
   const key=customActivityKey(definition.id,studentId);
   intentions[key]={...intentions[key],weekly};
  }
 }
 return {...state,intentions,customActivities:[...(state.customActivities??[]),definition]};
}
function belongs(key,definitionId,studentIds){
 try{
  const [activity,row]=JSON.parse(key),[identity,sid]=JSON.parse(activity);
  return row==="custom"&&identity==="schedule-custom:"+definitionId&&(!studentIds||studentIds.includes(sid));
 }catch{return false;}
}
export function customPlacementCount(state,definitionId,studentIds){
 return [...state.weekday,...state.entries].filter(p=>belongs(p.key,definitionId,studentIds)).length;
}
// Remove only this activity's placements/intentions. Reanchor open time rather
// than leaving stale placement IDs. Omitting studentIds deletes the definition.
export function removeCustomActivity(state,definitionId,studentIds){
 const matches=key=>belongs(key,definitionId,studentIds);
 const removed=state.weekday.filter(p=>matches(p.key)).map(p=>p.id);
 const next={...state,weekday:state.weekday.filter(p=>!matches(p.key)),entries:state.entries.filter(p=>!matches(p.key)),intentions:Object.fromEntries(Object.entries(state.intentions).filter(([k])=>!matches(k))),customActivities:studentIds?state.customActivities:state.customActivities?.filter(d=>d.id!==definitionId)};
 return reconcileDailySpacing(state,next,removed,()=>0);
}

export function editCustomActivity(state,definitionId,patch,{students,activities,plan,choices,preferredKey,newId}){
 const unchanged=reason=>({state,reason});
 const def=state.customActivities?.find(d=>d.id===definitionId);
 if(!def)return unchanged("This activity is no longer available.");
 const title=patch.title.trim();
 const activeIds=students.map(s=>s.id);
 const selected=activeIds.filter(s=>patch.studentIds.includes(s));
 if(!title||!selected.length)return unchanged("Enter a name and choose at least one student.");
 const prior=def.studentIds??[def.studentId];
 // Do not silently delete an inactive student's held placements.
 const inactive=prior.filter(s=>!activeIds.includes(s));
 const removed=prior.filter(s=>activeIds.includes(s)&&!selected.includes(s));
 if(state.entries.some(e=>e.sessionId&&belongs(e.key,definitionId,removed)))return unchanged("Remove this activity from its combined loop before removing a participating student.");
 const extra=selected.filter(s=>!prior.includes(s));
 const retained=selected.filter(s=>prior.includes(s));
 const arrangement=selected.length>1&&patch.arrangement==="Combined"?"Combined":"Separate";
 const updated={...def,title,studentId:selected[0],studentIds:[...selected,...inactive],arrangement};
 let draft=removed.length?removeCustomActivity(state,definitionId,removed):state;
 const retainedKeys=retained.map(s=>customActivityKey(definitionId,s));
 const sourceKey=retainedKeys.find(k=>k===preferredKey&&draft.weekday.some(p=>p.key===k))??retainedKeys.find(k=>draft.weekday.some(p=>p.key===k))??retainedKeys.find(k=>k===preferredKey)??retainedKeys[0];
 const keys=selected.map(s=>customActivityKey(definitionId,s));
 const newKeys=extra.map(s=>customActivityKey(definitionId,s));
 const wasCombined=prior.filter(s=>activeIds.includes(s)).length>1&&def.arrangement!=="Separate";
 const intentions={...draft.intentions};
 // New separate students inherit the selected participant’s frequency; existing
 // students keep their own edits. If all participants are replaced, use the prior roster.
 const priorKey=sourceKey??(prior.some(s=>customActivityKey(definitionId,s)===preferredKey)?preferredKey:customActivityKey(definitionId,prior[0]));
 const inheritedWeekly=state.intentions[priorKey]?.weekly;
 if(inheritedWeekly!==undefined)for(const k of newKeys)intentions[k]={...intentions[k],weekly:inheritedWeekly};
 if(arrangement==="Combined"&&(!wasCombined||extra.length)){
  // Combined requires compatible timing. Preserve the chosen retained student's
  // intentions (or authored defaults) consistently; keep all placement IDs.
  const intent=sourceKey?intentions[sourceKey]:state.intentions[priorKey];
  for(const k of keys)intentions[k]={...intent};
 }
 draft={...draft,intentions};
 const identity="schedule-custom:"+definitionId;
 const other=activities.filter(a=>a.identity!==identity);
 const oldMembers=activities.filter(a=>a.identity===identity&&!removed.includes(a.studentId));
 const newMembers=resolveCustomActivities([updated],students);
 const all=other.concat(oldMembers),nextAll=other.concat(newMembers);
 const activeKeys=new Set(all.flatMap(a=>a.recommendations.map(r=>intentKey(a.key,r.id))));
 const allLookup=new Map(nextAll.flatMap(a=>a.recommendations.map(r=>[intentKey(a.key,r.id),r])));
 const duration=k=>draft.intentions[k]?.minutes??allLookup.get(k)?.minutes??0;
 const groupBatches=(list,s)=>{
  const groups=new Map();
  for(const a of list){const peers=groups.get(a.identity)??[];peers.push(a);groups.set(a.identity,peers);}
  return [...groups.values()].flatMap(group=>deskBatches(group,plan,choices,s));
 };
 if(arrangement==="Combined"&&sourceKey&&newKeys.length&&draft.weekday.some(p=>p.key===sourceKey)){
  // Use the previous projection for insertion; new students have no existing
  // cards. Preserve held rows outside the active projection.
  const active={...draft,weekday:draft.weekday.filter(p=>activeKeys.has(p.key))};
  const result=extendCombinedOccurrences(active,{sourceKey,newKeys,studentIds:activeIds,batches:groupBatches(all,active),nextBatches:groupBatches(nextAll,active),duration,newId});
  if(result.reason)return unchanged(result.reason);
  draft={...draft,weekday:[...result.state.weekday,...draft.weekday.filter(p=>!activeKeys.has(p.key))],dailySpacing:result.state.dailySpacing};
 }
 return {state:{...draft,customActivities:draft.customActivities?.map(d=>d.id===definitionId?updated:d)},reason:null};
}
