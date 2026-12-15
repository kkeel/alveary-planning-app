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
  const groups=new Set(activity.contexts.map(c=>teachingGroupKey(plan.courses,plan.sharedArrangements,plan.assignmentArrangements,c.courseId,c.topicId,activity.studentId)));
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
