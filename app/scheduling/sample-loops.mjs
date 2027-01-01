// Read-only projection of reviewed sample placements: all original sessions
// and metadata survive; loop ownership is independent of the period filter.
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
// Identical sessions across periods can share a line; entries retain their
// source period for filtering and time summaries. Distinct metadata cannot.
const activityKey=row=>JSON.stringify([row.subject??null,row.title,row.minutes,row.minutesPlus===true,row.guidance??null,row.shared===true,row.note??null]);
const periodRank=period=>period==="Morning"?0:1;
const inReadingOrder=(a,b)=>periodRank(a.period)-periodRank(b.period)||days.indexOf(a.day)-days.indexOf(b.day)||a.position-b.position||a.id.localeCompare(b.id);
const subjectRank=row=>{const i=definitions.flatMap(g=>g.subjects).indexOf(row.subject);return i<0?99:i;};
const isMath=row=>row.subject==="Math"&&!/math games|story of (arithmetic|geometry)/i.test(row.title);
const isWriting=row=>/\bwritten narration\b/i.test(row.title);
function naturalGroup(row){
 // Keep the explicitly communal afternoon activities together, but let
 // subject work join its natural rotation regardless of original period.
 if(row.period==="Afternoon"&&/^(community read alouds|afternoon listening)\b/i.test(row.title))return "afternoon";
 if(/^(math games|story of (arithmetic|geometry))\b/i.test(row.title))return "science-math";
 if(/^(outdoor work|free play|playground games|sports|historic dancing|folk dancing)\b/i.test(row.title))return "movement";
 if(/^(keyboarding|technology|handicrafts|sewing|sloyd|lettering)\b/i.test(row.title))return "life-skills";
 if(/^(poetry reading|poetry study|recitation|commonplace|plays)\b/i.test(row.title))return "language-arts";
 return subjectLoop.get(row.subject)??(row.period==="Afternoon"?"afternoon":"other");
}
function seriesOrder(row,groupId){
 if(groupId==="daily"){
  if(isMath(row))return 0;
  if(["Science","Alt. Science Options"].includes(row.subject))return 1;
  if(isWriting(row))return 2;
  if(naturalGroup(row)==="languages")return 3;
  if(/reading level/i.test(row.title))return 4;
  if(/copywork|penmanship/i.test(row.title))return 5;
  if(/poetry|recitation/i.test(row.title))return 6;
 }
 if(groupId==="bible"){
  const i=["old testament","new testament","bible stories","bible history","spiritual formation","church history"].findIndex(t=>row.title.toLowerCase().startsWith(t));
  if(i>=0)return i;
 }
 return 10+subjectRank(row);
}
const optionCount=group=>new Set(group.rows.map(subjectKey)).size;
function mergeSingletons(groups){
 // Work with distinct lesson choices rather than number of rows or boxes.
 // Prefer natural neighbors; use a neutral Additional Work label only if
 // there is no other non-daily loop to join.
 const byId=new Map(groups.map(g=>[g.id,g]));
 const preferences={
  languages:["language-arts","history","other"],
  "language-arts":["languages","history","other"],
  "science-math":["movement","life-skills","other"],
  movement:["science-math","life-skills","other"],
  "life-skills":["movement","language-arts","fine-arts","other"],
  "fine-arts":["life-skills","language-arts","other"],
  bible:["history","language-arts","other"],
  history:["bible","language-arts","other"],
  afternoon:["language-arts","fine-arts","other"],
  other:["life-skills","language-arts","movement"],
 };
 const combinedTitle=(target,source)=>{
  const pair=new Set([...target.originalIds,...source.originalIds]);
  if(pair.size===2&&pair.has("language-arts")&&pair.has("languages"))return "Language & Literature";
  if(pair.size===2&&pair.has("movement")&&pair.has("science-math"))return [...target.rows,...source.rows].filter(r=>naturalGroup(r)==="science-math").every(r=>/^natural history\b/i.test(r.title))?"Nature & Movement":"Science, Math & Movement";
  if(pair.size===2&&pair.has("movement")&&pair.has("life-skills"))return "Movement & Practical Work";
  if(pair.size===2&&pair.has("language-arts")&&pair.has("life-skills"))return "Language Arts & Practical Work";
  if(pair.size===2&&pair.has("bible")&&pair.has("history"))return "Bible, History & Citizenship";
  if(pair.size===2&&pair.has("fine-arts")&&pair.has("life-skills"))return "Fine Arts & Practical Work";
  if(pair.size===2&&pair.has("language-arts")&&pair.has("afternoon"))return "Literature & Language Arts";
  return "Mixed Work";
 };
 for(const id of ["languages","science-math","life-skills","movement","fine-arts","bible","history","language-arts","other","afternoon"]){
  const source=byId.get(id);
  if(!source||optionCount(source)!==1)continue;
  const target=(preferences[id]??[]).map(key=>byId.get(key)).find(g=>g&&g!==source)??[...byId.values()].find(g=>g!==source&&g.id!=="daily"&&g.id!=="afternoon");
  if(!target){source.title="Additional Work";continue;}
  target.title=combinedTitle(target,source);
  target.rows.push(...source.rows);
  target.originalIds.push(...source.originalIds);
  byId.delete(id);
 }
 return groups.filter(g=>byId.has(g.id));
}
export function projectSampleLoops(rows,shown=["Morning","Afternoon"]){
 const ordered=[...rows].sort(inReadingOrder);
 const series=new Map();
 for(const row of ordered){
  const key=subjectKey(row);
  if(!series.has(key))series.set(key,[]);
  series.get(key).push(row);
 }
 const daily=new Set(),mathDays=new Set(ordered.filter(isMath).map(row=>row.day));
 for(const [key,entries] of series){
  const everyDay=days.every(day=>entries.some(r=>r.day===day));
  const scienceLab=["Science","Alt. Science Options"].includes(entries[0].subject)&&/\blabs?\b/i.test(entries[0].title)&&new Set(entries.map(r=>r.minutes)).size>1;
  if(everyDay||scienceLab||(isWriting(entries[0])&&entries.length>=5)||(isMath(entries[0])&&days.every(d=>mathDays.has(d))))daily.add(key);
 }
 // Determine ownership for the complete week, including merges, then filter.
 const grouped=new Map(definitions.map(def=>[def.id,{...def,rows:[],originalIds:[def.id]}]));
 // If an identical series appears in both periods, keep it in one rotation.
 const ownership=new Map([...series].map(([key,entries])=>[key,daily.has(key)?"daily":naturalGroup(entries[0])]));
 for(const row of ordered)grouped.get(ownership.get(subjectKey(row))).rows.push(row);
 const groups=mergeSingletons([...grouped.values()].filter(g=>g.rows.length));
 return groups.map(({id,title,color,rows:groupRows})=>{
  const activities=new Map();
  for(const row of groupRows){
   if(!shown.includes(row.period))continue;
   const key=activityKey(row);
   if(!activities.has(key))activities.set(key,{id:row.id,row,entries:[]});
   activities.get(key).entries.push(row);
  }
  return {id,title,color,activities:[...activities.values()].sort((a,b)=>seriesOrder(a.row,id)-seriesOrder(b.row,id)||a.row.title.localeCompare(b.row.title)||a.row.minutes-b.row.minutes||inReadingOrder(a.row,b.row))};
 }).filter(g=>g.activities.length);
}
// Choose a balanced two-column partition without breaking a loop or changing
// its internal order. Keep the first two subject groups at the column tops.
export function planSampleLoopColumns(groups){
 if(groups.length<2)return [groups];
 const weight=g=>3+g.activities.reduce((n,a)=>n+1+(a.row.title.length>48?0.6:0)+(a.row.note?1:0)+(a.entries.length>6?0.5:0),0);
 let best=null;
 for(let mask=0;mask<2**(groups.length-2);mask++){
  const cols=[[groups[0]],[groups[1]]];
  groups.slice(2).forEach((g,i)=>cols[(mask>>i)&1].push(g));
  const heights=cols.map(col=>col.reduce((n,g)=>n+weight(g),0));
  const score=Math.abs(heights[0]-heights[1]);
  if(!best||score<best.score)best={cols,score};
 }
 return best.cols;
}
// Full-width work panels split only between distinct series so regular and
// longer sessions remain adjacent even when the panel is split into columns.
export function planSampleLoopActivities(activities,wide){
 if(!wide||activities.length<2)return [activities];
 let cut=0,difference=Infinity;
 for(let i=1;i<activities.length;i++){
  if(subjectKey(activities[i-1].row)===subjectKey(activities[i].row))continue;
  const delta=Math.abs(activities.length-2*i);
  if(delta<difference){cut=i;difference=delta;}
 }
 return cut?[activities.slice(0,cut),activities.slice(cut)]:[activities];
}
