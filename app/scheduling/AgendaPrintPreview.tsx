"use client";
import {Fragment,useState,useRef,useEffect,type CSSProperties} from "react";
import {createPortal} from "react-dom";
import {Printer} from "lucide-react";
import {ArrangementSymbol} from "../components/StudentArrangementControl";
import {dayRows,type ScheduleState,type WeekdayPlacement} from "./organization.mjs";
import type {SchedulePeriodFilter} from "./DailyBoard";
import {checklistDayTones} from "./SchedulePresentation";

type PrintPlanningSection={id:string;title:string;kind:"notes"|"checklist"|"bullets";color:string;notes:string;items:{id:string;text:string;done:boolean}[]};
type PrintPlanningRow={width:number;sections:PrintPlanningSection[]}[];
function PlanningPrintPanel({section}:{section:PrintPlanningSection}){
 return <section className="sc-agenda-paper-planning"><h3 style={{borderColor:section.color}}>{section.title}</h3>{section.kind==="notes"?(section.notes.trim()?<p>{section.notes}</p>:<div className="sc-agenda-paper-blank-note" aria-hidden="true"/>):<ul>{section.items.length?section.items.map(item=><li key={item.id}>{section.kind==="checklist"?<span className="sc-agenda-paper-planning-check" aria-label={item.done?"Complete":"Incomplete"}>{item.done?"✓":""}</span>:<span aria-hidden="true">•</span>}<span>{item.text}</span></li>):<li>{section.kind==="checklist"?<span className="sc-agenda-paper-planning-check"/>:<span aria-hidden="true">•</span>}<span className="sc-agenda-paper-writing-line"/></li>}</ul>}</section>;
}
function PlanningPrintRow({row}:{row:PrintPlanningRow}){
 return <tr className="sc-agenda-paper-planning-row"><td colSpan={14}><div className={"sc-agenda-paper-planning-grid"+(row.every(col=>col.sections.length===1)?" is-single-row":"")}>{row.map(col=><div key={col.sections[0].id} className="sc-agenda-paper-planning-column" style={{"--sc-agenda-paper-span":col.width} as CSSProperties}>{col.sections.map(section=><PlanningPrintPanel section={section} key={section.id}/>)}</div>)}</div></td></tr>;
}

type Props={
 days:string[];students:{id:string;displayName:string}[];schedule:ScheduleState;
 initialPeriod:SchedulePeriodFilter;duration:(key:string)=>number;titleFor:(key:string)=>string;
 timeLabel:(minutes:number)=>string;guidanceFor:(key:string)=>string|null;
 combinedFor:(p:WeekdayPlacement)=>boolean;colorForDay:(day:string)=>string;planningFor:(studentId:string,day?:string)=>PrintPlanningRow[];onClose:()=>void;
};

const weeks=Array.from({length:12},(_,i)=>i+1);
function weekClass(week:number){return "sc-agenda-paper-week"+(week>=5&&week<=8?" sc-agenda-paper-middle":"")+(week===5||week===9?" sc-agenda-paper-group-start":"");}
export default function AgendaPrintPreview({days,students,schedule,initialPeriod,duration,titleFor,timeLabel,guidanceFor,combinedFor,planningFor,colorForDay,onClose}:Props){
 const [student,setStudent]=useState("all"),[day,setDay]=useState("all"),[period,setPeriod]=useState<SchedulePeriodFilter>(initialPeriod);
 const [term,setTerm]=useState("1");
 const [includePlanning,setIncludePlanning]=useState(true);
 const closeRef=useRef<HTMLButtonElement>(null);
 useEffect(()=>{closeRef.current?.focus({preventScroll:true});},[]);
 const selectedStudents=student==="all"?students:students.filter(s=>s.id===student);
 const selectedDays=day==="all"?days:days.filter(d=>d===day);
 const periods=period==="Both"?["Morning","Afternoon"]:[period];
 const hasPlanning=selectedStudents.some(s=>planningFor(s.id).length>0||selectedDays.some(d=>planningFor(s.id,d).length>0));
 return createPortal(<div className="sc-print-root sc-agenda-print-root" role="dialog" aria-modal="true" aria-label="Agenda print preview" onClick={onClose}>
  <section className="sc-print-preview sc-agenda-print-preview" onClick={e=>e.stopPropagation()}>
   <header className="sc-print-toolbar"><h2>Print agenda</h2><button ref={closeRef} type="button" aria-label="Close print preview" onClick={onClose}>×</button>
    <div className="sc-print-options">
     <label>Student<select value={student} onChange={e=>setStudent(e.target.value)}><option value="all">All visible students</option>{students.map(s=><option key={s.id} value={s.id}>{s.displayName}</option>)}</select></label>
     <label>Days<select value={day} onChange={e=>setDay(e.target.value)}><option value="all">All visible days</option>{days.map(d=><option key={d}>{d}</option>)}</select></label>
     <label>Term<select value={term} onChange={e=>setTerm(e.target.value)}><option value="1">Term 1</option><option value="2">Term 2</option><option value="3">Term 3</option><option value="">Blank</option></select></label>
     <label>Include<select value={period} onChange={e=>setPeriod(e.target.value as SchedulePeriodFilter)}><option value="Both">Morning and afternoon</option><option value="Morning">Morning only</option><option value="Afternoon">Afternoon only</option></select></label>
     {hasPlanning&&<label><input type="checkbox" checked={includePlanning} onChange={e=>setIncludePlanning(e.target.checked)}/> Planning sections</label>}
     <button className="sc-print-action" type="button" onClick={()=>window.print()} disabled={!selectedStudents.length||!selectedDays.length}><Printer size={16} aria-hidden="true"/> Print / Save PDF</button>
    </div>
   </header>
   <div className="sc-print-sheets">{selectedStudents.map(s=><article className="sc-print-sheet sc-agenda-paper" key={s.id}>
    <table className="sc-agenda-paper-table" aria-label={s.displayName+" agenda"}>
     <colgroup><col className="sc-agenda-paper-minutes-col"/><col/>{weeks.map(week=><col className="sc-agenda-paper-week-col" key={week}/>)}</colgroup>
     <thead><tr><th colSpan={14}><div className="sc-agenda-paper-student"><h2>{s.displayName}</h2><span>{term?"Term "+term:"Term ____"}</span></div></th></tr></thead>
    {selectedDays.map(d=>{
     const morning=periods[0]==="Morning",firstRows=dayRows(schedule,d,periods[0],s.id);
     const total=(rows:WeekdayPlacement[])=>timeLabel(rows.reduce((sum,p)=>sum+duration(p.key),0));
     return <tbody className="sc-agenda-paper-day" key={d} style={checklistDayTones(colorForDay(d)) as CSSProperties}>
       <tr className="sc-agenda-paper-day-header"><th scope="rowgroup" colSpan={2} className="sc-agenda-paper-day-heading"><span>{d}</span>{!morning&&<small>Afternoon Work</small>}<small>{total(firstRows)}</small></th>{weeks.map(week=><th scope="col" key={week} className={weekClass(week)}><span className="sc-agenda-paper-week-label">Week {week}</span></th>)}</tr>
       {periods.map((section,index)=>{
        const rows=dayRows(schedule,d,section,s.id);
        return <Fragment key={section}>
         {index>0&&<tr className="sc-agenda-paper-afternoon"><th colSpan={14} scope="row">Afternoon Work <span>{total(rows)}</span></th></tr>}
         {rows.length===0?<tr className="sc-agenda-paper-empty"><td colSpan={14}>No scheduled activities</td></tr>:rows.map(p=>{
          const guidance=guidanceFor(p.key),combined=combinedFor(p);
          return <tr key={p.id} className="sc-agenda-paper-lesson">
           <td className="sc-agenda-paper-minutes">{duration(p.key)>0?duration(p.key)+"m":"—"}</td>
           <th scope="row" className="sc-agenda-paper-title"><div><span>{titleFor(p.key)}</span><span className="sc-agenda-paper-symbols"><span className="sc-agenda-paper-guidance-slot">{(guidance==="Guided"||guidance==="Partly Guided")&&<span aria-label={guidance} title={guidance} className={"sc-agenda-paper-guidance"+(guidance==="Guided"?" is-guided":" is-partly")}>{guidance==="Guided"?"T":<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M1 1H11L1 11Z" fill="currentColor"/><rect x=".5" y=".5" width="11" height="11" fill="none" stroke="currentColor"/></svg>}</span>}</span><span className="sc-agenda-paper-combined-slot">{combined&&<span aria-label="Combined"><ArrangementSymbol value="Combined" size={12}/></span>}</span></span></div></th>
           {weeks.map(week=><td className={weekClass(week)} key={week}><span className="sc-agenda-paper-check" aria-hidden="true"/></td>)}
          </tr>;
         })}
        </Fragment>;
       })}
       {includePlanning&&planningFor(s.id,d).map(row=><PlanningPrintRow row={row} key={row[0].sections[0].id}/>)}
     </tbody>;
    })}
    {includePlanning&&planningFor(s.id).map(row=><tbody className="sc-agenda-paper-student-planning" key={row[0].sections[0].id}><PlanningPrintRow row={row}/></tbody>)}
    </table>
   </article>)}</div>
  </section>
 </div>,document.body);
}
