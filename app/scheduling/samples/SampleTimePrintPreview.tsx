"use client";
import {useEffect,useRef,useState,type CSSProperties} from "react";
import {createPortal} from "react-dom";
import {Printer} from "lucide-react";
import {subjectColor} from "../../courses/legacy-subject-colors.mjs";
import {days,type Row,type Sample} from "../sample-catalog-client";
import {clockLabel} from "../timetable.mjs";
import {projectSampleTimetable,projectSampleBlocks,sampleBlockId} from "../sample-time.mjs";
import {printClockWindows} from "../time-print.mjs";
import type {DailyTotalPreference} from "../DailyTotal";
type Period=Row["period"];
type Props={sample:Sample;view:"Timetable"|"Blocks";shown:readonly Period[];morning:number;afternoon:number;preference:DailyTotalPreference;sectionPreference:DailyTotalPreference;onClose:()=>void};
const format=(n:number)=>Math.floor(n/60)?Math.floor(n/60)+"h"+(n%60?" "+n%60+"m":""):n+"m";
function Lesson({row,color,continued=false,continues=false}:{row:Row;color:string;continued?:boolean;continues?:boolean}){
 return <div className="sc-time-paper-lesson" style={{"--paper-lesson-color":color} as CSSProperties}>
  <strong>{row.title}{continued?" (continued)":""}</strong>
  <div className="sc-time-paper-meta"><span>{row.minutes} min{row.minutesPlus?"+":""}{continues?" · continues":""}</span><span>{row.shared?"↔ ":""}{row.guidance==="Guided"?"T":row.guidance==="Partly Guided"?"◩":row.guidance==="Independent"?"□":""}</span></div>
  {row.note&&<small>{row.note}</small>}
 </div>;
}
export default function SampleTimePrintPreview({sample,view,shown,morning,afternoon,preference,sectionPreference,onClose}:Props){
 const [ink,setInk]=useState(false);
 const closeRef=useRef<HTMLButtonElement>(null);
 useEffect(()=>{closeRef.current?.focus({preventScroll:true});},[]);
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose();};window.addEventListener("keydown",handler);return ()=>window.removeEventListener("keydown",handler);},[onClose]);
 const dailyTotal=(day:typeof days[number])=>format(sample.rows.filter(row=>row.day===day&&shown.includes(row.period)&&!preference.excluded.includes(sampleBlockId(row,"suggested"))).reduce((n,row)=>n+row.minutes,0));
 const timed=view==="Timetable";
 const sections=projectSampleTimetable(sample.rows,days,morning,afternoon).filter(s=>shown.includes(s.period));
 const blocks=projectSampleBlocks(sample.rows,days).filter(s=>shown.includes(s.period));
 const legend=<p className="sc-time-paper-legend">↔ Shared across grades · T Guided · ◩ Partly guided · □ Independent</p>;
 return createPortal(<div className={"sc-print-root sc-time-paper-root"+(ink?" is-ink-saver":"")} role="dialog" aria-modal="true" aria-label={"Print sample "+view.toLowerCase()} onClick={onClose}>
  <section className="sc-print-preview sc-time-paper-preview" onClick={e=>e.stopPropagation()}>
   <header className="sc-print-toolbar"><h2>Print {view.toLowerCase()}</h2><button ref={closeRef} type="button" aria-label="Close print preview" onClick={onClose}>×</button>
    <div className="sc-print-options"><label><input type="checkbox" checked={ink} onChange={e=>setInk(e.target.checked)}/> Ink saver</label><span className="sc-print-note">Letter · landscape</span><button className="sc-print-action" type="button" onClick={()=>window.print()}><Printer size={16} aria-hidden="true"/> Print / Save PDF</button></div>
   </header>
   <div className="sc-print-sheets">
    {timed?sections.flatMap(section=>printClockWindows(section).map((window,index)=><article className="sc-print-sheet sc-time-paper-sheet sc-time-paper-timed" key={section.id+":"+window.start}>
     <h2>Grade {sample.grade} <small>· Timetable</small></h2>
     <div className="sc-time-paper-week sc-time-paper-clock-columns"><span/>{days.map(day=><div key={day}><strong>{day}</strong> <small>{dailyTotal(day)}</small></div>)}</div>
     <div className="sc-time-paper-section-heading sc-time-paper-clock-columns"><strong>{section.title}{index>0?" (cont.)":""}</strong>{section.cells.map(cell=><span key={cell.day}>{sectionPreference.excluded.includes(section.id)?"":format(cell.minutes)}</span>)}</div>
     <div className="sc-time-paper-grid sc-time-paper-clock-columns" style={{gridTemplateRows:window.ticks.slice(0,-1).map((t,i)=>"minmax("+Math.max(7,(window.ticks[i+1]-t)*1.7)+"px, auto)").join(" ")}}>
      {window.ticks.slice(0,-1).map((t,i)=><div key={t} className="sc-time-paper-rule" style={{gridRow:i+1,gridColumn:"1 / -1"}}>{(i===0||t%15===0)&&<span>{clockLabel(t)}</span>}</div>)}
      {window.cells.map((cell,col)=>cell.lessons.map(lesson=><div className="sc-time-paper-timed-cell" key={cell.day+":"+lesson.row.id} style={{gridColumn:col+2,gridRow:(window.ticks.indexOf(lesson.visibleStart)+1)+" / "+(window.ticks.indexOf(lesson.visibleEnd)+1)}}><Lesson row={lesson.row} color={subjectColor(lesson.row.subject??undefined)} continued={lesson.continued} continues={lesson.continues}/></div>))}
     </div><div className="sc-time-paper-end">{clockLabel(window.end)}</div>{legend}
    </article>)):<article className="sc-print-sheet sc-time-paper-sheet sc-time-paper-blocks">
     <h2>Grade {sample.grade} <small>· Blocks</small></h2>
     {blocks.map(section=><table className="sc-time-paper-table" key={section.id} style={{"--paper-block-color":section.color} as CSSProperties}>
      <thead><tr className="sc-time-paper-week">{days.map(day=><th key={day}><strong>{day}</strong> <small>{dailyTotal(day)}</small></th>)}</tr><tr className="sc-time-paper-block-title"><th colSpan={5}>{section.title}</th></tr>{!sectionPreference.excluded.includes(section.id)&&<tr className="sc-time-paper-block-totals">{section.cells.map(cell=><th key={cell.day}>{format(cell.minutes)}</th>)}</tr>}</thead>
      <tbody>{Array.from({length:Math.max(1,...section.cells.map(cell=>cell.lessons.length))},(_,i)=><tr key={i}>{section.cells.map(cell=><td key={cell.day}>{cell.lessons[i]&&<Lesson row={cell.lessons[i]} color={section.color}/>}</td>)}</tr>)}</tbody>
     </table>)}{legend}
    </article>}
   </div>
  </section>
 </div>,document.body);
}
