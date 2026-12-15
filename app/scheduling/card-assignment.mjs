import {addWeekday,allocateLoopInstances,intentKey,loopAllows} from "./organization.mjs";

// Copy one occurrence, never an entire week. A different grade can resolve
// another recommendation, so match the source row before copying its day.
export function placeAssignment(state,choices,target,source,rowId,id){
 const skip=reason=>({state,choices,reason});
 if(!target)return skip("Check the course assignment");
 const row=target.recommendations.find(r=>r.id===rowId);
 if(!row||!["Ready","Choose recommendation"].includes(target.status))return skip("Check the recommendation");
 if(target.method==="Choose one"&&((choices[target.key]&&choices[target.key]!==rowId)||
   (!choices[target.key]&&row.gradeBand&&!target.recommendedIds.includes(rowId))))return skip("Choose a recommendation");
 const key=intentKey(target.key,row.id);
 const intent=state.intentions[key];
 if(!(intent?.minutes??row.minutes))return skip("Set a duration");
 const weekly=intent?.weekly??row.weekly;
 const nextChoices=target.method==="Choose one"?{...choices,[target.key]:row.id}:choices;
 if("day" in source){
  const placements=state.weekday.filter(p=>p.key===key);
  if(placements.some(p=>p.day===source.day&&p.section===source.section))return {state,choices:nextChoices};
  if(weekly!=null&&!(row.weeklyPlus&&intent?.weekly==null)&&placements.length>=weekly)return skip("Weekly target already met");
  return {state:addWeekday(state,id,key,source.day,source.section),choices:nextChoices};
 }
 if(!loopAllows(state,source.loopId,target.studentId))return skip("Choose a loop for this student");
 if(state.entries.some(p=>p.key===key&&p.loopId===source.loopId))return {state,choices:nextChoices};
 const next=allocateLoopInstances(state,id,key,source.loopId,weekly);
 return next===state?skip("Check loop placements"):{state:next,choices:nextChoices};
}
