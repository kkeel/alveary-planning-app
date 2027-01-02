// Read-only sample projection. A rotation is a weekly sequence of sessions,
// not an assignment to fixed weekdays. Aim for about five sessions where
// subjects naturally fit; never invent, drop, or re-time a placement.
const days=["Monday","Tuesday","Wednesday","Thursday","Friday"];
// Official samples use the Alveary brand palette, not curriculum subject colors.
// Keep each loop identity stable across grades and period filters.
const defs=[
 ["daily","Daily Work","#fbfbf9"],
 ["bible","Bible","#babbac"],
 ["language-arts","English & Literature","#bdc5bf"],
 ["english","English","#bdc5bf"],
 ["literature","Literature","#bdc5bf"],
 ["languages","Modern Language","#bdc5bf"],
 ["history","History & Geography","#adb58f"],
 ["citizenship","Geography & Citizenship","#adb58f"],
 ["science","Science","#dee1d2"],
 ["fine-arts","Fine Arts","#babbac"],
 ["movement","Movement","#adb58f"],
 ["life-skills","Life Skills","#cecfbd"],
 ["other","Additional Work","#dee1d2"],
 ["afternoon","Afternoon Work","#7b8b7f"],
];
const subjectKey=r=>JSON.stringify([r.subject??null,r.title]);
const activityKey=r=>JSON.stringify([r.subject??null,r.title,r.minutes,r.minutesPlus===true,r.guidance??null,r.shared===true,r.note??null]);
const inReadingOrder=(a,b)=>(a.period==="Morning"?0:1)-(b.period==="Morning"?0:1)||days.indexOf(a.day)-days.indexOf(b.day)||a.position-b.position||a.id.localeCompare(b.id);
const isMath=r=>r.subject==="Math"&&!/math games|story of (arithmetic|geometry)/i.test(r.title);
const isWriting=r=>/\bwritten narration\b/i.test(r.title);
// Older clients lacking recommendation metadata fall back conservatively to
// the actual authored placement; flexible afternoon work needs explicit Either.
const afternoonWork=r=>r.recommendationPeriod==="Afternoon"||(!r.recommendationPeriod&&r.period==="Afternoon")||/^(math games|outdoor work|story of (arithmetic|geometry))\b/i.test(r.title);
const sessions=g=>g?.rows.length??0;
const choices=g=>new Set(g?.rows.map(subjectKey)??[]).size;
function morningGroup(r,grade,separateEnglish){
 switch(r.subject){
  case "Bible":return "bible";
  case "English":return separateEnglish?"english":"language-arts";
  case "Literature":return separateEnglish?"literature":"language-arts";
  case "Latin":case "Modern Language":case "Old Latin Courses":return "languages";
  case "History":return "history";
  case "Geography":case "Citizenship":return grade>=7?"citizenship":"history";
  case "Science":case "Alt. Science Options":case "Math":return "science";
  case "Architecture":case "Old Architecture Courses":return grade>=9?"citizenship":"fine-arts";
  case "Art":case "Music":return "fine-arts";
  case "Physical Education":return "movement";
  case "Life Skills":return "life-skills";
  default:return "other";
 }
}
// Internal visual families within the single Afternoon Work loop. These
// never become separate loops or headings.
function afternoonFamily(row){
 if(["Science","Math","Alt. Science Options"].includes(row.subject)||/^(math games|outdoor work|story of (arithmetic|geometry))\b/i.test(row.title))return 0;
 if(["Art","Life Skills","Architecture"].includes(row.subject))return 1;
 if(["Literature","English","Music","Citizenship","Bible"].includes(row.subject))return 2;
 return 3;
}
function seriesOrder(r,id){
 if(id==="afternoon"){
  const family=afternoonFamily(r),order=["Math","Science","Alt. Science Options","Art","Life Skills","Architecture","English","Literature","Citizenship","Bible","Music"];
  const index=order.indexOf(r.subject);return family*20+(index<0?19:index);
 }
 if(id==="daily"){
  if(isMath(r))return 0;
  if(["Science","Alt. Science Options"].includes(r.subject))return 1;
  if(isWriting(r))return 2;
  if(["Modern Language","Latin"].includes(r.subject))return 3;
  if(/reading level/i.test(r.title))return 4;
  if(/copywork|penmanship/i.test(r.title))return 5;
  if(/poetry|recitation/i.test(r.title))return 6;
 }
 if(id==="bible"){
  const i=["old testament","new testament","bible stories","bible history","spiritual formation","church history"].findIndex(t=>r.title.toLowerCase().startsWith(t));
  if(i>=0)return i;
 }
 // Group subject families and then series, with variants kept adjacent.
 const order=["English","Literature","Modern Language","Latin","History","Geography","Citizenship","Architecture","Math","Science","Art","Music","Physical Education","Life Skills"];
 const i=order.indexOf(r.subject);return 10+(i<0?order.length:i);
}
function mergeGroups(groups,grade){
 const get=id=>groups.get(id);
 const merge=(from,to,title)=>{
  const source=get(from),target=get(to);if(!sessions(source)||!sessions(target))return false;
  target.rows.push(...source.rows);target.title=title;groups.delete(from);return true;
 };
 if(grade>=1&&grade<=3){
  // Together, the short history, geography, and science rotations make
  // a natural five-session early-years loop.
  merge("science","history","World Studies");
 }
 if(grade<=3){
  // Three language sessions plus two or three literature sessions make a
  // useful early-years rotation, without touching their foundational daily work.
  if(sessions(get("languages"))+sessions(get("language-arts"))<=6&&get("languages")?.rows.every(r=>r.subject==="Modern Language"))merge("languages","language-arts","Literature & Mod. Lang.");
 }
 if(grade>=9){
  if(get("history"))get("history").title="History";
  if(get("citizenship"))get("citizenship").title="Geography, Citizenship & Architecture";
 }else if(grade>=7&&get("history"))get("history").title="History";
 else if(grade>=4&&get("history"))get("history").title="History, Geography & Citizenship";
 // Name language loops for their actual subjects. Latin alone can join
 // the lighter English or literature rotation, without a generic label.
 const language=get("languages");
 if(language){
  const hasLatin=language.rows.some(r=>r.subject==="Latin"||r.subject==="Old Latin Courses"),hasModern=language.rows.some(r=>r.subject==="Modern Language");
  language.title=hasLatin&&hasModern?"Languages":hasLatin?"Latin":"Modern Language";
  if(hasLatin&&!hasModern&&choices(language)===1){
   const candidates=["english","literature","language-arts"].filter(id=>sessions(get(id))).sort((a,b)=>sessions(get(a))-sessions(get(b)));
   if(candidates.length)merge("languages",candidates[0],candidates[0]==="english"?"English & Latin":candidates[0]==="literature"?"Literature & Latin":"English, Literature & Latin");
  }
 }
 if(choices(get("life-skills"))===1)merge("life-skills","fine-arts","Fine Arts & Life Skills");
 // Any unusual remaining single choice is shown as additional work, not a
 // pretend rotation; keep it in its original morning/afternoon section.
 const singletons=[...groups.values()].filter(g=>g.id!=="daily"&&g.id!=="afternoon"&&choices(g)===1);
 for(const g of singletons){
  const target="other";
  if(g.id===target){g.title="Additional Work";continue;}
  const existing=get(target);
  if(existing)existing.rows.push(...g.rows);
  else groups.set(target,{id:target,title:"Additional Work",color:g.color,rows:[...g.rows]});
  groups.delete(g.id);
 }
}
export function projectSampleLoops(rows,shown=["Morning","Afternoon"],grade=0){
 const ordered=[...rows].sort(inReadingOrder);
 const morning=ordered.filter(r=>!afternoonWork(r)),series=new Map();
 for(const r of morning){const key=subjectKey(r);if(!series.has(key))series.set(key,[]);series.get(key).push(r);}
 const daily=new Set(),mathDays=new Set(morning.filter(isMath).map(r=>r.day));
 for(const [key,entries] of series){
  const r=entries[0],everyDay=days.every(day=>entries.some(e=>e.day===day));
  const science=["Science","Alt. Science Options"].includes(r.subject);
  if(grade>=1&&grade<=8&&science)continue;
  const labs=science&&/\blabs?\b/i.test(r.title)&&new Set(entries.map(e=>e.minutes)).size>1;
  if(everyDay||labs||(isWriting(r)&&entries.length>=5)||(isMath(r)&&days.every(d=>mathDays.has(d))))daily.add(key);
 }
 const separateEnglish=grade>=4&&morning.filter(r=>r.subject==="English"&&!daily.has(subjectKey(r))).length>=4&&morning.filter(r=>r.subject==="Literature"&&!daily.has(subjectKey(r))).length>=2;
 const groups=new Map(defs.map(([id,title,color])=>[id,{id,title,color,rows:[]}]));
 for(const r of ordered){
  const id=afternoonWork(r)?"afternoon":daily.has(subjectKey(r))?"daily":morningGroup(r,grade,separateEnglish);
  groups.get(id).rows.push(r);
 }
 for(const [id,g] of groups)if(!g.rows.length)groups.delete(id);
 mergeGroups(groups,grade);
 // Assign ownership across the complete week before displaying a period.
 return [...groups.values()].map(({id,title,color,rows:groupRows})=>{
  const activities=new Map();
  for(const row of groupRows){
   if(!shown.includes(row.period))continue;
   const key=activityKey(row);
   if(!activities.has(key))activities.set(key,{id:row.id,row,entries:[]});
   activities.get(key).entries.push(row);
  }
  return {id,title,color,colorMode:id==="daily"?"full":"header",activities:[...activities.values()].sort((a,b)=>seriesOrder(a.row,id)-seriesOrder(b.row,id)||a.row.title.localeCompare(b.row.title)||a.row.minutes-b.row.minutes||inReadingOrder(a.row,b.row))};
 }).filter(g=>g.activities.length);
}
// Choose a balanced two- or three-column partition without breaking a loop or
// changing its internal order. Keep the initial subject groups at column tops.
export function planSampleLoopColumns(groups,columnCount=2){
 const count=Math.min(groups.length,columnCount===3?3:2);
 if(count<2)return [groups];
 const weight=g=>3+g.activities.reduce((n,a)=>n+1+(a.row.title.length>48?0.6:0)+(a.row.note?1:0)+(a.entries.length>6?0.5:0),0);
 let best=null;
 for(let mask=0;mask<count**(groups.length-count);mask++){
  const cols=groups.slice(0,count).map(g=>[g]);
  let assignment=mask;
  groups.slice(count).forEach(g=>{cols[assignment%count].push(g);assignment=Math.floor(assignment/count);});
  const heights=cols.map(col=>col.reduce((n,g)=>n+weight(g),0));
  const score=Math.max(...heights)-Math.min(...heights);
  if(!best||score<best.score)best={cols,score};
 }
 return best.cols;
}
// Full-width work panels split only between distinct series so regular and
// longer sessions remain adjacent even when the panel is split into columns.
export function planSampleLoopActivities(activities,wide,groupId,columnCount=2){
 if(!wide||activities.length<2)return [activities];
 if(columnCount===3&&activities.length>=3){
  // Split only at series boundaries. Prefer intact afternoon families when
  // similarly balanced choices exist, and keep the reading order intact.
  const cuts=activities.map((a,i)=>i>0&&subjectKey(activities[i-1].row)!==subjectKey(a.row)?i:0).filter(Boolean);
  const weight=col=>col.reduce((n,a)=>n+1+(a.row.title.length>48?0.5:0)+(a.row.note?1:0),0);
  let best=null;
  for(const i of cuts)for(const j of cuts.filter(j=>j>i)){
   const cols=[activities.slice(0,i),activities.slice(i,j),activities.slice(j)];
   const heights=cols.map(weight),breaks=groupId==="afternoon"?[i,j].filter(k=>afternoonFamily(activities[k-1].row)===afternoonFamily(activities[k].row)).length:0;
   const score=Math.max(...heights)+breaks*.35+(Math.max(...heights)-Math.min(...heights))*.05;
   if(!best||score<best.score)best={cols,score};
  }
  if(best)return best.cols;
 }
 if(groupId==="afternoon"){
  const families=[...new Set(activities.map(a=>afternoonFamily(a.row)))].sort((a,b)=>a-b).map(f=>activities.filter(a=>afternoonFamily(a.row)===f));
  if(families.length>1){
   // Partition complete related families into two visually balanced columns.
   const weight=col=>col.reduce((n,a)=>n+1+(a.row.title.length>48?0.5:0)+(a.row.note?1:0),0);
   let best=null;
   for(let mask=0;mask<2**(families.length-1)-1;mask++){
    const cols=[[...families[0]],[]];
    families.slice(1).forEach((family,i)=>cols[(mask>>i)&1?0:1].push(...family));
    const score=Math.abs(weight(cols[0])-weight(cols[1]));
    if(!best||score<best.score)best={cols,score};
   }
   if(best)return best.cols;
  }
 }
 let cut=0,difference=Infinity;
 for(let i=1;i<activities.length;i++){
  if(subjectKey(activities[i-1].row)===subjectKey(activities[i].row))continue;
  const delta=Math.abs(activities.length-2*i);
  if(delta<difference){cut=i;difference=delta;}
 }
 return cut?[activities.slice(0,cut),activities.slice(cut)]:[activities];
}
