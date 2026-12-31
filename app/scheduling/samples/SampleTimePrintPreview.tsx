"use client";
import {useEffect,useRef,useState,type CSSProperties} from "react";
import {createPortal} from "react-dom";
import {Printer} from "lucide-react";
import {subjectColor} from "../../courses/legacy-subject-colors.mjs";
import {days,type Day,type Row,type Sample} from "../sample-catalog-client";
import {clockLabel} from "../timetable.mjs";
import {projectSampleTimetable,projectSampleBlocks,sampleBlockId} from "../sample-time.mjs";
import {printClockWindows} from "../time-print.mjs";
import type {DailyTotalPreference} from "../DailyTotal";
type Period=Row["period"];
type Props={sample:Sample;view:"Timetable"|"Blocks";shown:readonly Period[];morning:number;afternoon:number;preference:DailyTotalPreference;sectionPreference:DailyTotalPreference;onClose:()=>void};
const format=(n:number)=>Math.floor(n/60)?Math.floor(n/60)+"h"+(n%60?" "+n%60+"m":""):n+"m";
function Lesson({row,color,start}:{row:Row;color:string;start?:number}){
 return <div className="sc-time-paper-lesson" style={{"--paper-lesson-color":color} as CSSProperties}>
  <span className="sc-time-paper-lesson-title">{row.title}</span>
  <div className="sc-time-paper-meta"><span>{start!==undefined&&<>{clockLabel(start)} · </>}{row.minutes} min{row.minutesPlus?"+":""}</span><span>{row.shared?"↔ ":""}{row.guidance==="Guided"?"T":row.guidance==="Partly Guided"?"◩":row.guidance==="Independent"?"□":""}</span></div>
  {row.note&&<small>{row.note}</small>}
 </div>;
}
function Sheet({sample,view,shown,morning,afternoon,preference,sectionPreference,week,spread=false}:{sample:Sample;view:Props["view"];shown:Props["shown"];morning:number;afternoon:number;preference:DailyTotalPreference;sectionPreference:DailyTotalPreference;week:readonly Day[];spread?:boolean}){
 const dailyTotal=(day:Day)=>format(sample.rows.filter(row=>row.day===day&&shown.includes(row.period)&&!preference.excluded.includes(sampleBlockId(row,"suggested"))).reduce((n,row)=>n+row.minutes,0));
 const timed=view==="Timetable";
 const sections=projectSampleTimetable(sample.rows,days,morning,afternoon).filter(s=>shown.includes(s.period));
 const blocks=projectSampleBlocks(sample.rows,days).filter(s=>shown.includes(s.period));
 const columns={"--paper-days":week.length} as CSSProperties;
 return <article className={"sc-print-sheet sc-time-paper-sheet "+(timed?"sc-time-paper-timed":"sc-time-paper-blocks")+(spread?" is-spread-sheet":"")} style={columns}>
  <div className="sc-time-paper-content">
   <header className="sc-time-paper-masthead">
    <div><p className="sc-time-paper-imprint">Alveary · Sample schedule</p><h2>Grade {sample.grade}</h2></div>
    <p className="sc-time-paper-kind">{timed?"Weekly timetable":"Weekly blocks"}</p>
   </header>
   <div className={"sc-time-paper-week "+(timed?"sc-time-paper-clock-columns":"sc-time-paper-day-columns")}>{timed&&<span/>}{week.map(day=><div key={day}><strong>{day}</strong><small>{dailyTotal(day)}</small></div>)}</div>
   {timed?sections.map(section=>{
    // One common clock grid per period; content may expand the clock rows on paper.
    // The precise start of every lesson is also printed so the elastic grid is unambiguous.
    const selected={...section,cells:section.cells.filter(cell=>week.includes(cell.day))};
    const window=printClockWindows(selected,1440)[0];
    if(!window)return null;
    return <section className="sc-time-paper-period" key={section.id}>
     <div className="sc-time-paper-section-heading sc-time-paper-clock-columns"><strong>{section.title}</strong>{window.cells.map(cell=><span key={cell.day}>{sectionPreference.excluded.includes(section.id)?"":format(cell.minutes)}</span>)}</div>
     <div className="sc-time-paper-grid sc-time-paper-clock-columns" style={{gridTemplateRows:window.ticks.slice(0,-1).map((t,i)=>"minmax("+Math.max(1,(window.ticks[i+1]-t)*.65)+"px, auto)").join(" ")}}>
      {window.ticks.slice(0,-1).map((t,i)=><div key={t} className={"sc-time-paper-rule"+(i===0||t%30===0?" is-major":"")} style={{gridRow:i+1,gridColumn:"1 / -1"}}>{(i===0||t%30===0)&&<span>{clockLabel(t)}</span>}</div>)}
      {window.cells.map((cell,col)=>cell.lessons.map(lesson=><div className="sc-time-paper-timed-cell" key={cell.day+":"+lesson.row.id} style={{gridColumn:col+2,gridRow:(window.ticks.indexOf(lesson.visibleStart)+1)+" / "+(window.ticks.indexOf(lesson.visibleEnd)+1)}}><Lesson row={lesson.row} color={subjectColor(lesson.row.subject??undefined)} start={lesson.start}/></div>))}
     </div><div className="sc-time-paper-end">{clockLabel(window.end)}</div>
    </section>;
   }):blocks.map(section=><section className="sc-time-paper-block" key={section.id} style={{"--paper-block-color":section.color} as CSSProperties}>
    <h3 className="sc-time-paper-block-title">{section.title}</h3>
    <div className="sc-time-paper-day-columns sc-time-paper-block-grid">{section.cells.filter(cell=>week.includes(cell.day)).map(cell=><div className="sc-time-paper-block-column" key={cell.day}>
     {!sectionPreference.excluded.includes(section.id)&&<div className="sc-time-paper-block-total">{format(cell.minutes)}</div>}
     {cell.lessons.map(row=><Lesson row={row} color={section.color} key={row.id}/>)}
    </div>)}</div>
   </section>)}
   <footer className="sc-time-paper-footer"><p className="sc-time-paper-legend">↔ Shared across grades · T Guided · ◩ Partly guided · □ Independent</p>{timed&&<p>Clock rows expand to fit text; lesson start times are exact example times.</p>}</footer>
  </div>
 </article>;
}
export default function SampleTimePrintPreview(props:Props){
 const {view,onClose}=props;
 const [ink,setInk]=useState(false);
 const [layout,setLayout]=useState<"auto"|"spread">("auto");
 const [needsSpread,setNeedsSpread]=useState<boolean|null>(null);
 const [overflow,setOverflow]=useState(false);
 const closeRef=useRef<HTMLButtonElement>(null);
 const measureRef=useRef<HTMLDivElement>(null);
 const sheetsRef=useRef<HTMLDivElement>(null);
 const spread=layout==="spread"||needsSpread===true;
 useEffect(()=>{closeRef.current?.focus({preventScroll:true});},[]);
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose();};window.addEventListener("keydown",handler);return ()=>window.removeEventListener("keydown",handler);},[onClose]);
 // Measure actual content at the physical landscape paper width, including loaded fonts.
 // Use a two-page portrait spread if it won't fit without shrinking the type.
 useEffect(()=>{
  const content=measureRef.current?.querySelector<HTMLElement>(".sc-time-paper-content");
  if(!content)return;
  let active=true;
  const measure=()=>{if(active)setNeedsSpread(content.getBoundingClientRect().height>7.56*96);};
  const observer=new ResizeObserver(measure);
  observer.observe(content);
  measure();
  void document.fonts.ready.then(measure);
  return ()=>{active=false;observer.disconnect();};
 },[]);
 useEffect(()=>{
  const contents=Array.from(sheetsRef.current?.querySelectorAll<HTMLElement>(".sc-time-paper-content")??[]);
  const measure=()=>setOverflow(contents.some(c=>c.getBoundingClientRect().height>(spread?10.06:7.56)*96));
  const observer=new ResizeObserver(measure);
  contents.forEach(c=>observer.observe(c));measure();
  return ()=>observer.disconnect();
 },[spread]);
 return createPortal(<div className={"sc-print-root sc-time-paper-root"+(ink?" is-ink-saver":"")+(spread?" is-spread":"")} role="dialog" aria-modal="true" aria-label={"Print sample "+view.toLowerCase()} onClick={onClose}>
  <section className="sc-print-preview sc-time-paper-preview" onClick={e=>e.stopPropagation()}>
   <header className="sc-print-toolbar"><h2>Print {view.toLowerCase()}</h2><button ref={closeRef} type="button" aria-label="Close print preview" onClick={onClose}>×</button>
    <div className="sc-print-options"><label>Color <select value={ink?"mono":"color"} onChange={e=>setInk(e.target.value==="mono")}><option value="color">Color</option><option value="mono">Black &amp; white</option></select></label><label>Layout <select value={layout} onChange={e=>setLayout(e.target.value==="spread"?"spread":"auto")}><option value="auto">Automatic</option><option value="spread">Two-page spread</option></select></label><span className="sc-print-note">{spread?"Letter · two portrait pages":"Letter · landscape"}</span><button className="sc-print-action" type="button" disabled={needsSpread===null} onClick={()=>window.print()}><Printer size={16} aria-hidden="true"/> Print / Save PDF</button></div>
    {overflow&&<p className="sc-print-note" role="status">This schedule may need extra page space. Review the page count in print preview.</p>}
   </header>
   <div ref={measureRef} className="sc-time-paper-measure" aria-hidden="true"><Sheet {...props} week={days}/></div>
   <div ref={sheetsRef} className="sc-print-sheets">
    {spread?<><Sheet {...props} week={days.slice(0,3)} spread/><Sheet {...props} week={days.slice(3)} spread/></>:<Sheet {...props} week={days}/>}
   </div>
  </section>
 </div>,document.body);
}
