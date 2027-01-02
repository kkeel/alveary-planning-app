"use client";
import {useState,useRef,useEffect,type CSSProperties} from "react";
import {ScheduleAppearanceSelect} from "./SchedulePresentation";
import type {ScheduleAppearance} from "./view-preferences.mjs";
import {createPortal} from "react-dom";
import SchedulePrintHeader from "./SchedulePrintHeader";
import {PaperTitle,PrintGuidance} from "./samples/SampleTimePrintPreview";
import type {Row} from "./sample-catalog-client";
import {Printer} from "lucide-react";
import {dailyPrintProjection} from "./daily-print.mjs";
import type {DailySpacing} from "./daily-spacing.mjs";
import type {WeekdayPlacement} from "./organization.mjs";
import type {Batch} from "./desk-groups.mjs";
type Props={days:string[];students:{id:string;displayName:string}[];rows:WeekdayPlacement[];batches:Batch[];spacing?:DailySpacing[];duration:(key:string)=>number;titleFor:(key:string)=>string;colorFor:(key:string)=>string;timeLabel:(minutes:number)=>string;initialPeriod:string;guidanceFor:(key:string)=>Row["guidance"];details:{guidance:boolean;arrangement:boolean};onClose:()=>void};
export default function DailyPrintPreview({days,students,rows,batches,spacing,duration,titleFor,colorFor,timeLabel,initialPeriod,guidanceFor,details,onClose}:Props){
 const [day,setDay]=useState("all"),[period,setPeriod]=useState(initialPeriod==="Both"?"both":initialPeriod);
 const [appearance,setAppearance]=useState<ScheduleAppearance>("accent");
 const [portrait,setPortrait]=useState(false),[guidance,setGuidance]=useState(details.guidance),[shared,setShared]=useState(details.arrangement),[totals,setTotals]=useState(true);
 const closeRef=useRef<HTMLButtonElement>(null);
 useEffect(()=>{closeRef.current?.focus({preventScroll:true});},[]);
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose();};window.addEventListener("keydown",handler);return()=>window.removeEventListener("keydown",handler);},[onClose]);
 const selectedDays=day==="all"?days:days.filter(d=>d===day);
 const periods=period==="both"?["Morning","Afternoon"]:[period];
 const byId=new Map(rows.map(p=>[p.id,p]));
 const studentIds=students.map(s=>s.id);
 return createPortal(<div className={"sc-print-root sc-time-paper-root sc-daily-rhythm-print"+(portrait?" is-spread":"")+(appearance==="mono"?" is-ink-saver":"")} data-schedule-appearance={appearance} role="dialog" aria-modal="true" aria-label="Print Daily Rhythm" onClick={onClose}>
  <section className="sc-print-preview sc-time-paper-preview" onClick={e=>e.stopPropagation()}>
   <header className="sc-print-toolbar sc-time-editor">
    <div className="sc-time-editor-heading"><div><h2>Print Daily Rhythm</h2><p>Your schedule</p></div><button ref={closeRef} type="button" aria-label="Close print preview" onClick={onClose}>×</button></div>
    <div className="sc-time-editor-settings"><fieldset><legend>Paper</legend>
     <label className="sc-time-editor-select">Days<select value={day} onChange={e=>setDay(e.target.value)}><option value="all">All visible days</option>{days.map(d=><option key={d}>{d}</option>)}</select></label>
     <label className="sc-time-editor-select">Include<select value={period} onChange={e=>setPeriod(e.target.value)}><option value="both">Morning and afternoon</option><option value="Morning">Morning only</option><option value="Afternoon">Afternoon only</option></select></label>
     <label className="sc-time-editor-select">Orientation<select value={portrait?"portrait":"landscape"} onChange={e=>setPortrait(e.target.value==="portrait")}><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label>
     <label className="sc-time-editor-select">Appearance<ScheduleAppearanceSelect value={appearance} onChange={setAppearance}/></label>
    </fieldset><fieldset><legend>Lesson details</legend><label><input type="checkbox" checked={shared} onChange={e=>setShared(e.target.checked)}/>Shared lessons</label><label><input type="checkbox" checked={guidance} onChange={e=>setGuidance(e.target.checked)}/>Teacher involvement</label><label><input type="checkbox" checked={totals} onChange={e=>setTotals(e.target.checked)}/>Section totals</label></fieldset></div>
    <div className="sc-time-editor-bottom"><p className="sc-time-editor-estimate">Letter · {portrait?"portrait":"landscape"}</p><button className="sc-print-action" type="button" onClick={()=>window.print()} disabled={!selectedDays.length||!students.length}><Printer size={16} aria-hidden="true"/> Print / Save PDF</button></div>
   </header>
   <div className="sc-print-sheets">{selectedDays.map(d=><article className={"sc-print-sheet sc-time-paper-sheet sc-time-paper-timed sc-daily-rhythm-sheet"+(portrait?" is-spread-sheet":"")} key={d}><div className="sc-time-paper-content">
    <SchedulePrintHeader name={d} kind="Daily Rhythm" imprint="Alveary · Schedule"/>
    {periods.map(section=>{
     const projected=dailyPrintProjection({rows,studentIds,batches,spacing,day:d,section,duration});
     return <section className="sc-print-period sc-daily-rhythm-period" key={section}><h3>{section==="Afternoon"?"Afternoon Work":"Morning"}</h3>{projected.note&&<p className="sc-print-note">{projected.note}</p>}
      <table className="sc-print-table sc-daily-rhythm-table"><colgroup>{students.map(s=><col key={s.id}/>)}</colgroup><thead><tr>{students.map((s,i)=><th scope="col" key={s.id}>{s.displayName}{totals&&<small>{timeLabel(projected.totals[i])}</small>}</th>)}</tr></thead><tbody>
       {projected.rows.map((r,i)=><tr key={i} style={{height:Math.max(16,Math.ceil(r.height*.75))+"px"}}>{r.cells.map((cell,j)=>{
        if(cell.kind==="empty")return <td key={j} className="sc-print-empty" colSpan={cell.colSpan} rowSpan={cell.rowSpan}/>;
        if(cell.kind==="gap")return <td key={j} className="sc-print-gap" colSpan={cell.colSpan} rowSpan={cell.rowSpan}>{cell.minutes} min</td>;
        const p=byId.get(cell.placementId);
        return <td key={j} className="sc-print-activity" colSpan={cell.colSpan} rowSpan={cell.rowSpan} style={{"--paper-lesson-color":p?colorFor(p.key):undefined} as CSSProperties}><div className="sc-time-paper-line"><span className="sc-time-paper-duration">{cell.minutes>0?cell.minutes+"m":"—"}</span><span className="sc-time-paper-lesson-title"><PaperTitle title={p?titleFor(p.key):"Activity needs review"}/>{" "}<span className="sc-time-paper-symbols">{shared&&cell.shared&&<span aria-label="Shared lesson">↔</span>}{guidance&&p&&<PrintGuidance guidance={guidanceFor(p.key)==="Independent"?null:guidanceFor(p.key)}/>}</span></span></div>{shared&&cell.shared&&cell.studentIds.length>cell.colSpan&&<small>{students.filter(s=>cell.studentIds.includes(s.id)).map(s=>s.displayName).join(", ")}</small>}</td>;
       })}</tr>)}
      </tbody></table>
     </section>;
    })}
    {(shared||guidance)&&<footer className="sc-time-paper-footer"><p className="sc-time-paper-legend">{shared&&"↔ Shared lessons"}{shared&&guidance&&" · "}{guidance&&<><PrintGuidance guidance="Guided"/> Guided · <PrintGuidance guidance="Partly Guided"/> Partly guided</>}</p></footer>}
   </div></article>)}</div>
  </section>
 </div>,document.body);
}
