"use client";
import {useState,useRef,useEffect,type CSSProperties} from "react";
import {ScheduleAppearanceSelect} from "./SchedulePresentation";
import type {ScheduleAppearance} from "./view-preferences.mjs";
import {createPortal} from "react-dom";
import {Printer} from "lucide-react";
import {dailyPrintProjection} from "./daily-print.mjs";
import type {DailySpacing} from "./daily-spacing.mjs";
import type {WeekdayPlacement} from "./organization.mjs";
import type {Batch} from "./desk-groups.mjs";
type Props={days:string[];students:{id:string;displayName:string}[];rows:WeekdayPlacement[];batches:Batch[];spacing?:DailySpacing[];duration:(key:string)=>number;titleFor:(key:string)=>string;colorFor:(key:string)=>string;timeLabel:(minutes:number)=>string;onClose:()=>void};
export default function DailyPrintPreview({days,students,rows,batches,spacing,duration,titleFor,colorFor,timeLabel,onClose}:Props){
 const [day,setDay]=useState("all"),[period,setPeriod]=useState("both");
 const [appearance,setAppearance]=useState<ScheduleAppearance>("accent");
 const closeRef=useRef<HTMLButtonElement>(null);
 useEffect(()=>{closeRef.current?.focus({preventScroll:true});},[]);
 const selectedDays=day==="all"?days:days.filter(d=>d===day);
 const periods=period==="both"?["Morning","Afternoon"]:[period];
 const byId=new Map(rows.map(p=>[p.id,p]));
 const studentIds=students.map(s=>s.id);
 return createPortal(<div className="sc-print-root" data-schedule-appearance={appearance} role="dialog" aria-modal="true" aria-label="Daily schedule print preview" onClick={onClose}>
  <section className="sc-print-preview" onClick={e=>e.stopPropagation()}>
   <header className="sc-print-toolbar"><h2>Print daily schedule</h2><button ref={closeRef} type="button" aria-label="Close print preview" onClick={onClose}>×</button>
    <div className="sc-print-options"><label>Days<select value={day} onChange={e=>setDay(e.target.value)}><option value="all">All visible days</option>{days.map(d=><option key={d}>{d}</option>)}</select></label>
     <label>Include<select value={period} onChange={e=>setPeriod(e.target.value)}><option value="both">Morning and afternoon</option><option value="Morning">Morning only</option><option value="Afternoon">Afternoon only</option></select></label>
     <label>Appearance<ScheduleAppearanceSelect value={appearance} onChange={setAppearance}/></label>
     <button className="sc-print-action" type="button" onClick={()=>window.print()} disabled={!selectedDays.length||!students.length}><Printer size={16} aria-hidden="true"/> Print / Save PDF</button>
    </div>
   </header>
   <div className="sc-print-sheets">{selectedDays.map(d=><article className="sc-print-sheet" key={d}>
    <h2>{d}</h2>
    {periods.map(section=>{
     const projected=dailyPrintProjection({rows,studentIds,batches,spacing,day:d,section,duration});
     return <section className="sc-print-period" key={section}><h3>{section==="Afternoon"?"Afternoon Work":"Morning"}</h3>{projected.note&&<p className="sc-print-note">{projected.note}</p>}
      <table className="sc-print-table"><colgroup>{students.map(s=><col key={s.id}/>)}</colgroup><thead><tr>{students.map((s,i)=><th scope="col" key={s.id}>{s.displayName}<small>{timeLabel(projected.totals[i])}</small></th>)}</tr></thead><tbody>
       {projected.rows.map((r,i)=><tr key={i} style={{height:r.height+"px"}}>{r.cells.map((cell,j)=>{
        if(cell.kind==="empty")return <td key={j} className="sc-print-empty" colSpan={cell.colSpan} rowSpan={cell.rowSpan}/>;
        if(cell.kind==="gap")return <td key={j} className="sc-print-gap" colSpan={cell.colSpan} rowSpan={cell.rowSpan}>{cell.minutes} min</td>;
        const p=byId.get(cell.placementId);
        return <td key={j} className="sc-print-activity" colSpan={cell.colSpan} rowSpan={cell.rowSpan} style={{"--paper-lesson-color":p?colorFor(p.key):undefined} as CSSProperties}><strong>{p?titleFor(p.key):"Activity needs review"}</strong><small>{cell.minutes>0?cell.minutes+" min":"Time not set"}{cell.shared&&cell.studentIds.length>cell.colSpan?" · "+students.filter(s=>cell.studentIds.includes(s.id)).map(s=>s.displayName).join(", "):""}</small></td>;
       })}</tr>)}
      </tbody></table>
     </section>;
    })}
   </article>)}</div>
  </section>
 </div>,document.body);
}
