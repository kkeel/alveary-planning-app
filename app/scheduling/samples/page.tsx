"use client";
import {useEffect,useState,type CSSProperties} from "react";
import {ArrowLeft,ArrowRight,Check,Grid3X3,Sun,Sunset} from "lucide-react";
import {usePlannerAuth} from "../../components/PlannerAuthProvider";
import {ConnectingScreen} from "../../components/ConnectingScreen";
import {subjectColor} from "../../courses/legacy-subject-colors.mjs";
import "../scheduling.css";
import "../dashboard/dashboard.css";
import "./samples.css";

const days=["Monday","Tuesday","Wednesday","Thursday","Friday"] as const;
const periods=["Morning","Afternoon"] as const;
type Day=typeof days[number];type Period=typeof periods[number];
type Row={id:string;day:Day;period:Period;position:number;title:string;minutes:number;minutesPlus:boolean;guidance:"Guided"|"Partly Guided"|"Independent"|null;subject:string|null;note:string|null};
type Sample={id:string;grade:number;rotation:string;notes:string|null;rows:Row[]};
type View="grid"|"weekly"|"term";
const colors=["#596e5e","#bdc5bf","#adb58f","#dee1d2","#babbac"];
const time=(n:number)=>Math.floor(n/60)?Math.floor(n/60)+"h"+(n%60?" "+n%60+"m":""):n+"m";
const total=(rows:Row[])=>rows.reduce((n,r)=>n+r.minutes,0);
const lane=(s:Sample,d:Day,p:Period)=>s.rows.filter(r=>r.day===d&&r.period===p);
function valid(data:unknown):data is {year:string;revision:number;samples:Sample[]} {
 if(!data||typeof data!=="object")return false;
 const v=data as {year?:unknown;revision?:unknown;samples?:Sample[]};
 return v.year==="2027-28"&&Number.isSafeInteger(v.revision)&&Array.isArray(v.samples)&&v.samples.every(s=>s&&typeof s.id==="string"&&Number.isInteger(s.grade)&&s.grade>=1&&s.grade<=12&&typeof s.rotation==="string"&&Array.isArray(s.rows)&&s.rows.length>0&&s.rows.every(r=>r&&typeof r.id==="string"&&days.includes(r.day)&&periods.includes(r.period)&&Number.isInteger(r.position)&&typeof r.title==="string"&&Number.isFinite(r.minutes)&&r.minutes>0&&typeof r.minutesPlus==="boolean"&&[null,"Guided","Partly Guided","Independent"].includes(r.guidance)));
}
function Guidance({row}:{row:Row}){
 if(!row.guidance)return null;
 return <span className={"sc-guidance-glyph"+(row.guidance==="Guided"?" is-guided":row.guidance==="Partly Guided"?" is-partly":"")} role="img" aria-label={row.guidance} title={row.guidance}>{row.guidance==="Guided"?"T":""}</span>;
}
function Meta({rows,period}:{rows:Row[];period:Period}){
 const Icon=period==="Morning"?Sun:Sunset;
 return <div className="ss-period-meta"><Icon size={14} aria-hidden="true"/><span className="sr-only">{period}: </span><strong>{time(total(rows))}</strong></div>;
}
function Note({row}:{row:Row}){return row.note?<small className="ss-note">{row.note}</small>:null;}
function Tile({row}:{row:Row}){
 return <article className="sc-tile ss-tile" style={{"--sc-subject":row.subject?subjectColor(row.subject):"#596e5e"} as CSSProperties}>
  <div className="sc-tile-top"><strong>{row.title}</strong></div><div className="sc-card-footer"><span>{row.minutes}m{row.minutesPlus?"+":""}</span><Guidance row={row}/></div><Note row={row}/>
 </article>;
}
function ListRow({row,check=false}:{row:Row;check?:boolean}){
 return <div className={"ss-list-row"+(check?" ss-with-check":"")}>{check&&<span className="ss-check" aria-hidden="true"/>}<span className="ss-minutes">{row.minutes}m{row.minutesPlus?"+":""}</span><span className="ss-lesson">{row.title}<Note row={row}/></span><span className="ss-guidance"><Guidance row={row}/></span></div>;
}
function Weeks({labels=false}:{labels?:boolean}){
 return <div className="ss-week-groups" aria-hidden="true">{[0,1,2].map(g=><div className="ss-week-group" key={g}>{[1,2,3,4].map(w=><span key={w} className={labels?"ss-week-label":"ss-week-cell"}>{labels?<span>Week {g*4+w}</span>:<span className="ss-check"/>}</span>)}</div>)}</div>;
}
function Grid({sample,shown}:{sample:Sample;shown:readonly Period[]}){
 return <div className="sc-board-scroll ss-grid-scroll" role="region" aria-label="Weekly sample grid" tabIndex={0}><div className="sc-board ss-grid">
 {days.map(day=><div className="sc-column-heading" key={day}><div className="sc-column-title"><h3>{day}</h3></div></div>)}
 {shown.map(p=><div className="ss-grid-period" key={p}>{p==="Afternoon"&&shown.length===2&&<div className="sc-section-divider"><span>Afternoon Work</span></div>}{days.map(d=>{const rows=lane(sample,d,p);return <section className="sc-day-zone" key={d} aria-label={d+" "+p}><div className="sc-section-total"><span className="sr-only">{p}: </span><strong>{time(total(rows))}</strong></div>{rows.map(row=><Tile key={row.id} row={row}/>)}</section>})}</div>)}
 </div></div>;
}
function Checklist({sample,shown}:{sample:Sample;shown:readonly Period[]}){
 return <div className="ss-checklist">{days.map((d,i)=><section key={d} className={"ss-checklist-day"+(shown.length===1?" ss-single":"")}><header style={{background:colors[i],color:i===0?"#fbfbf9":"#262b26"}}><h3>{d}</h3></header>{shown.map(p=>{const rows=lane(sample,d,p);return <div key={p} className={"ss-list-period"+(p==="Afternoon"?" ss-afternoon":"")}><Meta rows={rows} period={p}/>{rows.map(r=><ListRow key={r.id} row={r} check/>)}</div>})}</section>)}</div>;
}
function Term({sample,shown}:{sample:Sample;shown:readonly Period[]}){
 return <div className="ss-term-scroll" role="region" aria-label="Twelve-week sample agenda" tabIndex={0}><div className="ss-term">{days.map(d=><section key={d} className="ss-term-day">
 <header className="ss-term-heading"><div><h3>{d}</h3><Meta rows={lane(sample,d,shown[0])} period={shown[0]}/></div><Weeks labels/></header>
 {shown.map((p,i)=><div key={p}>{i>0&&<div className="ss-term-divider">Afternoon Work <Meta rows={lane(sample,d,p)} period={p}/></div>}{lane(sample,d,p).map(r=><div className="ss-term-row" key={r.id}><ListRow row={r}/><Weeks/></div>)}</div>)}
 </section>)}</div></div>;
}
export default function SampleSchedulesPage(){
 const {status,userId,getAccessToken}=usePlannerAuth();
 const [data,setData]=useState<{owner:string;samples:Sample[]}|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 const [selected,setSelected]=useState<string|null>(null),[view,setView]=useState<View>("grid"),[filter,setFilter]=useState<"Both"|Period>("Both");
 useEffect(()=>{
  if(status!=="signed-in"||!userId)return;
  const controller=new AbortController();let active=true;
  setError(false);
  async function load(){
   try{
    const token=await getAccessToken(),url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if(!token||!url||!key)throw Error("Not configured");
    const payload=JSON.parse(atob(token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));
    if(payload.sub!==userId)throw Error("Account changed");
    const response=await fetch(url+"/functions/v1/demo-sample-schedules",{method:"POST",headers:{Authorization:"Bearer "+token,apikey:key,"Content-Type":"application/json"},body:"{}",cache:"no-store",credentials:"omit",signal:controller.signal});
    if(!response.ok)throw Error("Unavailable");
    const result=await response.json();if(!valid(result))throw Error("Invalid catalog");
    if(active)setData({owner:userId!,samples:result.samples});
   }catch{if(active)setError(true);}
  }
  void load();return()=>{active=false;controller.abort();};
 },[status,userId,getAccessToken,attempt]);
 const samples=status==="signed-in"&&data?.owner===userId?data.samples:null;
 if(!samples)return <ConnectingScreen title={error?"Sample schedules temporarily unavailable":"Loading sample schedules"} message={error?"Your saved schedule is unchanged. Please try again.":"Gathering the grade-level schedules."} onRetry={error?()=>setAttempt(n=>n+1):undefined}/>;
 const sample=samples.find(s=>s.id===selected);
 const shown=filter==="Both"?periods:[filter];
 return <div className="sc-page ss-page">
 <header className="sd-heading"><h1>Sample Schedules</h1><p className="lead">Explore suggested weekly rhythms for each grade.</p></header>
 {!sample?<><div className="ss-catalog-heading"><h2>2027–28 · Rotation 4</h2><span>Development review</span></div><div className="ss-grade-grid">{samples.map(s=><button type="button" className="ss-grade-card" key={s.id} onClick={()=>setSelected(s.id)}><div className="ss-grade-preview" aria-hidden="true">{days.map(d=><div key={d}><i/>{lane(s,d,"Morning").map(r=><b key={r.id} style={{background: r.subject?subjectColor(r.subject):"#bdc5bf"}}/>)}</div>)}</div><span>Grade {s.grade}<ArrowRight size={16} aria-hidden="true"/></span></button>)}</div>{!samples.length&&<p>No complete samples are available for review yet.</p>}</>:<>
 <div className="ss-toolbar">
 <button type="button" onClick={()=>setSelected(null)}><ArrowLeft size={15} aria-hidden="true"/> All grades</button>
 <select aria-label="Sample grade" value={sample.id} onChange={e=>setSelected(e.target.value)}>{samples.map(s=><option key={s.id} value={s.id}>Grade {s.grade}</option>)}</select>
 <div className="ss-toggle" role="group" aria-label="Schedule style"><button aria-pressed={view==="grid"} onClick={()=>setView("grid")}><Grid3X3 size={15} aria-hidden="true"/> Grid</button><button aria-pressed={view!=="grid"} onClick={()=>setView(view==="grid"?"weekly":view)}><Check size={15} aria-hidden="true"/> Checklist</button></div>
 {view!=="grid"&&<div className="ss-toggle" role="group" aria-label="Checklist format"><button aria-pressed={view==="weekly"} onClick={()=>setView("weekly")}>Weekly</button><button aria-pressed={view==="term"} onClick={()=>setView("term")}>Term</button></div>}
 <div className="ss-toggle" role="group" aria-label="Lesson period">{(["Both",...periods] as const).map(p=><button key={p} aria-pressed={filter===p} onClick={()=>setFilter(p)}>{p==="Morning"?<Sun size={15} aria-hidden="true"/>:p==="Afternoon"?<Sunset size={15} aria-hidden="true"/>:null}{p}</button>)}</div>
 </div>
 <section className="ss-sheet sc-student-week"><h3>Grade {sample.grade}</h3>{sample.notes&&<p className="ss-sample-note">{sample.notes}</p>}
 <div className="ss-summary"><span>2027–28 · {sample.rotation==="R4"?"Rotation 4":sample.rotation}</span><span>{time(total(sample.rows.filter(r=>shown.includes(r.period))))} / week</span><span>Read-only sample</span></div>
 {view==="grid"?<Grid sample={sample} shown={shown}/>:view==="weekly"?<Checklist sample={sample} shown={shown}/>:<Term sample={sample} shown={shown}/>}
 </section>
 </>}
 </div>;
}
