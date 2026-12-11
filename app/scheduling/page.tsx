"use client";
import {useMemo,useState,useRef,useEffect,type DragEvent,type CSSProperties,type ReactNode,type MouseEvent} from "react";
import {useCurriculum} from "../components/CurriculumProvider";
import {useDemoPlan} from "../components/DemoPlanContext";
import {resolveActivities,type Activity} from "./activity-resolver.mjs";
import {weekdays,sections,dailyWorkId,studentForKey,dropWeekday,moveLoopEntry,emptySchedule,intentKey,changeIntent,addWeekday,moveWeekday,removeWeekday,reorderWeekday,addLoop,addLoopEntry,removeLoopEntry,reorderLoop,dayRows,loopRows,type WeekdayPlacement,type LoopEntry} from "./organization.mjs";
import {subjectColor} from "../courses/legacy-subject-colors.mjs";
import "./scheduling.css";

type View="Weekly"|"Daily"|"Loop";
type Row=Activity["recommendations"][number];
const manual:Row={id:"manual",text:"Set your own intention",weekly:null,minutes:null,weeklyPlus:false,minutesPlus:false,period:null,teacher:null,gradeBand:null,note:null};
const id=()=>crypto.randomUUID();

export default function SchedulingPage(){
 const {courses:catalog}=useCurriculum(),plan=useDemoPlan();
 const {activities,issues}=useMemo(()=>resolveActivities(catalog,plan),[catalog,plan]);
 const [view,setView]=useState<View>("Weekly"),[student,setStudent]=useState(""),[search,setSearch]=useState("");
 const [desk,setDesk]=useState(true),[choices,setChoices]=useState<Record<string,string>>({}),[state,setState]=useState(emptySchedule);
 const [loopName,setLoopName]=useState(""),[activeLoop,setActiveLoop]=useState(dailyWorkId);
 const [editing,setEditing]=useState<string|null>(null);
 const [showTotals,setShowTotals]=useState(false);
 const [quickLook,setQuickLook]=useState<{day:string;studentId:string}|null>(null);
 const [picker,setPicker]=useState<{day?:string;section?:string;loopId?:string;studentId:string}|null>(null);
 const [pickerSearch,setPickerSearch]=useState("");
 useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key==="Escape"){setPicker(null);setQuickLook(null);}};document.addEventListener("keydown",close);return()=>document.removeEventListener("keydown",close);},[]);
 const [density,setDensity]=useState<"Compact"|"Comfortable">("Compact");
 const [loopOrientation,setLoopOrientation]=useState<"Student"|"Loop">("Student");
 const [dropTarget,setDropTarget]=useState("");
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
   {!rows.length&&dragging&&valid&&<p className="sc-empty">Drop activity here</p>}
   <button type="button" className="sc-add-inline" onClick={()=>{setPickerSearch("");setPicker({day:d,section,studentId});}}>+ Add activity</button>
  </div>;
 }
 function weekTotals(){return <div className="sc-totals-scroll"><table className="sc-totals"><caption>Week at a glance · minutes per student</caption><thead><tr><th scope="col">Student</th>{weekdays.map(d=><th scope="col" key={d}>{d.slice(0,3)}</th>)}</tr></thead><tbody>{shownStudents.map(s=><tr key={s.id}><th scope="row">{s.displayName}</th>{weekdays.map(d=>{const morning=dayRows(state,d,"Morning",s.id).reduce((n,p)=>n+duration(p.key),0),afternoon=dayRows(state,d,"Afternoon",s.id).reduce((n,p)=>n+duration(p.key),0);return <td key={d}><button type="button" title="Quick look at this day" onClick={()=>{setQuickLook({day:d,studentId:s.id});}}>{morning+afternoon}<small>{morning} / {afternoon}</small></button></td>;})}</tr>)}</tbody></table></div>;}
 function jumpToDay(d:string){setView("Daily");requestAnimationFrame(()=>document.getElementById("sc-day-"+d)?.scrollIntoView({block:"start"}));}
 function dragDestinations(){
  if(!dragging||!drag.current||view!=="Daily")return null;
  const item=drag.current;
  const key=item.kind==="activity"?item.id:item.kind==="weekday"?state.weekday.find(p=>p.id===item.id)?.key:state.entries.find(p=>p.id===item.id)?.key;
  const sid=key?studentForKey(key):null;
  if(!sid)return null;
  const draggedTitle=key?titleFor(key):"Activity";
  return <div className="sc-destinations" aria-label="Quick drop destinations"><div className="sc-destination-label"><strong>Move {draggedTitle}</strong><small>{lookup.get(key??"")?.a.studentName} · Drop at end of a section</small></div>{weekdays.map(d=><div className="sc-destination-day" key={d}><strong>{d}</strong><div>{sections.map(section=><div key={section} className={dropTarget==="jump:"+d+section?"sc-destination sc-zone-target":"sc-destination"} onDragOver={e=>targetOver(e,"jump:"+d+section,canDay(sid))} onDragLeave={()=>setDropTarget(v=>v==="jump:"+d+section?"":v)} onDrop={e=>dropDay(e,d,section,sid)}>{section}</div>)}</div></div>)}</div>;
 }
 function addPickerActivity(a:Activity,r:Row){
  if(!picker||a.studentId!==picker.studentId)return;
  const key=intentKey(a.key,r.id),minutes=duration(key);
  if(minutes<=0)return;
  const newId=id();
  if(a.method==="Choose one")setChoices(c=>({...c,[a.key]:r.id}));
  if(picker.loopId){const loopId=picker.loopId;setState(s=>addLoopEntry(s,newId,key,loopId));}
  else if(picker.day&&picker.section){const d=picker.day,section=picker.section;setState(s=>addWeekday(s,newId,key,d,section));}
 }
 function activityPicker(){
  if(!picker)return null;
  const options=activities.filter(a=>a.studentId===picker.studentId&&(a.title+" "+a.subject).toLowerCase().includes(pickerSearch.toLowerCase()));
  return <div className="sc-modal-shade" onClick={()=>setPicker(null)}><section role="dialog" aria-modal="true" aria-label="Add activity" className="sc-picker" onClick={e=>e.stopPropagation()}>
   <div className="sc-view-heading"><h2>Add activity</h2><button type="button" aria-label="Close activity picker" onClick={()=>setPicker(null)}>×</button></div>
   <p className="sc-preview">{plan.students.find(s=>s.id===picker.studentId)?.displayName} · {picker.loopId?(picker.loopId===dailyWorkId?"Daily work":state.loops.find(l=>l.id===picker.loopId)?.title):picker.day+" · "+picker.section}</p>
   <input autoFocus type="search" placeholder="Find an activity…" aria-label="Search activities to add" value={pickerSearch} onChange={e=>setPickerSearch(e.target.value)}/>
   <div className="sc-picker-list">{options.map(a=><article key={a.key}><strong>{a.title}</strong>{rowsFor(a).map(r=>{const key=intentKey(a.key,r.id),minutes=duration(key),ready=["Ready","Choose recommendation","No applicable recommendation"].includes(a.status);return <div className="sc-picker-row" key={r.id}><span>{r.note||r.gradeBand||""} {r.weekly??"—"} × {minutes||"—"} min {a.method==="Choose one"&&a.recommendedIds.includes(r.id)?" · Recommended":""}</span>{ready&&<><label className="sc-picker-duration">Minutes<input type="number" min="1" max="1440" value={state.intentions[key]?.minutes??r.minutes??""} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>0&&n<=1440)setState(s=>changeIntent(s,key,{minutes:n}));}}/></label><button type="button" disabled={minutes<=0} onClick={()=>addPickerActivity(a,r)}>+ Add</button></>}{!ready&&<small>{a.status}</small>}</div>;})}</article>)}{!options.length&&<p>No matching activities.</p>}</div>
   <button type="button" onClick={()=>setPicker(null)}>Done</button>
  </section></div>;
 }
 function quickLookPanel(){
  if(!quickLook)return null;
  const d=quickLook.day;
  return <div className="sc-modal-shade" onClick={()=>setQuickLook(null)}><section role="dialog" aria-modal="true" aria-label="Compare students on a day" className="sc-quick-look" onClick={e=>e.stopPropagation()}>
   <div className="sc-view-heading"><h2>{d} · Quick look</h2><button type="button" aria-label="Close quick look" onClick={()=>setQuickLook(null)}>×</button></div>
   <div className="sc-loop-grid">{plan.students.map(s=><section className={"sc-quick-student"+(s.id===quickLook.studentId?" sc-quick-current":"")} key={s.id}><h3>{s.displayName}</h3>{sections.map(section=>{const rows=dayRows(state,d,section,s.id);return <div key={section}><h4>{section} · {rows.reduce((n,p)=>n+duration(p.key),0)} min</h4>{rows.map(p=><div key={p.id} className="sc-quick-row" style={tint(p.key)}>{titleFor(p.key)} <small>{duration(p.key)} min</small></div>)}</div>;})}</section>)}</div>
  </section></div>;
 }
 function studentWeek(s:typeof shownStudents[number]){
  return <section key={s.id} className="sc-student-week"><h3>{s.displayName}</h3><div className="sc-board-scroll"><div className="sc-board">
   {weekdays.map(d=><h3 key={d} className="sc-weekday-heading">{d}<button type="button" className="sc-look-button" aria-label={"Quick look at "+d+" for "+s.displayName} title="Compare students on this day" onClick={()=>setQuickLook({day:d,studentId:s.id})}>◫</button></h3>)}
   {weekdays.map(d=>daySection(d,"Morning",s.id))}
   <div className="sc-section-divider">Afternoon Work</div>
   {weekdays.map(d=>daySection(d,"Afternoon",s.id))}
  </div></div></section>;
 }
 function dayBoard(d:string){
  return <section key={d} id={"sc-day-"+d} className="sc-student-week"><h3>{d}</h3><div className="sc-board-scroll"><div className="sc-board sc-family-day" style={{gridTemplateColumns:"repeat("+Math.max(1,shownStudents.length)+", minmax(145px,1fr))",minWidth:Math.max(1,shownStudents.length)*150}}>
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
   {!rows.length&&dragging&&valid&&<p className="sc-empty">Drop activity here</p>}
   {studentId&&<button type="button" className="sc-add-inline" onClick={()=>{setPickerSearch("");setPicker({loopId:groupId,studentId});}}>+ Add activity</button>}
  </section>;
 }
 return <div className={"sc-page"+(density==="Compact"?" sc-compact":"")+(dragging?" sc-dragging":"")}>
  <h1>Scheduling</h1>
  <p className="lead">Create a rhythm that works for your family.</p>
  <p className="sc-preview">Practice workspace · Changes are temporary and reset when you leave or refresh.</p>
  <div className="sc-toolbar">
   <div className="sc-tabs" role="group" aria-label="Scheduling view">{(["Weekly","Daily","Loop"] as View[]).map(v=><button key={v} type="button" aria-pressed={view===v} onClick={()=>setView(v)}>{v}</button>)}</div>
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
   {[...deskGroups.entries()].map(([identity,group])=><div className="sc-desk-group" key={identity}>{group.length>1&&<div className="sc-shared-heading"><strong>{group[0].title}</strong><small>{group[0].subject}</small></div>}{group.map(a=>{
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
       {ready&&<div className="sc-quick">{view==="Loop"?<button type="button" disabled={!activeLoop} onClick={()=>add(key,r)}>+ {activeLoop===dailyWorkId?"Daily work":"Add to loop"}</button>:weekdays.map(d=><button type="button" key={d} title={"Add to "+d} onClick={()=>add(key,r,d)}>+ {d.slice(0,3)}</button>)}</div>}
      </div>;
     })}
     {!rowsFor(a).length&&<small>{a.status}</small>}
    </article>;
   })}</div>)}
  </aside>}
  <section className="sc-workspace">
   {dragDestinations()}
   {view==="Weekly"&&<><div className="sc-view-heading"><h2>Weekly rhythm</h2><button type="button" aria-expanded={showTotals} onClick={()=>setShowTotals(v=>!v)}>{showTotals?"Hide week totals":"Week at a glance"}</button></div>{showTotals&&weekTotals()}{shownStudents.map(studentWeek)}</>}
   {view==="Daily"&&<><h2>Daily rhythm</h2><nav className="sc-day-jump" aria-label="Jump to day">{weekdays.map(d=><button key={d} type="button" onClick={()=>jumpToDay(d)}>{d}</button>)}</nav>{weekdays.map(dayBoard)}</>}
   {view==="Loop"&&<><h2>Daily work &amp; loops</h2><p className="sc-preview">Daily work repeats each school day. Loops rotate independently of weekday placement.</p>
    <form className="sc-loop-form" onSubmit={e=>{e.preventDefault();if(!loopName.trim())return;const loopId=id();setState(s=>addLoop(s,loopId,loopName));setActiveLoop(loopId);setLoopName("");}}><input aria-label="New loop name" placeholder="e.g. Fine Arts" value={loopName} onChange={e=>setLoopName(e.target.value)}/><button type="submit" disabled={!loopName.trim()}>Create loop</button></form>
    {loopOrientation==="Student"?shownStudents.map(s=><section className="sc-agenda-group" key={s.id}><h3>{s.displayName}</h3><div className="sc-loop-grid">{loopGroup(dailyWorkId,"Daily work",s.id)}{state.loops.map(l=>loopGroup(l.id,l.title,s.id))}</div></section>):[ {id:dailyWorkId,title:"Daily work"},...state.loops].map(l=><section className="sc-agenda-group" key={l.id}><h3>{l.title}</h3><div className="sc-loop-grid">{shownStudents.map(s=>loopGroup(l.id,s.displayName,s.id))}</div></section>)}
   </>}
  </section></div>
  {activityPicker()}{quickLookPanel()}
 </div>;
}
