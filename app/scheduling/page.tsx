"use client";
import {useMemo,useState,useRef,useEffect,type DragEvent,type CSSProperties,type ReactNode,type MouseEvent} from "react";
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
 const [overviewOnly,setOverviewOnly]=useState(false);
 const [density,setDensity]=useState<"Compact"|"Comfortable">("Compact");
 const [weeklyLayout,setWeeklyLayout]=useState<"Compare"|"Expanded">("Compare");
 const [loopOrientation,setLoopOrientation]=useState<"Student"|"Loop">("Student");
 const [agendaOrientation,setAgendaOrientation]=useState<"Student"|"Day">("Day");
 const [dropTarget,setDropTarget]=useState("");
 const [groupOpen,setGroupOpen]=useState<string[]>([]);
 const [menuPosition,setMenuPosition]=useState({top:0,left:0});
 const menuRef=useRef<HTMLDivElement|null>(null);
 useEffect(()=>{if(!editing)return;const close=(e:PointerEvent)=>{if(!menuRef.current?.contains(e.target as Node)&&!(e.target as Element)?.closest?.(".sc-more"))setEditing(null);};const key=(e:KeyboardEvent)=>{if(e.key==="Escape")setEditing(null);};const scroll=()=>setEditing(null);document.addEventListener("pointerdown",close);document.addEventListener("keydown",key);window.addEventListener("resize",scroll);window.addEventListener("scroll",scroll,true);return()=>{document.removeEventListener("pointerdown",close);document.removeEventListener("keydown",key);window.removeEventListener("resize",scroll);window.removeEventListener("scroll",scroll,true);};},[editing]);
 const drag=useRef<{kind:"weekday"|"loop"|"activity";id:string}|null>(null);
 const [dragging,setDragging]=useState(false);
 const [expanded,setExpanded]=useState<string[]>([]);
 const shownStudents=plan.students.filter(s=>!student||s.id===student);
 const visible=activities.filter(a=>!student||a.studentId===student);
 const inDesk=visible.filter(a=>(a.title+" "+a.subject+" "+a.studentName).toLowerCase().includes(search.toLowerCase()));
 const deskGroups=new Map<string,Activity[]>();
 for(const a of inDesk){const group=deskGroups.get(a.identity)??[];group.push(a);deskGroups.set(a.identity,group);}
 const canDay=(studentId:string)=>{const item=drag.current;if(!item||item.kind==="loop")return false;const key=item.kind==="activity"?item.id:state.weekday.find(p=>p.id===item.id)?.key;return !!key&&studentForKey(key)===studentId;};
 const canLoop=(studentId?:string)=>{const item=drag.current;if(!item||item.kind==="weekday")return false;const key=item.kind==="activity"?item.id:state.entries.find(p=>p.id===item.id)?.key;return !!key&&(!studentId||studentForKey(key)===studentId);};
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
  drag.current={kind,id};setEditing(null);setDragging(true);e.dataTransfer.effectAllowed=kind==="activity"?"copy":"move";e.dataTransfer.setData("text/plain",id);
 }
 function endDrag(){drag.current=null;setDragging(false);setDropTarget("");}
 function targetOver(e:DragEvent,target:string,valid:boolean){if(!valid){e.stopPropagation();e.dataTransfer.dropEffect="none";setDropTarget("");return;}e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect=drag.current?.kind==="activity"?"copy":"move";setDropTarget(target);}
 function showMenu(e:MouseEvent<HTMLButtonElement>,id:string){if(editing===id){setEditing(null);return;}const r=e.currentTarget.getBoundingClientRect();setMenuPosition({left:Math.max(8,Math.min(window.innerWidth-230,r.right-220)),top:Math.max(8,Math.min(window.innerHeight-240,r.bottom+4))});setEditing(id);}
 function menu(children:ReactNode){return <div ref={menuRef} className="sc-popover" style={{top:menuPosition.top,left:menuPosition.left}}>{children}</div>;}
 function slot(target:string,valid:boolean,onDrop:(e:DragEvent)=>void){return <div aria-hidden="true" className={"sc-drop-slot"+(dragging&&valid?" sc-slot-ready":"")+(dropTarget===target&&valid?" sc-slot-active":"")} onDragOver={e=>targetOver(e,target,valid)} onDragLeave={()=>setDropTarget(v=>v===target?"":v)} onDrop={onDrop}/>;}
 function dropDay(e:DragEvent,d:string,section:string,studentId:string,beforeId?:string){
  const item=drag.current;if(!item||!canDay(studentId))return;
  e.preventDefault();e.stopPropagation();
  if(item.kind==="weekday")setState(s=>dropWeekday(s,item.id,d,section,studentId,beforeId));
  else if(studentForKey(item.id)===studentId){const newId=id();setState(s=>{const next=addWeekday(s,newId,item.id,d,section);return dropWeekday(next,newId,d,section,studentId,beforeId);});}
  endDrag();
 }
 function dropLoop(e:DragEvent,loopId:string,beforeId?:string,studentId?:string){
  const item=drag.current;if(!item||!canLoop(studentId))return;
  e.preventDefault();e.stopPropagation();
  if(item.kind==="loop")setState(s=>moveLoopEntry(s,item.id,loopId,beforeId));
  else {const newId=id();setState(s=>moveLoopEntry(addLoopEntry(s,newId,item.id,loopId),newId,loopId,beforeId));}
  endDrag();
 }
 function tint(key:string){return {"--sc-subject":subjectColor(lookup.get(key)?.a.subject)} as CSSProperties;}
 function weekdayCard(p:WeekdayPlacement,studentId:string){
  const open=editing===p.id;
  return <article className={"sc-tile"+(dropTarget==="w:"+p.id||dropTarget==="l:"+p.id?" sc-card-target":"")} style={tint(p.key)} key={p.id} draggable={!open} onDragStart={e=>startDrag(e,"weekday",p.id)} onDragEnd={endDrag} onDragOver={e=>targetOver(e,"w:"+p.id,canDay(studentId))} onDrop={e=>dropDay(e,p.day,p.section,studentId,p.id)}>
   <div className="sc-tile-top"><span className="sc-grip" title="Drag to move" aria-hidden="true">⠿</span><strong>{titleFor(p.key)}</strong><button className="sc-more" type="button" aria-label={"Edit "+titleFor(p.key)} aria-expanded={open} onClick={e=>showMenu(e,p.id)}>⋯</button><button className="sc-remove" type="button" aria-label={"Remove "+titleFor(p.key)} onClick={()=>{setState(s=>removeWeekday(s,p.id));setEditing(null);}}>×</button></div>
   <small>{duration(p.key)} min</small>
   {open&&menu(<div className="sc-tile-actions">
    <select aria-label={"Day for "+titleFor(p.key)} value={p.day} onChange={e=>{const d=e.target.value;setState(s=>moveWeekday(s,p.id,d,p.section));setEditing(null);}}>{weekdays.map(d=><option key={d}>{d}</option>)}</select>
    <button type="button" onClick={()=>{setState(s=>moveWeekday(s,p.id,p.day,p.section==="Morning"?"Afternoon":"Morning"));setEditing(null);}}>Move to {p.section==="Morning"?"afternoon":"morning"}</button>
    <button type="button" aria-label="Move earlier" onClick={()=>setState(s=>reorderWeekday(s,p.id,-1))}>↑</button>
    <button type="button" aria-label="Move later" onClick={()=>setState(s=>reorderWeekday(s,p.id,1))}>↓</button>
    <button type="button" onClick={()=>{setState(s=>removeWeekday(s,p.id));setEditing(null);}}>Remove</button>
   </div>)}
  </article>;
 }
 function loopCard(p:LoopEntry,i:number,studentId?:string){
  const open=editing===p.id;
  return <article className={"sc-tile"+(dropTarget==="l:"+p.id?" sc-card-target":"")} style={tint(p.key)} key={p.id} draggable={!open} onDragStart={e=>startDrag(e,"loop",p.id)} onDragEnd={endDrag} onDragOver={e=>targetOver(e,"l:"+p.id,canLoop(studentId))} onDrop={e=>dropLoop(e,p.loopId,p.id,studentId)}>
  <div className="sc-tile-top"><span className="sc-grip" title="Drag to move" aria-hidden="true">⠿</span><strong>{i+1}. {titleFor(p.key)}</strong><button className="sc-more" type="button" aria-label={"Edit "+titleFor(p.key)} aria-expanded={open} onClick={e=>showMenu(e,p.id)}>⋯</button><button className="sc-remove" type="button" aria-label={"Remove "+titleFor(p.key)} onClick={()=>{setState(s=>removeLoopEntry(s,p.id));setEditing(null);}}>×</button></div><small>{!studentId&&lookup.get(p.key)?.a.studentName?lookup.get(p.key)?.a.studentName+" · ":""}{duration(p.key)} min</small>
  {open&&menu(<div className="sc-tile-actions"><select aria-label="Move to group" value={p.loopId} onChange={e=>{const target=e.target.value;setState(s=>moveLoopEntry(s,p.id,target));setEditing(null);}}><option value={dailyWorkId}>Daily work</option>{state.loops.map(l=><option key={l.id} value={l.id}>{l.title}</option>)}</select>
   <button type="button" aria-label="Move earlier in loop" onClick={()=>setState(s=>reorderLoop(s,p.id,-1,studentId))}>↑</button>
   <button type="button" aria-label="Move later in loop" onClick={()=>setState(s=>reorderLoop(s,p.id,1,studentId))}>↓</button>
   <button type="button" onClick={()=>{setState(s=>removeLoopEntry(s,p.id));setEditing(null);}}>Remove</button>
  </div>)}</article>;
 }
 function daySection(d:string,section:string,studentId:string){
  const rows=dayRows(state,d,section,studentId),valid=canDay(studentId),target=d+":"+section+":"+studentId;
  return <div className={"sc-day-zone"+(dragging&&valid?" sc-valid-zone":"")+(dropTarget===target?" sc-zone-target":"")} key={target} onDragOver={e=>targetOver(e,target,valid)} onDrop={e=>dropDay(e,d,section,studentId)}>
   <small>{rows.reduce((n,p)=>n+duration(p.key),0)} min</small>
   {rows.map(p=><div key={p.id}>{slot("before:"+p.id,valid,e=>dropDay(e,d,section,studentId,p.id))}{weekdayCard(p,studentId)}</div>)}
   {slot("end:"+target,valid,e=>dropDay(e,d,section,studentId))}
   {!rows.length&&<p className="sc-empty">{dragging&&valid?"Drop activity here":"—"}</p>}
  </div>;
 }
 function weekTotals(){return <div className="sc-totals-scroll"><table className="sc-totals"><caption>Week at a glance · minutes per student</caption><thead><tr><th scope="col">Student</th>{weekdays.map(d=><th scope="col" key={d}>{d.slice(0,3)}</th>)}</tr></thead><tbody>{shownStudents.map(s=><tr key={s.id}><th scope="row">{s.displayName}</th>{weekdays.map(d=>{const morning=dayRows(state,d,"Morning",s.id).reduce((n,p)=>n+duration(p.key),0),afternoon=dayRows(state,d,"Afternoon",s.id).reduce((n,p)=>n+duration(p.key),0);return <td key={d}><button type="button" title="Open this day" onClick={()=>{setStudent(s.id);jumpToDay(d);}}>{morning+afternoon}<small>{morning} / {afternoon}</small></button></td>;})}</tr>)}</tbody></table></div>;}
 function jumpToDay(d:string){setDay(d);setView("Daily");}
 function dragDestinations(){
  if(!dragging||!drag.current)return null;
  const item=drag.current;
  const key=item.kind==="activity"?item.id:item.kind==="weekday"?state.weekday.find(p=>p.id===item.id)?.key:state.entries.find(p=>p.id===item.id)?.key;
  const sid=key?studentForKey(key):null;
  if(!sid)return null;
  const targets=view==="Loop"?[{id:dailyWorkId,title:"Daily work"},...state.loops]:[];
  return <div className="sc-destinations" aria-label="Quick drop destinations"><strong>Drop at end of</strong>{view==="Loop"?targets.map(t=><div key={t.id} className={dropTarget==="jump:"+t.id?"sc-destination sc-zone-target":"sc-destination"} onDragOver={e=>targetOver(e,"jump:"+t.id,canLoop(sid))} onDrop={e=>dropLoop(e,t.id,undefined,sid)}>{t.title}</div>):weekdays.map(d=><div className="sc-destination-day" key={d}><span>{d.slice(0,3)}</span>{sections.map(section=><div key={section} className={dropTarget==="jump:"+d+section?"sc-destination sc-zone-target":"sc-destination"} onDragOver={e=>targetOver(e,"jump:"+d+section,canDay(sid))} onDrop={e=>dropDay(e,d,section,sid)}>{section==="Morning"?"AM":"PM"}</div>)}</div>)}</div>;
 }
 function comparison(){
  const cols=orientation==="Student"?weekdays:shownStudents.map(s=>s.id);
  const lanes=orientation==="Student"?shownStudents.map(s=>({key:s.id,title:s.displayName})):weekdays.map(d=>({key:d,title:d}));
  return <div className="sc-comparison-scroll"><div className="sc-comparison" style={{gridTemplateColumns:"minmax(88px,105px) repeat("+Math.max(1,cols.length)+",minmax(135px,1fr))"}}>
   <div className="sc-compare-head">{orientation==="Student"?"Student":"Day"}</div>{cols.map(c=><div className="sc-compare-head" key={c}>{orientation==="Student"?c:shownStudents.find(s=>s.id===c)?.displayName}</div>)}
   {lanes.map(l=><div className="sc-compare-lane" key={l.key}><div className="sc-lane-label"><strong>{l.title}</strong></div>{cols.map(c=>{const d=orientation==="Student"?c:l.key,sid=orientation==="Student"?l.key:c;return <div className="sc-compare-cell" key={c}>{sections.map(section=><div key={section}><div className="sc-mini-section">{section==="Morning"?"Morning":"Afternoon"}</div>{daySection(d,section,sid)}</div>)}</div>;})}</div>)}
  </div></div>;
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
 function loopGroup(groupId:string,title:string,studentId?:string){
  const rows=loopRows(state,groupId).filter(p=>allowed(p.key)&&(!studentId||studentForKey(p.key)===studentId)),valid=canLoop(studentId),target="loop:"+groupId+":"+studentId;
  return <section className={"sc-list-section sc-loop-zone"+(dragging&&valid?" sc-valid-zone":"")+(dropTarget===target?" sc-zone-target":"")} key={target} onDragOver={e=>targetOver(e,target,valid)} onDrop={e=>dropLoop(e,groupId,undefined,studentId)}>
   <div className="sc-view-heading"><h3>{title}</h3><button type="button" aria-pressed={activeLoop===groupId} onClick={()=>setActiveLoop(groupId)}>{activeLoop===groupId?"Selected":"Select"}</button></div>
   <small>{rows.reduce((n,p)=>n+duration(p.key),0)} min {groupId===dailyWorkId?"per day":"per rotation"}</small>
   {rows.map((p,i)=><div key={p.id}>{slot("before:"+p.id,valid,e=>dropLoop(e,groupId,p.id,studentId))}{loopCard(p,i,studentId)}</div>)}
   {slot("end:"+target,valid,e=>dropLoop(e,groupId,undefined,studentId))}
   {!rows.length&&<p className="sc-empty">{dragging&&valid?"Drop activity here":"No activities yet"}</p>}
  </section>;
 }
 function agendaStudent(s:typeof shownStudents[number],d:string){
  return <section className="sc-agenda-student" key={s.id+":"+d}><h3>{agendaOrientation==="Day"?s.displayName:d}</h3>{sections.map(section=><div key={section}><h4>{section}</h4>{daySection(d,section,s.id)}</div>)}</section>;
 }
 return <div className={"sc-page"+(density==="Compact"?" sc-compact":"")+(dragging?" sc-dragging":"")}>
  <h1>Scheduling</h1>
  <p className="lead">Create a rhythm that works for your family.</p>
  <p className="sc-preview">Practice workspace · Changes are temporary and reset when you leave or refresh.</p>
  <div className="sc-toolbar">
   <div className="sc-tabs" role="group" aria-label="Scheduling view">{(["Weekly","Daily","Agenda","Loop"] as View[]).map(v=><button key={v} type="button" aria-pressed={view===v} onClick={()=>setView(v)}>{v}</button>)}</div>
   {view==="Weekly"&&<div className="sc-tabs" role="group" aria-label="Organize weekly schedule">{(["Student","Day"] as const).map(o=><button type="button" key={o} aria-pressed={orientation===o} onClick={()=>setOrientation(o)}>By {o.toLowerCase()}</button>)}</div>}
   {view==="Weekly"&&<div className="sc-tabs" role="group" aria-label="Weekly layout">{(["Compare","Expanded"] as const).map(v=><button key={v} type="button" aria-pressed={weeklyLayout===v} onClick={()=>setWeeklyLayout(v)}>{v}</button>)}</div>}
   {view==="Agenda"&&<div className="sc-tabs" role="group" aria-label="Agenda organization">{(["Student","Day"] as const).map(v=><button key={v} type="button" aria-pressed={agendaOrientation===v} onClick={()=>setAgendaOrientation(v)}>By {v.toLowerCase()}</button>)}</div>}
   {view==="Loop"&&<div className="sc-tabs" role="group" aria-label="Loop organization">{(["Student","Loop"] as const).map(v=><button key={v} type="button" aria-pressed={loopOrientation===v} onClick={()=>setLoopOrientation(v)}>By {v.toLowerCase()}</button>)}</div>}
   <button type="button" onClick={()=>setDensity(v=>v==="Compact"?"Comfortable":"Compact")}>{density==="Compact"?"Comfortable":"Compact"} cards</button>
   <label className="sc-filter">Student <select value={student} onChange={e=>setStudent(e.target.value)}><option value="">All students</option>{plan.students.map(s=><option key={s.id} value={s.id}>{s.displayName} · Grade {s.gradeLevel??"not set"}</option>)}</select></label>
   <button type="button" aria-expanded={desk} onClick={()=>setDesk(x=>!x)}>{desk?"Hide":"Show"} desk</button>
  </div>
  {issues.filter(i=>!student||i.studentId===student).map((i,n)=><p className="sc-preview" key={n}>{catalog.courses.find(c=>c.id===i.courseId)?.title??i.courseId}: {i.message}</p>)}
  <div className={"sc-layout"+(desk?"":" sc-no-desk")}>
  {desk&&<aside className="sc-desk" aria-label="Scheduling Desk">
   <h2>Scheduling Desk</h2><input type="search" aria-label="Find activities" placeholder="Find an activity…" value={search} onChange={e=>setSearch(e.target.value)}/>
   <small>{inDesk.length} activities</small>
   {!inDesk.length&&<p className="sc-empty">Assign courses or topics in My Plan to begin.</p>}
   {[...deskGroups.entries()].map(([identity,group])=>{const groupExpanded=groupOpen.includes(identity)||group.length===1;return <div className="sc-desk-group" key={identity}>{group.length>1&&<button className="sc-group-heading" type="button" aria-expanded={groupExpanded} onClick={()=>setGroupOpen(old=>groupExpanded?old.filter(x=>x!==identity):[...old,identity])}><strong>{group[0].title}</strong><small>{group.map(a=>a.studentName).join(" · ")}</small><span>{groupExpanded?"−":"+"}</span></button>}{groupExpanded&&group.map(a=>{
    const open=expanded.includes(a.key),selected=choices[a.key]??"";
    const rows=rowsFor(a);
    return <article className="sc-activity" key={a.key}>
     <button className="sc-activity-heading" type="button" aria-expanded={open} onClick={()=>setExpanded(all=>open?all.filter(k=>k!==a.key):[...all,a.key])}>
      <span><strong>{group.length>1?a.studentName:a.title}</strong><small>{group.length>1?a.subject:a.studentName+" · "+a.subject}</small></span><span>{open?"−":"+"}</span>
     </button>
     {a.method==="Choose one"&&<label className="sc-choice">Recommendation<select value={selected} onChange={e=>setChoices(c=>({...c,[a.key]:e.target.value}))}><option value="">Choose a recommendation…</option>{rows.map(r=><option key={r.id} value={r.id}>{r.gradeBand?"Grades "+r.gradeBand+" · ":""}{r.text}{a.recommendedIds.includes(r.id)?" · Recommended":""}</option>)}</select></label>}
     {rows.filter(r=>a.method!=="Choose one"||r.id===selected).map(r=>{
      const key=intentKey(a.key,r.id),intent=state.intentions[key],minutes=intent?.minutes??r.minutes,weekly=intent?.weekly??r.weekly;
      const section=intent?.section??(r.period==="_"?"Afternoon":"Morning");
      const count=(view==="Loop"?state.entries:state.weekday).filter(p=>p.key===key&&(view!=="Loop"||("loopId" in p&&p.loopId===activeLoop))).length;
      const ready=(a.status==="Ready"||a.status==="Choose recommendation"||a.status==="No applicable recommendation")&&minutes!==null&&minutes>0;
      return <div key={r.id} className="sc-recommendation" style={{"--sc-subject":subjectColor(a.subject)} as CSSProperties} >
       <div className="sc-summary" draggable={ready} onDragStart={e=>startDrag(e,"activity",key)} onDragEnd={endDrag}>{ready&&<span className="sc-grip" title="Drag activity" aria-hidden="true">⠿</span>}<span>{r.note|| (r===manual?"Your intention":"")}{r.note||r===manual?" · ":""}{weekly??"—"} × {minutes??"—"} min</span><small>{count}{view!=="Loop"&&weekly?"/"+weekly:""} placed</small></div>
       {open&&<div className="sc-intention"><small>{r.text} {a.recommendedIds.includes(r.id)&&a.method==="Choose one"?" · Recommended for grade":""}</small><small>{a.arrangement}{a.arrangementUnset?" (default)":""} · {a.status}</small>
       <div className="sc-fields">{(["weekly","minutes"] as const).map(field=><label key={field}>{field==="weekly"?"Times/week":"Minutes"}<input type="number" min="1" max={field==="weekly"?99:1440} value={intent?.[field]??r[field]??""} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>0&&n<=(field==="weekly"?99:1440))setState(s=>changeIntent(s,key,{[field]:n}));}}/></label>)}</div>
       <label>Placement suggestion<select value={section} onChange={e=>{const section=e.target.value;setState(s=>changeIntent(s,key,{section}));}}>{sections.map(s=><option key={s}>{s}</option>)}</select></label>
       <details><summary>Course connections</summary>{a.contexts.map((c,n)=><small key={n}>{catalog.courses.find(d=>d.id===c.courseId)?.title??a.title} · {c.arrangement}</small>)}</details></div>}
       {ready&&<div className="sc-quick">{view==="Loop"?<button type="button" disabled={!activeLoop} onClick={()=>add(key,r)}>+ {activeLoop===dailyWorkId?"Daily work":"Add to loop"}</button>:(view==="Daily"?[day]:weekdays).map(d=><button type="button" key={d} title={"Add to "+d} onClick={()=>add(key,r,d)}>+ {d.slice(0,3)}</button>)}</div>}
      </div>;
     })}
     {!rowsFor(a).length&&<small>{a.status}</small>}
    </article>;
   })}</div>;})}
  </aside>}
  <section className="sc-workspace">
   {dragDestinations()}
   {view==="Weekly"&&<><div className="sc-view-heading"><h2>Weekly rhythm</h2><button type="button" aria-pressed={overviewOnly} onClick={()=>setOverviewOnly(v=>!v)}>{overviewOnly?"Show activities":"Totals only"}</button></div>{weekTotals()}{!overviewOnly&&(weeklyLayout==="Compare"?comparison():orientation==="Student"?shownStudents.map(studentWeek):weekdays.map(dayBoard))}</>}
   {view==="Daily"&&<><div className="sc-view-heading"><h2>Daily rhythm</h2><select aria-label="View day" value={day} onChange={e=>setDay(e.target.value)}>{weekdays.map(d=><option key={d}>{d}</option>)}</select></div>{dayBoard(day)}</>}
   {view==="Agenda"&&<><h2>Weekly agenda</h2>{agendaOrientation==="Day"?weekdays.map(d=><section className="sc-agenda-group" key={d}><h3>{d}</h3><div className="sc-agenda-columns" style={{gridTemplateColumns:"repeat("+Math.max(1,shownStudents.length)+",minmax(150px,1fr))"}}>{shownStudents.map(s=>agendaStudent(s,d))}</div></section>):shownStudents.map(s=><section className="sc-agenda-group" key={s.id}><h3>{s.displayName}</h3>{weekdays.map(d=>agendaStudent(s,d))}</section>)}</>}
   {view==="Loop"&&<><h2>Daily work &amp; loops</h2><p className="sc-preview">Daily work repeats each school day. Loops rotate independently of weekday placement.</p>
    <form className="sc-loop-form" onSubmit={e=>{e.preventDefault();if(!loopName.trim())return;const loopId=id();setState(s=>addLoop(s,loopId,loopName));setActiveLoop(loopId);setLoopName("");}}><input aria-label="New loop name" placeholder="e.g. Fine Arts" value={loopName} onChange={e=>setLoopName(e.target.value)}/><button type="submit" disabled={!loopName.trim()}>Create loop</button></form>
    {loopOrientation==="Student"?shownStudents.map(s=><section className="sc-agenda-group" key={s.id}><h3>{s.displayName}</h3><div className="sc-loop-grid">{loopGroup(dailyWorkId,"Daily work",s.id)}{state.loops.map(l=>loopGroup(l.id,l.title,s.id))}</div></section>):[ {id:dailyWorkId,title:"Daily work"},...state.loops].map(l=><section className="sc-agenda-group" key={l.id}><h3>{l.title}</h3><div className="sc-loop-grid">{shownStudents.map(s=>loopGroup(l.id,s.displayName,s.id))}</div></section>)}
   </>}
  </section></div>
 </div>;
}
