import {teachingGroupKey} from "../components/arrangement-inheritance.mjs";
import {intentKey} from "./organization.mjs";

// A shared edition can appear through several parents. Never infer a shared
// lesson from the title, or pick a parent when its teaching groups disagree.
export function deskBatches(activities,plan,choices,state){
 const batches=new Map();
 for(const activity of activities){
  const solo=()=>batches.set(activity.key,{members:[activity],keys:[]});
  const rows=activity.recommendations.filter(r=>activity.method!=="Choose one"||choices[activity.key]===r.id);
  if(activity.arrangement!=="Combined"||rows.length!==1||!["Ready","Choose recommendation"].includes(activity.status)){solo();continue;}
  const groups=activity.scheduleOnly?new Set([activity.identity]):new Set(activity.contexts.map(c=>teachingGroupKey(plan.courses,plan.sharedArrangements,plan.assignmentArrangements,c.courseId,c.topicId,activity.studentId)));
  if(groups.size!==1){solo();continue;}
  const row=rows[0],key=intentKey(activity.key,row.id),intent=state.intentions[key];
  const minutes=intent?.minutes??row.minutes,weekly=intent?.weekly??row.weekly;
  if(!minutes){solo();continue;}
  const section=intent?.section??(row.period==="_"?"Afternoon":"Morning");
  const unlimited=weekly==null||(row.weeklyPlus&&intent?.weekly==null);
  const signature=JSON.stringify([activity.identity,...groups,row.id,minutes,weekly,unlimited,section]);
  const batch=batches.get(signature)??{members:[],keys:[],minutes,weekly,section,unlimited};
  batch.members.push(activity);
  batch.keys.push(key);
  batches.set(signature,batch);
 }
 return [...batches.values()];
}

export function placementPattern(rows,key){
 return rows.filter(p=>p.key===key).map(p=>p.day+" · "+p.section).sort();
}

// Only an explicit choice replaces other students' practice placements.
// Preserve existing matching cards, including their position in the day.
export function alignDays(state,keys,source,newId){
 if(!keys.includes(source))return state;
 const model=state.weekday.filter(p=>p.key===source);
 if(!model.length)return state;
 let weekday=state.weekday;
 for(const key of keys){
  if(key===source)continue;
  const missing=model.slice();
  weekday=weekday.filter(p=>{
   if(p.key!==key)return true;
   const i=missing.findIndex(q=>q.day===p.day&&q.section===p.section);
   if(i<0)return false;
   missing.splice(i,1);
   return true;
  });
  weekday=weekday.concat(missing.map(({day,section})=>({key,id:newId(),day,section})));
 }
 return {...state,weekday};
}

// Equal day/section multisets are the same option, regardless of card order.
export function reviewOptions(rows,keys){
 const options=new Map();
 for(const key of keys){
  const pattern=placementPattern(rows,key);
  const signature=JSON.stringify(pattern);
  if(!options.has(signature))options.set(signature,{key,keys:[],pattern});
  options.get(signature).keys.push(key);
 }
 const groups=[...options.values()];
 const scheduled=groups.filter(group=>group.pattern.length);
 const days=new Set(scheduled.map(group=>JSON.stringify(group.pattern.map(slot=>slot.split(" · ")[0]))));
 const reason=scheduled.length<groups.length?"Missing placements":days.size===1?"Different times of day":"Different days";
 return {groups,reason};
}

// Match only the same occurrence within the original day and section. Repeated
// lessons are matched by ordinal; missing peers are never fabricated or moved.
export function combinedOccurrenceIds(rows,keys,id){
 const source=rows.find(p=>p.id===id);
 if(!source||!keys.includes(source.key))return [id];
 const matching=key=>rows.filter(p=>p.key===key&&p.day===source.day&&p.section===source.section);
 const ordinal=matching(source.key).findIndex(p=>p.id===id);
 return [id,...keys.filter(k=>k!==source.key).flatMap(k=>{const peer=matching(k)[ordinal];return peer?[peer.id]:[];})];
}
