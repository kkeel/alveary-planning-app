"use client";
import {useMemo,useState} from "react";
import {useCurriculum} from "../components/CurriculumProvider";
import {useDemoPlan} from "../components/DemoPlanContext";
import {resolveActivities,type Activity} from "./activity-resolver.mjs";
import {weekdays,sections,emptySchedule,intentKey,changeIntent,addWeekday,moveWeekday,removeWeekday,reorderWeekday,addLoop,addLoopEntry,removeLoopEntry,reorderLoop,dayRows,loopRows,type WeekdayPlacement,type LoopEntry} from "./organization.mjs";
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
 const [loopName,setLoopName]=useState(""),[activeLoop,setActiveLoop]=useState("");
 const [expanded,setExpanded]=useState<string[]>([]);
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
 function weekdayCard(p:WeekdayPlacement){
  return <article className="sc-tile" key={p.id}>
   <strong>{titleFor(p.key)}</strong><small>{lookup.get(p.key)?.a.studentName} · {duration(p.key)} min</small>
   <div className="sc-tile-actions">
    <select aria-label={"Day for "+titleFor(p.key)} value={p.day} onChange={e=>{const d=e.target.value;setState(s=>moveWeekday(s,p.id,d,p.section));}}>{weekdays.map(d=><option key={d}>{d}</option>)}</select>
    <button type="button" title="Move between morning and afternoon" onClick={()=>setState(s=>moveWeekday(s,p.id,p.day,p.section==="Morning"?"Afternoon":"Morning"))}>{p.section==="Morning"?"Afternoon":"Morning"}</button>
    <button type="button" aria-label="Move earlier" onClick={()=>setState(s=>reorderWeekday(s,p.id,-1))}>↑</button>
    <button type="button" aria-label="Move later" onClick={()=>setState(s=>reorderWeekday(s,p.id,1))}>↓</button>
    <button type="button" aria-label={"Remove "+titleFor(p.key)+" from weekday"} onClick={()=>setState(s=>removeWeekday(s,p.id))}>×</button>
   </div>
  </article>;
 }
 function loopCard(p:LoopEntry,i:number){
  return <article className="sc-tile" key={p.id}><strong>{i+1}. {titleFor(p.key)}</strong><small>{lookup.get(p.key)?.a.studentName} · {duration(p.key)} min</small><div className="sc-tile-actions">
   <button type="button" aria-label="Move earlier in loop" onClick={()=>setState(s=>reorderLoop(s,p.id,-1))}>↑</button>
   <button type="button" aria-label="Move later in loop" onClick={()=>setState(s=>reorderLoop(s,p.id,1))}>↓</button>
   <button type="button" aria-label={"Remove "+titleFor(p.key)+" from loop"} onClick={()=>setState(s=>removeLoopEntry(s,p.id))}>×</button>
  </div></article>;
 }
 function daySection(d:string,section:string){
  const rows=dayRows(state,d,section).filter(p=>allowed(p.key));
  return <div className="sc-day-zone" key={d+"-"+section}><small>{rows.reduce((n,p)=>n+duration(p.key),0)} min</small>{rows.map(weekdayCard)}{!rows.length&&<p className="sc-empty">No activities yet</p>}</div>;
 }
 return <div className="sc-page">
  <h1>Scheduling</h1>
  <p className="lead">Create a rhythm that works for your family.</p>
  <p className="sc-preview">Practice workspace · Changes are temporary and reset when you leave or refresh.</p>
  <div className="sc-toolbar">
   <div className="sc-tabs" role="group" aria-label="Scheduling view">{(["Weekly","Daily","Agenda","Loop"] as View[]).map(v=><button key={v} type="button" aria-pressed={view===v} onClick={()=>setView(v)}>{v}</button>)}</div>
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
      return <div key={r.id} className="sc-recommendation">
       <div className="sc-summary"><span>{r.note|| (r===manual?"Your intention":"")}{r.note||r===manual?" · ":""}{weekly??"—"} × {minutes??"—"} min</span><small>{count}{view!=="Loop"&&weekly?"/"+weekly:""} placed</small></div>
       {open&&<div className="sc-intention"><small>{r.text} {a.recommendedIds.includes(r.id)&&a.method==="Choose one"?" · Recommended for grade":""}</small><small>{a.arrangement}{a.arrangementUnset?" (default)":""} · {a.status}</small>
       <div className="sc-fields">{(["weekly","minutes"] as const).map(field=><label key={field}>{field==="weekly"?"Times/week":"Minutes"}<input type="number" min="1" max={field==="weekly"?99:1440} value={intent?.[field]??r[field]??""} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>0&&n<=(field==="weekly"?99:1440))setState(s=>changeIntent(s,key,{[field]:n}));}}/></label>)}</div>
       <label>Placement suggestion<select value={section} onChange={e=>{const section=e.target.value;setState(s=>changeIntent(s,key,{section}));}}>{sections.map(s=><option key={s}>{s}</option>)}</select></label>
       <details><summary>Course connections</summary>{a.contexts.map((c,n)=><small key={n}>{catalog.courses.find(d=>d.id===c.courseId)?.title??a.title} · {c.arrangement}</small>)}</details></div>}
       {ready&&<div className="sc-quick">{view==="Loop"?<button type="button" disabled={!activeLoop} onClick={()=>add(key,r)}>+ Add to loop</button>:(view==="Daily"?[day]:weekdays).map(d=><button type="button" key={d} title={"Add to "+d} onClick={()=>add(key,r,d)}>+ {d.slice(0,3)}</button>)}</div>}
      </div>;
     })}
     {!rowsFor(a).length&&<small>{a.status}</small>}
    </article>;
   })}
  </aside>}
  <main className="sc-workspace">
   {view==="Weekly"&&<><h2>Weekly rhythm</h2><div className="sc-board-scroll"><div className="sc-board">
    {weekdays.map(d=><h3 key={d}>{d}</h3>)}
    {weekdays.map(d=>daySection(d,"Morning"))}
    <div className="sc-section-divider">Afternoon Work</div>
    {weekdays.map(d=>daySection(d,"Afternoon"))}
   </div></div></>}
   {view==="Daily"&&<><div className="sc-view-heading"><h2>Daily rhythm</h2><select aria-label="View day" value={day} onChange={e=>setDay(e.target.value)}>{weekdays.map(d=><option key={d}>{d}</option>)}</select></div>{sections.map(section=><section key={section} className="sc-list-section"><h3>{section}</h3>{daySection(day,section)}</section>)}</>}
   {view==="Agenda"&&<><h2>Weekly agenda</h2>{weekdays.map(d=><section className="sc-list-section" key={d}><h3>{d}</h3>{sections.map(section=><div key={section}><h4>{section}</h4>{daySection(d,section)}</div>)}</section>)}</>}
   {view==="Loop"&&<><h2>Loops</h2><p className="sc-preview">Organize activities in a repeating sequence, independently of weekday placement.</p>
    <form className="sc-loop-form" onSubmit={e=>{e.preventDefault();if(!loopName.trim())return;const loopId=id();setState(s=>addLoop(s,loopId,loopName));setActiveLoop(loopId);setLoopName("");}}><input aria-label="New loop name" placeholder="e.g. Fine Arts" value={loopName} onChange={e=>setLoopName(e.target.value)}/><button type="submit" disabled={!loopName.trim()}>Create loop</button></form>
    {state.loops.length>0&&<label>Add activities to <select value={activeLoop} onChange={e=>setActiveLoop(e.target.value)}>{state.loops.map(l=><option key={l.id} value={l.id}>{l.title}</option>)}</select></label>}
    {state.loops.map(l=>{const rows=loopRows(state,l.id).filter(p=>allowed(p.key));return <section className="sc-list-section" key={l.id}><h3>{l.title}</h3><small>{rows.reduce((n,p)=>n+duration(p.key),0)} min per rotation</small>{rows.map(loopCard)}{!rows.length&&<p className="sc-empty">Add activities from the Scheduling Desk.</p>}</section>})}
   </>}
  </main></div>
 </div>;
}
