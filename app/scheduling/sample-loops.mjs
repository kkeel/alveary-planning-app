// Read-only projection of the reviewed sample schedule; no new lessons,
// target times, or family schedule state. Each source placement survives.
const days=["Monday","Tuesday","Wednesday","Thursday","Friday"];
const definitions=[
 {id:"daily",title:"Daily Work",color:"#596e5e",subjects:[]},
 {id:"bible",title:"Bible",color:"#babbac",subjects:["Bible"]},
 {id:"language-arts",title:"English & Literature",color:"#bdc5bf",subjects:["English","Literature"]},
 {id:"history",title:"History, Geography & Citizenship",color:"#adb58f",subjects:["History","Geography","Citizenship"]},
 {id:"science-math",title:"Science & Math",color:"#dee1d2",subjects:["Science","Alt. Science Options","Math"]},
 {id:"languages",title:"Languages",color:"#bdc5bf",subjects:["Latin","Modern Language","Old Latin Courses"]},
 {id:"fine-arts",title:"Fine Arts",color:"#babbac",subjects:["Art","Music","Architecture","Old Architecture Courses"]},
 {id:"movement",title:"Movement",color:"#adb58f",subjects:["Physical Education"]},
 {id:"life-skills",title:"Life Skills",color:"#cecfbd",subjects:["Life Skills"]},
 {id:"other",title:"Other Work",color:"#dee1d2",subjects:[]},
 {id:"afternoon",title:"Afternoon Work",color:"#7b8b7f",subjects:[]},
];
const subjectLoop=new Map(definitions.flatMap(group=>group.subjects.map(subject=>[subject,group.id])));
const subjectKey=row=>JSON.stringify([row.subject??null,row.title]);
// A single visual line may represent several placements only when its
// printed/displayed information agrees. In particular, longer labs,
// flexible durations and authored notes must never be collapsed away.
const activityKey=row=>JSON.stringify([row.subject??null,row.title,row.period,row.minutes,row.minutesPlus===true,row.guidance??null,row.shared===true,row.note??null]);
const periodRank=period=>period==="Morning"?0:1;
const inReadingOrder=(a,b)=>periodRank(a.period)-periodRank(b.period)||days.indexOf(a.day)-days.indexOf(b.day)||a.position-b.position||a.id.localeCompare(b.id);

export function projectSampleLoops(rows,shown=["Morning","Afternoon"]){
 const ordered=[...rows].sort(inReadingOrder);
 const series=new Map();
 for(const row of ordered){
  const key=subjectKey(row);
  if(!series.has(key))series.set(key,[]);
  series.get(key).push(row);
 }
 // Decide ownership from the complete week, before applying the period
 // filter. Keep every extra writing session or lab in its daily series.
 const daily=new Set();
 for(const [key,entries] of series){
  const everyDay=days.every(day=>entries.some(r=>r.day===day));
  const scienceLab=["Science","Alt. Science Options"].includes(entries[0].subject)&&/\blabs?\b/i.test(entries[0].title)&&new Set(entries.map(r=>r.minutes)).size>1;
  if(everyDay||scienceLab)daily.add(key);
 }
 const grouped=new Map(definitions.map(def=>[def.id,new Map()]));
 for(const row of ordered){
  if(!shown.includes(row.period))continue;
  const groupId=daily.has(subjectKey(row))?"daily":row.period==="Afternoon"?"afternoon":subjectLoop.get(row.subject)??"other";
  const activities=grouped.get(groupId),key=activityKey(row);
  if(!activities.has(key))activities.set(key,{id:row.id,row,entries:[]});
  activities.get(key).entries.push(row);
 }
 return definitions.map(({id,title,color})=>({id,title,color,activities:[...grouped.get(id).values()]})).filter(group=>group.activities.length);
}
