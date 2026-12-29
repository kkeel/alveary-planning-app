export const weekdays=["Monday","Tuesday","Wednesday","Thursday","Friday"];
export const allDays=[...weekdays,"Saturday","Sunday"];
export const dailyWorkId="daily-work";
export const sections=["Morning","Afternoon"];
export const emptySchedule=()=>({intentions:{},weekday:[],loops:[],entries:[]});
export const intentKey=(activity,source)=>JSON.stringify([activity,source]);
export function changeIntent(state,key,patch){
 return {...state,intentions:{...state.intentions,[key]:{...state.intentions[key],...patch}}};
}
// A simple untouched default period is the natural destination for new
// lessons added through the other scheduling views. Once a family has more
// than one block or unassigned work, leave the choice to them.
function defaultBlockForDay(state,day,section){
 const active=(state.blocks??[]).filter(b=>b.section===section&&b.days.includes(day));
 const block=active.length===1&&active[0].id===(section==="Morning"?"default-morning":"default-afternoon")?active[0]:null;
 return block&&state.weekday.every(p=>p.day!==day||p.section!==section||p.blockId===block.id)?block.id:null;
}
export function addWeekday(state,id,key,day,section){
 if(!allDays.includes(day)||!sections.includes(section)||state.weekday.some(p=>p.id===id))return state;
 const blockId=defaultBlockForDay(state,day,section);
 return {...state,weekday:[...state.weekday,{id,key,day,section,...(blockId?{blockId}:{})}]};
}
export function moveWeekday(state,id,day,section){
 if(!allDays.includes(day)||!sections.includes(section))return state;
 const p=state.weekday.find(p=>p.id===id);
 if(!p||p.day===day&&p.section===section)return state;
 const blockId=defaultBlockForDay(state,day,section);
 return {...state,weekday:[...state.weekday.filter(p=>p.id!==id),{...p,day,section,...(blockId?{blockId}:{})}]};
}
export function removeWeekday(state,id){return {...state,weekday:state.weekday.filter(p=>p.id!==id)};}
export function reorderWeekday(state,id,delta){
 const i=state.weekday.findIndex(p=>p.id===id);
 if(i<0)return state;
 const p=state.weekday[i],peers=state.weekday.filter(x=>x.day===p.day&&x.section===p.section&&studentForKey(x.key)===studentForKey(p.key));
 const target=peers[peers.findIndex(x=>x.id===id)+delta];
 if(!target)return state;
 const j=state.weekday.indexOf(target),weekday=[...state.weekday];
 [weekday[i],weekday[j]]=[weekday[j],weekday[i]];
 return {...state,weekday};
}
export function loopAllows(state,loopId,studentId){return (loopId===dailyWorkId&&!state.hiddenDaily?.includes(studentId))||state.loops.some(l=>l.id===loopId&&(l.studentIds?l.studentIds.includes(studentId):!l.studentId||l.studentId===studentId));}
export function colorLoop(state,id,color){return {...state,loops:state.loops.map(l=>l.id===id?{...l,color}:l)};}
export function addLoop(state,id,title,studentId,color){
 if(!title.trim()||state.loops.some(l=>l.id===id))return state;
 return {...state,loops:[...state.loops,{id,title:title.trim(),...(studentId?{studentId}:{}),...(color?{color}:{})}]};
}
export function addScopedLoop(state,id,title,studentIds,color){
 const members=[...new Set(studentIds)].filter(Boolean);
 if(!members.length||!title.trim()||state.loops.some(l=>l.id===id))return state;
 if(members.length===1)return addLoop(state,id,title,members[0],color);
 return {...state,loops:[...state.loops,{id,title:title.trim(),studentIds:members,arrangement:"Separate",...(color?{color}:{})}]};
}
export function combinedLoopMembers(state,loopId){const loop=state.loops.find(l=>l.id===loopId);return loop?.arrangement==="Separate"?[]:loop?.studentIds??[];}
export function addCombinedLoop(state,id,title,studentIds,color){
 const members=[...new Set(studentIds)].filter(Boolean);
 if(members.length<2||!title.trim()||state.loops.some(l=>l.id===id))return state;
 return {...state,loops:[...state.loops,{id,title:title.trim(),studentIds:members,...(color?{color}:{})}]};
}
export function addLoopEntry(state,id,key,loopId){
 if(combinedLoopMembers(state,loopId).length)return state;
 if(!loopAllows(state,loopId,studentForKey(key))||state.entries.some(e=>e.id===id))return state;
 return {...state,entries:[...state.entries,{id,key,loopId}]};
}
export function removeLoopEntry(state,id){const entry=state.entries.find(e=>e.id===id);return entry?.sessionId?removeCombinedLoopSession(state,entry.loopId,entry.sessionId):{...state,entries:state.entries.filter(e=>e.id!==id)};}
export function reorderLoop(state,id,delta,studentId){
 const i=state.entries.findIndex(e=>e.id===id);
 if(i<0||state.entries[i].sessionId)return state;
 const peers=state.entries.filter(e=>e.loopId===state.entries[i].loopId&&(!studentId||studentForKey(e.key)===studentId));
 const target=peers[peers.findIndex(e=>e.id===id)+delta];
 if(!target)return state;
 const j=state.entries.indexOf(target),entries=[...state.entries];
 [entries[i],entries[j]]=[entries[j],entries[i]];
 return {...state,entries};
}
export function studentForKey(key){
 try {const [activity]=JSON.parse(key);return JSON.parse(activity)[1]??null;}catch{return null;}
}
export function dayRows(state,day,section,studentId){
 return state.weekday.filter(p=>p.day===day&&p.section===section&&(!studentId||studentForKey(p.key)===studentId));
}
// Moving within an organization retains entry identity. A target card means insert before it.
function insertBefore(rows,entry,beforeId){
 const remaining=rows.filter(p=>p.id!==entry.id);
 const index=remaining.findIndex(p=>p.id===beforeId);
 if(index<0)return [...remaining,entry];
 return [...remaining.slice(0,index),entry,...remaining.slice(index)];
}
export function dropWeekday(state,id,day,section,studentId,beforeId){
 const p=state.weekday.find(p=>p.id===id);
 if(!p||!allDays.includes(day)||!sections.includes(section)||studentForKey(p.key)!==studentId||beforeId===id)return state;
 const target=state.weekday.find(p=>p.id===beforeId);
 if(beforeId&&(!target||target.day!==day||target.section!==section||studentForKey(target.key)!==studentId))return state;
 return {...state,weekday:insertBefore(state.weekday,{...p,day,section},beforeId)};
}
export function moveLoopEntry(state,id,loopId,beforeId){
 const p=state.entries.find(e=>e.id===id);
 if(!p||p.sessionId||combinedLoopMembers(state,loopId).length||beforeId===id||!loopAllows(state,loopId,studentForKey(p.key)))return state;
 const target=state.entries.find(e=>e.id===beforeId);
 if(beforeId&&(!target||target.loopId!==loopId))return state;
 return {...state,entries:insertBefore(state.entries,{...p,loopId},beforeId)};
}
export function loopRows(state,loopId){return state.entries.filter(e=>e.loopId===loopId);}

/** Allocate occurrences independently of weekday placements. Unknown frequencies permit one at a time. */
export function remainingLoopInstances(state,key,target){
 return target==null?Infinity:Math.max(0,Math.floor(target)-state.entries.filter(e=>e.key===key).length);
}
export function allocateLoopInstances(state,id,key,loopId,target,beforeId){
 const remaining=remainingLoopInstances(state,key,target);
 const count=loopId===dailyWorkId&&Number.isFinite(remaining)?remaining:Math.min(1,remaining);
 if(combinedLoopMembers(state,loopId).length||!loopAllows(state,loopId,studentForKey(key)))return state;
 if(!beforeId){const matches=state.entries.filter(e=>e.key===key&&e.loopId===loopId);const last=matches[matches.length-1];if(last){const peers=state.entries.filter(e=>e.loopId===loopId&&studentForKey(e.key)===studentForKey(key));beforeId=peers[peers.findIndex(e=>e.id===last.id)+1]?.id;}}
 let next=state;
 for(let i=0;i<count;i++){const entryId=i===0?id:id+":"+i;next=addLoopEntry(next,entryId,key,loopId);if(beforeId)next=moveLoopEntry(next,entryId,loopId,beforeId);}
 return next;
}
/** Group adjacent identical occurrences only, preserving rotation sequence and individual IDs. */
export function groupLoopInstances(rows,splitKeys=[]){
 const groups=[];
 for(const row of rows){const last=groups[groups.length-1];if(!splitKeys.includes(row.key)&&last&&last[0].key===row.key&&last[0].loopId===row.loopId)last.push(row);else groups.push([row]);}
 return groups;
}
export function moveLoopInstances(state,ids,loopId,beforeId){
 if(ids.includes(beforeId))return state;
 return ids.reduce((next,id)=>moveLoopEntry(next,id,loopId,beforeId),state);
}

export function toggleDailyWork(state,studentId,enabled){return {...state,hiddenDaily:[...(state.hiddenDaily??[]).filter(x=>x!==studentId),...(!enabled?[studentId]:[])],entries:enabled?state.entries:state.entries.filter(e=>e.loopId!==dailyWorkId||studentForKey(e.key)!==studentId)};}

/** Intersection of resolved, selected recommendation candidates, never display titles.
 * Ambiguous matches for any participant are excluded rather than guessed. */
export function commonLoopOptions(state,loopId,studentIds,candidates){
 const members=[...new Set(studentIds)],roster=combinedLoopMembers(state,loopId);
 if(roster.length&&(roster.length!==members.length||roster.some(s=>!members.includes(s))))return [];
 if(members.length<2||members.some(s=>!loopAllows(state,loopId,s)))return [];
 const groups=new Map();
 for(const c of candidates){
  if(!members.includes(c.studentId)||studentForKey(c.key)!==c.studentId||!Number.isFinite(c.minutes)||c.minutes<=0||remainingLoopInstances(state,c.key,c.weekly)<=0)continue;
  const signature=JSON.stringify([c.identity,c.recommendationId,c.minutes]);
  const group=groups.get(signature)??new Map();
  const list=group.get(c.studentId)??[];list.push(c);group.set(c.studentId,list);groups.set(signature,group);
 }
 return [...groups.values()].filter(g=>members.every(s=>g.get(s)?.length===1)).map(g=>members.map(s=>g.get(s)[0]));
}
/** One shared session, one occurrence for each participating student. All or nothing.
 * The caller supplies the current resolved/selected candidate set, not a title match. */
export function addConnectedLoopSession(state,sessionId,loopId,studentIds,candidates,keys){
 if(!sessionId||loopId===dailyWorkId||state.entries.some(e=>e.sessionId===sessionId))return state;
 const match=commonLoopOptions(state,loopId,studentIds,candidates).find(group=>group.length===keys.length&&group.every(c=>keys.includes(c.key)));
 if(!match)return state;
 const entries=match.map((c,i)=>({id:sessionId+":"+i,key:c.key,loopId,sessionId}));
 if(entries.some(e=>state.entries.some(old=>old.id===e.id)))return state;
 return {...state,entries:[...state.entries,...entries]};
}
/** Disconnect without deleting or regenerating any occurrence. */
export function disconnectLoopSession(state,sessionId){
 if(state.entries.some(e=>e.sessionId===sessionId&&combinedLoopMembers(state,e.loopId).length))return state;
 return {...state,entries:state.entries.map(e=>{if(e.sessionId!==sessionId)return e;const {sessionId:_,...entry}=e;return entry;})};
}

// Authored teacher attention is distinct from the member's optional override.
export function recommendedGuidance(teacher){return ({"🅃":"Guided","⬔":"Partly Guided","☐":"Independent"})[teacher]??null;}
export function effectiveGuidance(intent,teacher){return intent?.guidance??recommendedGuidance(teacher);}

// One ordered row for each shared occurrence, in every projection.
export function combinedLoopSessions(state,loopId){
 const groups=new Map();
 for(const entry of loopRows(state,loopId)){if(!entry.sessionId)continue;const group=groups.get(entry.sessionId)??[];group.push(entry);groups.set(entry.sessionId,group);}
 return [...groups].map(([id,entries])=>({id,entries}));
}
export function moveCombinedLoopSession(state,loopId,sessionId,beforeId){
 const sessions=combinedLoopSessions(state,loopId),source=sessions.find(s=>s.id===sessionId);
 if(!source||sessionId===beforeId||(beforeId&&!sessions.some(s=>s.id===beforeId)))return state;
 const entries=state.entries.filter(e=>!source.entries.some(x=>x.id===e.id));
 const index=beforeId?entries.findIndex(e=>e.loopId===loopId&&e.sessionId===beforeId):-1;
 if(index<0)return {...state,entries:[...entries,...source.entries]};
 return {...state,entries:[...entries.slice(0,index),...source.entries,...entries.slice(index)]};
}
export function removeCombinedLoopSession(state,loopId,sessionId){
 return {...state,entries:state.entries.filter(e=>e.loopId!==loopId||e.sessionId!==sessionId)};
}

/** Reorder an entire board section without changing loop/student/entry identity. */
export function reorderLoopSections(ids,from,to,after=false){
 if(from===to||!ids.includes(from)||!ids.includes(to))return ids;
 const next=ids.filter(id=>id!==from),i=next.indexOf(to);
 next.splice(i+(after?1:0),0,from);return next;
}

/** Pack board sections into six tracks, with optional explicit row starts. */
export function packSectionRows(ids,widths,rowStarts,compact=false){
 const rows=[];let used=0;
 for(const id of ids){
  const width=compact?6:(widths[id]??6);
  if(!rows.length||rowStarts.includes(id)||used+width>6){rows.push([]);used=0;}
  rows[rows.length-1].push(id);used+=width;
 }
 return rows;
}
/** Insert into a visible row or create a new row. Never overfill a row or alter source data. */
export function moveSectionToRow(rows,widths,from,row,pos,newRow=false,compact=false){
 const origin=rows.findIndex(r=>r.includes(from));
 if(origin<0||row<0||row>(newRow?rows.length:rows.length-1))return rows;
 if(!newRow&&(compact||pos<0||pos>rows[row].length||rows[row].filter(id=>id!==from).reduce((n,id)=>n+(widths[id]??6),0)+(widths[from]??6)>6))return rows;
 const next=rows.map(r=>r.filter(id=>id!==from));
 if(newRow)next.splice(row,0,[from]);
 else next[row].splice(pos-(origin===row&&rows[row].indexOf(from)<pos?1:0),0,from);
 return next.filter(r=>r.length);
}

/** Layout-only rows of independent, ordered column stacks. Widths use six tracks. */
const validLayoutWidths=[2,3,4,6];
const equalColumnWidth=count=>count===3?2:count===2?3:6;
const cloneLayout=rows=>rows.map(row=>row.map(col=>({width:col.width,ids:[...col.ids]})));
const locateLayout=(rows,id)=>{for(let r=0;r<rows.length;r++)for(let c=0;c<rows[r].length;c++){const i=rows[r][c].ids.indexOf(id);if(i>=0)return {r,c,i};}return null;};
const cleanLayout=rows=>rows.map(row=>row.filter(col=>col.ids.length)).filter(row=>row.length);
const fillRow=row=>row.forEach(col=>{col.width=equalColumnWidth(row.length);});
export function reconcileColumnLayout(saved,ids,defaultColumns=1){
 const seen=new Set(),rows=[];
 for(const row of saved??[]){
  const next=[];
  for(const col of row){const members=col.ids.filter(id=>ids.includes(id)&&!seen.has(id)&&(seen.add(id),true));if(members.length)next.push({width:col.width,ids:members});}
  if(next.length){if(next.length!==row.length)fillRow(next);rows.push(next);}
 }
 const missing=ids.filter(id=>!seen.has(id));
 if(!saved?.length){for(let i=0;i<missing.length;i+=defaultColumns){const group=missing.slice(i,i+defaultColumns);rows.push(group.map(id=>({width:equalColumnWidth(group.length),ids:[id]})));}}
 else for(const id of missing)rows.push([{width:6,ids:[id]}]);
 return rows;
}
/** Default activity columns read top-to-bottom and stay independent. */
export function initialActivityLayout(ids,columns=2){
 if(!ids.length)return [];
 const count=Math.min(columns,ids.length),size=Math.ceil(ids.length/count);
 return [Array.from({length:count},(_,i)=>({width:equalColumnWidth(count),ids:ids.slice(i*size,(i+1)*size)})).filter(col=>col.ids.length)];
}
/** Keep customized columns while inserting new occurrences at their schedule position. */
export function reconcileActivityLayout(saved,ids,initial){
 if(!saved?.length)return initial;
 const next=reconcileColumnLayout(saved,ids,1),known=new Set(saved.flatMap(row=>row.flatMap(col=>col.ids)));
 // reconcileColumnLayout appends missing entries; relocate those alongside their nearest known neighbor.
 for(const id of ids.filter(x=>!known.has(x))){
  const index=ids.indexOf(id),after=ids.slice(index+1).find(x=>known.has(x)),before=ids.slice(0,index).reverse().find(x=>known.has(x)),anchor=after??before;
  if(!anchor)continue;
  const moved=moveColumnLayoutItem(next,id,{kind:"stack",anchor,after:!after});
  next.splice(0,next.length,...moved);known.add(id);
 }
 return next;
}
export function projectColumnLayout(rows,visible){
 const set=new Set(visible);
 return rows.map(row=>row.map(col=>({...col,ids:col.ids.filter(id=>set.has(id))})).filter(col=>col.ids.length)).filter(row=>row.length);
}
/** An anchor is an item ID, not a visual index, so hidden siblings remain intact. */
export function moveColumnLayoutItem(rows,from,target){
 if(from===target.anchor)return rows;
 const origin=locateLayout(rows,from),dest=locateLayout(rows,target.anchor);
 if(!origin||!dest)return rows;
 if(target.kind==="column"&&rows[dest.r].length-(origin.r===dest.r&&rows[origin.r][origin.c].ids.length===1?1:0)>=3)return rows;
 const next=cloneLayout(rows),sourceRow=next[origin.r],source=sourceRow[origin.c],destinationRow=next[dest.r],destination=destinationRow[dest.c];
 source.ids.splice(origin.i,1);
 if(!source.ids.length){sourceRow.splice(origin.c,1);if(sourceRow!==destinationRow||target.kind!=="column")fillRow(sourceRow);}
 if(target.kind==="stack"){
  const index=destination.ids.indexOf(target.anchor);
  destination.ids.splice(index+(target.after?1:0),0,from);
 }else if(target.kind==="row"){
  next.splice(next.indexOf(destinationRow)+(target.after?1:0),0,[{width:6,ids:[from]}]);
 }else{
  const index=destinationRow.indexOf(destination);
  const newCol={width:3,ids:[from]};
  destinationRow.splice(index+(target.after?1:0),0,newCol);
  if(destinationRow.length===2){
   const existing=destination.width;
   destination.width=existing===2||existing===4?existing:3;
   newCol.width=6-destination.width;
  }else fillRow(destinationRow);
 }
 const result=cleanLayout(next);
 return JSON.stringify(result)===JSON.stringify(rows)?rows:result;
}
export function resizeLayoutColumn(rows,id,width){
 if(!validLayoutWidths.includes(width))return rows;
 const at=locateLayout(rows,id);if(!at)return rows;
 const next=cloneLayout(rows),row=next[at.r],col=row[at.c];
 if(col.width===width)return rows;
 if(row.length===1){col.width=width;return next;}
 if(row.length===2&&width!==6){col.width=width;row[1-at.c].width=6-width;return next;}
 // A wide column cannot share a three-column row. Give it its own row,
 // keeping its entire stack and the other columns intact.
 row.splice(at.c,1);fillRow(row);col.width=width;
 next.splice(at.r+(at.c===0?0:1),0,[col]);
 return next;
}

/** Position the loop editor relative to the viewport rather than the document. */
export function fitLoopEditor(anchor,viewportWidth,viewportHeight,contentHeight){
 const margin=8,gap=4,width=Math.max(1,Math.min(250,viewportWidth-2*margin));
 const height=Math.min(Math.max(1,contentHeight),Math.max(1,viewportHeight-2*margin));
 const below=anchor.bottom+gap,above=anchor.top-gap-height;
 const top=below+height<=viewportHeight-margin?below:above>=margin?above:Math.max(margin,Math.min(below,viewportHeight-margin-height));
 return {width,left:Math.max(margin,Math.min(anchor.right-width,viewportWidth-margin-width)),top:Math.max(margin,top)};
}
