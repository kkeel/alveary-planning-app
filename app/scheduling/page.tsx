"use client";
import {useMemo,useState,useRef,type DragEvent,type CSSProperties} from "react";
import {useCurriculum} from "../components/CurriculumProvider";
import {useDemoPlan} from "../components/DemoPlanContext";
import {resolveActivities,type Activity} from "./activity-resolver.mjs";
import {weekdays,sections,dailyWorkId,studentForKey,dropWeekday,moveLoopEntry,emptySchedule,intentKey,changeIntent,addWeekday,moveWeekday,removeWeekday,reorderWeekday,addLoop,addLoopEntry,removeLoopEntry,reorderLoop,dayRows,loopRows,type WeekdayPlacement,type LoopEntry} from "./organization.mjs";
import {subjectColor} from "../courses/legacy-subject-colors.mjs";
import "./scheduling.css";

type View="Weekly"|"Daily"|"Agenda"|"Loop";
type Row=Activity["recommendations"][number];
const manual:Row={id:"manual",text:"Set your own intention",weekly:null,minutes:null,weeklyPlus:false,minutesPlus:false,period:null,teacher:null,gradeBand:null,note:null};
const id=()=>crypto.randomUUID();

export default function SchedulingPage(){
 const {courses:catalog}=useCurriculum(),plan=useDemoPlan();
 const {activities,issues}=useMemo(()=>resolveActivities(catalog,plan),[catalog,plan]);
 const [view,setView]=useState<View>("Weekly"),[student,setStudent]=useState(""),[search,setSearch]=useState(""),[day,setDay]=useState("Monday");
 const [desk,setDesk]=useState(true),[choices,setChoices]=useState<Record<string,string>>({}),[state,setState]=useState(emptySchedule);
 const [loopName,setLoopName]=useState(""),[activeLoop,setActiveLoop]=useState(dailyWorkId);
 const [orientation,setOrientation]=useState<"Student"|"Day">("Student");
 const [editing,setEditing]=useState<string|null>(null);
 const drag=useRef<{kind:"weekday"|"loop"|"activity";id:string}|null>(null);
 const [dragging,setDragging]=useState(false);
 const [expanded,setExpanded]=useState<string[]>([]);
 const shownStudents=plan.students.filter(s=>!student||s.id===student);
 const visible=activities.filter(a=>!student||a.studentId===student);
 const inDesk=visible.filter(a=>(a.title+" "+a.subject+" "+a.studentName).toLowerCase().includes(search.toLowerCase()));
 const rowsFor=(a:Activity):Row[]=>a.recommendations.length?a.recommendations:[manual];
 const lookup=new Map(activities.flatMap(a=>rowsFor(a).map(r=>[intentKey(a.key,r.id),{a,r}] as const)));
 const allowed=(key:string)=>!student||lookup.get(key)?.a.studentId===student;
 const duration=(key:string)=>state.intentions[key]?.minutes??lookup.get(key)?.r.minutes??0;
 const titleFor=(key:string)=>{const found=lookup.get(key);return found?found.a.title+(found.r.note?" — "+found.r.note:""):"Activity needs review";};
 const add=(key:string,r:Row,d?:string)=>{
  const section=state.intentions[key]?.section??(r.period==="_"?"Afternoon":"Morning");
  const newId=id();
  if(view==="Loop"){if(activeLoop)setState(s=>addLoopEntry(s,newId,key,activeLoop));}
  else if(d)setState(s=>addWeekday(s,newId,key,d,section));
 };
 function startDrag(e:DragEvent,kind:"weekday"|"loop"|"activity",id:string){
  drag.current={kind,id};setDragging(true);e.dataTransfer.effectAllowed=kind==="activity"?"copy":"move";e.dataTransfer.setData("text/plain",id);
 }
 function endDrag(){drag.current=null;setDragging(false);}
 function dropDay(e:DragEvent,d:string,section:string,studentId:string,beforeId?:string){
  const item=drag.current;if(!item||item.kind==="loop")return;
  e.preventDefault();e.stopPropagation();
  if(item.kind==="weekday")setState(s=>dropWeekday(s,item.id,d,section,studentId,beforeId));
  else if(studentForKey(item.id)===studentId){const newId=id();setState(s=>{const next=addWeekday(s,newId,item.id,d,section);return dropWeekday(next,newId,d,section,studentId,beforeId);});}
  endDrag();
 }
 function dropLoop(e:DragEvent,loopId:string,beforeId?:string){
  const item=drag.current;if(!item||item.kind==="weekday")return;
  e.preventDefault();e.stopPropagation();
  if(item.kind==="loop")setState(s=>moveLoopEntry(s,item.id,loopId,beforeId));
  else {const newId=id();setState(s=>moveLoopEntry(addLoopEntry(s,newId,item.id,loopId),newId,loopId,beforeId));}
  endDrag();
 }
 function tint(key:string){return {"--sc-subject":subjectColor(lookup.get(key)?.a.subject)} as CSSProperties;}
 function weekdayCard(p:WeekdayPlacement,studentId:string){
  const open=editing===p.id;
  return <article className="sc-tile" style={tint(p.key)} key={p.id} draggable={!open} onDragStart={e=>startDrag(e,"weekday",p.id)} onDragEnd={endDrag} onDragOver={e=>{if(drag.current?.kind!=="loop")e.preventDefault();}} onDrop={e=>dropDay(e,p.day,p.section,studentId,p.id)}>
   <div className="sc-tile-top"><strong>{titleFor(p.key)}</strong><button className="sc-more" type="button" aria-label={"Edit "+titleFor(p.key)} aria-expanded={open} onClick={()=>setEditing(open?null:p.id)}>⋯</button></div>
   <small>{duration(p.key)} min</small>
   {open&&<div className="sc-tile-actions">
    <select aria-label={"Day for "+titleFor(p.key)} value={p.day} onChange={e=>{const d=e.target.value;setState(s=>moveWeekday(s,p.id,d,p.section));setEditing(null);}}>{weekdays.map(d=><option key={d}>{d}</option>)}</select>
    <button type="button" onClick={()=>{setState(s=>moveWeekday(s,p.id,p.day,p.section==="Morning"?"Afternoon":"Morning"));setEditing(null);}}>Move to {p.section==="Morning"?"afternoon":"morning"}</button>
    <button type="button" aria-label="Move earlier" onClick={()=>setState(s=>reorderWeekday(s,p.id,-1))}>↑</button>
    <button type="button" aria-label="Move later" onClick={()=>setState(s=>reorderWeekday(s,p.id,1))}>↓</button>
    <button type="button" onClick={()=>{setState(s=>removeWeekday(s,p.id));setEditing(null);}}>Remove</button>
   </div>}
  </article>;
 }
 function loopCard(p:LoopEntry,i:number){
  const open=editing===p.id;
  return <article className="sc-tile" style={tint(p.key)} key={p.id} draggable={!open} onDragStart={e=>startDrag(e,"loop",p.id)} onDragEnd={endDrag} onDragOver={e=>{if(drag.current?.kind!=="weekday")e.preventDefault();}} onDrop={e=>dropLoop(e,p.loopId,p.id)}>
  <div className="sc-tile-top"><strong>{i+1}. {titleFor(p.key)}</strong><button className="sc-more" type="button" aria-label={"Edit "+titleFor(p.key)} aria-expanded={open} onClick={()=>setEditing(open?null:p.id)}>⋯</button></div><small>{lookup.get(p.key)?.a.studentName} · {duration(p.key)} min</small>
  {open&&<div className="sc-tile-actions"><select aria-label="Move to group" value={p.loopId} onChange={e=>{const target=e.target.value;setState(s=>moveLoopEntry(s,p.id,target));setEditing(null);}}><option value={dailyWorkId}>Daily work</option>{state.loops.map(l=><option key={l.id} value={l.id}>{l.title}</option>)}</select>
   <button type="button" aria-label="Move earlier in loop" onClick={()=>setState(s=>reorderLoop(s,p.id,-1))}>↑</button>
   <button type="button" aria-label="Move later in loop" onClick={()=>setState(s=>reorderLoop(s,p.id,1))}>↓</button>
   <button type="button" onClick={()=>{setState(s=>removeLoopEntry(s,p.id));setEditing(null);}}>Remove</button>
  </div>}</article>;
 }
 function daySection(d:string,section:string,studentId:string){
  const rows=dayRows(state,d,section,studentId);
  return <div className="sc-day-zone" key={d+"-"+section+"-"+studentId} onDragOver={e=>{if(drag.current?.kind!=="loop")e.preventDefault();}} onDrop={e=>dropDay(e,d,section,studentId)}><small>{rows.reduce((n,p)=>n+duration(p.key),0)} min</small>{rows.map(p=>weekdayCard(p,studentId))}{!rows.length&&<p className="sc-empty">{dragging?"Drop activity here":"—"}</p>}</div>;
 }
 function studentWeek(s:typeof shownStudents[number]){
  return <section key={s.id} className="sc-student-week"><h3>{s.displayName}</h3><div className="sc-board-scroll"><div className="sc-board">
   {weekdays.map(d=><h3 key={d}>{d}</h3>)}
   {weekdays.map(d=>daySection(d,"Morning",s.id))}
   <div className="sc-section-divider">Afternoon Work</div>
   {weekdays.map(d=>daySection(d,"Afternoon",s.id))}
  </div></div></section>;
 }
 function dayBoard(d:string){
  return <section key={d} className="sc-student-week"><h3>{d}</h3><div className="sc-board-scroll"><div className="sc-board sc-family-day" style={{gridTemplateColumns:"repeat("+Math.max(1,shownStudents.length)+", minmax(145px,1fr))",minWidth:Math.max(1,shownStudents.length)*150}}>
   {shownStudents.map(s=><h3 key={s.id}>{s.displayName}</h3>)}
   {shownStudents.map(s=>daySection(d,"Morning",s.id))}
   <div className="sc-section-divider">Afternoon Work</div>
   {shownStudents.map(s=>daySection(d,"Afternoon",s.id))}
  </div></div></section>;
 }
 function loopGroup(groupId:string,title:string){
  const rows=loopRows(state,groupId).filter(p=>allowed(p.key));
  return <section className="sc-list-section sc-loop-zone" key={groupId} onDragOver={e=>{if(drag.current?.kind!=="weekday")e.preventDefault();}} onDrop={e=>dropLoop(e,groupId)}>
   <div className="sc-view-heading"><h3>{title}</h3><button type="button" aria-pressed={activeLoop===groupId} onClick={()=>setActiveLoop(groupId)}>{activeLoop===groupId?"Selected for adding":"Select for adding"}</button></div>
   {shownStudents.map(s=><small key={s.id}>{s.displayName} · {rows.filter(p=>studentForKey(p.key)===s.id).reduce((n,p)=>n+duration(p.key),0)} min {groupId===dailyWorkId?"per day":"per rotation"}</small>)}
   {rows.map(loopCard)}{!rows.length&&<p className="sc-empty">Drop or add activities here.</p>}
  </section>;
 }
 return <div className="sc-page">
  <h1>Scheduling</h1>
  <p className="lead">Create a rhythm that works for your family.</p>
  <p className="sc-preview">Practice workspace · Changes are temporary and reset when you leave or refresh.</p>
  <div className="sc-toolbar">
   <div className="sc-tabs" role="group" aria-label="Scheduling view">{(["Weekly","Daily","Agenda","Loop"] as View[]).map(v=><button key={v} type="button" aria-pressed={view===v} onClick={()=>setView(v)}>{v}</button>)}</div>
   {view==="Weekly"&&<div className="sc-tabs" role="group" aria-label="Organize weekly schedule">{(["Student","Day"] as const).map(o=><button type="button" key={o} aria-pressed={orientation===o} onClick={()=>setOrientation(o)}>By {o.toLowerCase()}</button>)}</div>}
   <label className="sc-filter">Student <select value={student} onChange={e=>setStudent(e.target.value)}><option value="">All students</option>{plan.students.map(s=><option key={s.id} value={s.id}>{s.displayName} · Grade {s.gradeLevel??"not set"}</option>)}</select></label>
   <button type="button" aria-expanded={desk} onClick={()=>setDesk(x=>!x)}>{desk?"Hide":"Show"} desk</button>
  </div>
  {issues.filter(i=>!student||i.studentId===student).map((i,n)=><p className="sc-preview" key={n}>{catalog.courses.find(c=>c.id===i.courseId)?.title??i.courseId}: {i.message}</p>)}
  <div className={"sc-layout"+(desk?"":" sc-no-desk")}>
  {desk&&<aside className="sc-desk" aria-label="Scheduling Desk">
   <h2>Scheduling Desk</h2><input type="search" aria-label="Find activities" placeholder="Find an activity…" value={search} onChange={e=>setSearch(e.target.value)}/>
   <small>{inDesk.length} activities</small>
   {!inDesk.length&&<p className="sc-empty">Assign courses or topics in My Plan to begin.</p>}
   {inDesk.map(a=>{
    const open=expanded.includes(a.key),selected=choices[a.key]??"";
    const rows=rowsFor(a);
    return <article className="sc-activity" key={a.key}>
     <button className="sc-activity-heading" type="button" aria-expanded={open} onClick={()=>setExpanded(all=>open?all.filter(k=>k!==a.key):[...all,a.key])}>
      <span><strong>{a.title}</strong><small>{a.studentName} · {a.subject}</small></span><span>{open?"−":"+"}</span>
     </button>
     {a.method==="Choose one"&&<label className="sc-choice">Recommendation<select value={selected} onChange={e=>setChoices(c=>({...c,[a.key]:e.target.value}))}><option value="">Choose a recommendation…</option>{rows.map(r=><option key={r.id} value={r.id}>{r.gradeBand?"Grades "+r.gradeBand+" · ":""}{r.text}{a.recommendedIds.includes(r.id)?" · Recommended":""}</option>)}</select></label>}
     {rows.filter(r=>a.method!=="Choose one"||r.id===selected).map(r=>{
      const key=intentKey(a.key,r.id),intent=state.intentions[key],minutes=intent?.minutes??r.minutes,weekly=intent?.weekly??r.weekly;
      const section=intent?.section??(r.period==="_"?"Afternoon":"Morning");
      const count=(view==="Loop"?state.entries:state.weekday).filter(p=>p.key===key&&(view!=="Loop"||("loopId" in p&&p.loopId===activeLoop))).length;
      const ready=(a.status==="Ready"||a.status==="Choose recommendation"||a.status==="No applicable recommendation")&&minutes!==null&&minutes>0;
      return <div key={r.id} className="sc-recommendation" style={{"--sc-subject":subjectColor(a.subject)} as CSSProperties} draggable={ready&&!open} onDragStart={e=>startDrag(e,"activity",key)} onDragEnd={endDrag}>
       <div className="sc-summary"><span>{r.note|| (r===manual?"Your intention":"")}{r.note||r===manual?" · ":""}{weekly??"—"} × {minutes??"—"} min</span><small>{count}{view!=="Loop"&&weekly?"/"+weekly:""} placed</small></div>
       {open&&<div className="sc-intention"><small>{r.text} {a.recommendedIds.includes(r.id)&&a.method==="Choose one"?" · Recommended for grade":""}</small><small>{a.arrangement}{a.arrangementUnset?" (default)":""} · {a.status}</small>
       <div className="sc-fields">{(["weekly","minutes"] as const).map(field=><label key={field}>{field==="weekly"?"Times/week":"Minutes"}<input type="number" min="1" max={field==="weekly"?99:1440} value={intent?.[field]??r[field]??""} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>0&&n<=(field==="weekly"?99:1440))setState(s=>changeIntent(s,key,{[field]:n}));}}/></label>)}</div>
       <label>Placement suggestion<select value={section} onChange={e=>{const section=e.target.value;setState(s=>changeIntent(s,key,{section}));}}>{sections.map(s=><option key={s}>{s}</option>)}</select></label>
       <details><summary>Course connections</summary>{a.contexts.map((c,n)=><small key={n}>{catalog.courses.find(d=>d.id===c.courseId)?.title??a.title} · {c.arrangement}</small>)}</details></div>}
       {ready&&<div className="sc-quick">{view==="Loop"?<button type="button" disabled={!activeLoop} onClick={()=>add(key,r)}>+ {activeLoop===dailyWorkId?"Daily work":"Add to loop"}</button>:(view==="Daily"?[day]:weekdays).map(d=><button type="button" key={d} title={"Add to "+d} onClick={()=>add(key,r,d)}>+ {d.slice(0,3)}</button>)}</div>}
      </div>;
     })}
     {!rowsFor(a).length&&<small>{a.status}</small>}
    </article>;
   })}
  </aside>}
  <section className="sc-workspace">
   {view==="Weekly"&&<><h2>Weekly rhythm</h2>{orientation==="Student"?shownStudents.map(studentWeek):weekdays.map(dayBoard)}</>}
   {view==="Daily"&&<><div className="sc-view-heading"><h2>Daily rhythm</h2><select aria-label="View day" value={day} onChange={e=>setDay(e.target.value)}>{weekdays.map(d=><option key={d}>{d}</option>)}</select></div>{dayBoard(day)}</>}
   {view==="Agenda"&&<><h2>Weekly agenda</h2>{weekdays.map(d=><section className="sc-list-section" key={d}><h3>{d}</h3>{shownStudents.map(s=><div key={s.id}><h4>{s.displayName}</h4>{sections.map(section=><div key={section}><h4>{section}</h4>{daySection(d,section,s.id)}</div>)}</div>)}</section>)}</>}
   {view==="Loop"&&<><h2>Daily work &amp; loops</h2><p className="sc-preview">Daily work repeats each school day. Loops rotate independently of weekday placement.</p>
    <form className="sc-loop-form" onSubmit={e=>{e.preventDefault();if(!loopName.trim())return;const loopId=id();setState(s=>addLoop(s,loopId,loopName));setActiveLoop(loopId);setLoopName("");}}><input aria-label="New loop name" placeholder="e.g. Fine Arts" value={loopName} onChange={e=>setLoopName(e.target.value)}/><button type="submit" disabled={!loopName.trim()}>Create loop</button></form>
    {loopGroup(dailyWorkId,"Daily work")}
    {state.loops.map(l=>loopGroup(l.id,l.title))}
   </>}
  </section></div>
 </div>;
}
