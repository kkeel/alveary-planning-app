import {intentKey,studentForKey} from "./organization.mjs";

// Read-only preview. Never match titles or change curriculum selections.
export function previewSampleApplication({sample,studentId,activities,state,choices={},enabledDays}){
 const matches=[],issues=[],used=new Set(),selected=new Map();
 const candidates=activities.filter(a=>a.studentId===studentId&&!a.scheduleOnly&&a.status==="Ready");
 const rows=[...sample.rows].sort((a,b)=>["Monday","Tuesday","Wednesday","Thursday","Friday"].indexOf(a.day)-["Monday","Tuesday","Wednesday","Thursday","Friday"].indexOf(b.day)||(a.period==="Morning"?0:1)-(b.period==="Morning"?0:1)||a.position-b.position);
 for(const row of rows){
  const fail=reason=>issues.push({rowId:row.id,title:row.title,reason});
  if(used.has(row.id)){fail("Duplicate sample placement");continue;}used.add(row.id);
  if(!row.editionId||!row.recommendationId){fail("Sample identity unavailable");continue;}
  if(enabledDays&&!enabledDays.includes(row.day)){fail("Day is not enabled");continue;}
  const found=candidates.filter(a=>a.identity===row.editionId&&a.recommendations.some(r=>r.id===row.recommendationId));
  if(found.length!==1){fail(found.length?"Ambiguous activity":"No matching selected activity");continue;}
  const a=found[0],r=a.recommendations.find(r=>r.id===row.recommendationId);
  if(a.method==="Choose one"&&((choices[a.key]&&choices[a.key]!==r.id)||(selected.has(a.key)&&selected.get(a.key)!==r.id))){fail("Conflicting recommendation choice");continue;}
  if(!Number.isFinite(row.minutes)||row.minutes<=0||!["Morning","Afternoon"].includes(row.period)){fail("Invalid sample timing");continue;}
  if(a.method==="Choose one")selected.set(a.key,r.id);
  matches.push({row,key:intentKey(a.key,r.id),activityKey:a.key,recommendationId:r.id});
 }
 const existing=state.weekday.filter(p=>studentForKey(p.key)===studentId);
 const unscheduled=candidates.filter(a=>!matches.some(m=>m.activityKey===a.key)).map(a=>({key:a.key,title:a.title}));
 return {studentId,sampleId:sample.id,matches,issues,existingCount:existing.length,unscheduled,choices:Object.fromEntries(selected)};
}
