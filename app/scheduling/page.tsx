"use client";
import {useMemo,useState} from "react";
import {useCurriculum} from "../components/CurriculumProvider";
import {useDemoPlan} from "../components/DemoPlanContext";
import {resolveActivities} from "./activity-resolver.mjs";

const days=["Monday","Tuesday","Wednesday","Thursday","Friday"];
type Placement={id:number;activity:string;day:string;section:string;minutes:number;title:string;student:string};
export default function SchedulingPage(){
 const {courses:catalog}=useCurriculum(),plan=useDemoPlan();
 const {activities,issues}=useMemo(()=>resolveActivities(catalog,plan),[catalog,plan]);
 const [student,setStudent]=useState(""),[choices,setChoices]=useState<Record<string,string>>({}),[placements,setPlacements]=useState<Placement[]>([]);
 const visible=activities.filter(a=>!student||a.studentId===student);
 return <>
 <h1>Scheduling</h1>
 <p className="lead">Begin with the courses and topics in My Plan.</p>
 <div className="notice">Development preview. Recommendations come from your plan. Weekly placements on this page are temporary and disappear when you leave or refresh. No schedule changes are saved.</div>
 <label>Student <select value={student} onChange={e=>setStudent(e.target.value)}><option value="">All students</option>{plan.students.map(s=><option key={s.id} value={s.id}>{s.displayName} — Grade {s.gradeLevel??"not set"}</option>)}</select></label>
 <h2>Scheduling activities</h2>
 <p>{visible.length} student activities · {visible.filter(a=>a.status!=="Ready").length} to review</p>
 {!visible.length&&<p>Assign courses or topics to a student in My Plan to begin.</p>}
 {issues.filter(i=>!student||i.studentId===student).map((i,n)=><p key={n} role="status">{catalog.courses.find(c=>c.id===i.courseId)?.title??i.courseId}: {i.message}</p>)}
 <div style={{display:"grid",gap:12}}>
 {visible.map(a=><article key={a.key} style={{border:"1px solid #ddd",borderRadius:8,padding:12}}>
 <strong>{a.title}</strong> · {a.studentName}
 <p>{a.subject} · {a.arrangement}{a.arrangementUnset?" (not chosen)":""} · {a.status}</p>
 {a.status==="Choose recommendation"&&<label>Recommendation <select value={choices[a.key]??""} onChange={e=>setChoices(c=>({...c,[a.key]:e.target.value}))}><option value="">Choose…</option>{a.recommendations.map(r=><option key={r.id} value={r.id}>{r.text}</option>)}</select></label>}
 {a.recommendations.map(r=><div key={r.id} style={{marginTop:8}}>
 <span>{r.text||"No frequency or duration specified"}</span>
 {(a.status==="Ready"||(a.status==="Choose recommendation"&&choices[a.key]===r.id))&&r.minutes!=null&&<div style={{display:"flex",flexWrap:"wrap",gap:5,marginTop:5}}>
 {days.map(day=><button key={day} type="button" onClick={()=>setPlacements(p=>[...p,{id:Math.max(0,...p.map(x=>x.id))+1,activity:a.key,day,section:r.period==="_"?"Afternoon":"Morning",minutes:r.minutes!,title:a.title,student:a.studentName}])}>+ {day.slice(0,3)}</button>)}
 </div>}
 </div>)}
 <details><summary>Course connections</summary>{a.contexts.map((c,n)=><div key={n}>{catalog.courses.find(d=>d.id===c.courseId)?.title??a.title} · {c.arrangement}</div>)}</details>
 </article>)}
 </div>
 <h2>Weekly practice board</h2>
 <div style={{overflowX:"auto"}}><div style={{display:"grid",gridTemplateColumns:"repeat(5,minmax(150px,1fr))",gap:8}}>
 {days.map(day=><section key={day} style={{border:"1px solid #ddd",padding:8,borderRadius:8}}><h3>{day}</h3>
 {["Morning","Afternoon"].map(section=>{const rows=placements.filter(p=>p.day===day&&p.section===section&&(!student||visible.some(a=>a.key===p.activity)));return <div key={section}><h4>{section} · {rows.reduce((sum,p)=>sum+p.minutes,0)} min</h4>{rows.map(p=><div key={p.id} style={{border:"1px solid #ddd",padding:6,marginBottom:6}}><strong>{p.title}</strong><div>{p.student} · {p.minutes} min</div><button type="button" onClick={()=>setPlacements(all=>all.map(x=>x.id===p.id?{...x,section:section==="Morning"?"Afternoon":"Morning"}:x))}>Move to {section==="Morning"?"afternoon":"morning"}</button><button type="button" onClick={()=>setPlacements(all=>all.filter(x=>x.id!==p.id))}>Remove</button></div>)}</div>})}
 </section>)}
 </div></div>
 </>;
}
