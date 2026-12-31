"use client";
import {useEffect,useRef,useState,type CSSProperties} from "react";
import {createPortal} from "react-dom";
import {Printer} from "lucide-react";
import SchedulePrintHeader from "../SchedulePrintHeader";
import {subjectColor} from "../../courses/legacy-subject-colors.mjs";
import {days,type Day,type Row,type Sample} from "../sample-catalog-client";
import {clockLabel} from "../timetable.mjs";
import {projectSampleTimetable,projectSampleBlocks,sampleBlockId,sampleBlockDefinitions} from "../sample-time.mjs";
import {printClockWindows} from "../time-print.mjs";
import type {DailyTotalPreference} from "../DailyTotal";
type Period=Row["period"];
type Props={sample:Sample;view:"Timetable"|"Blocks";shown:readonly Period[];morning:number;afternoon:number;preference:DailyTotalPreference;sectionPreference:DailyTotalPreference;onClose:()=>void};
const format=(n:number)=>Math.floor(n/60)?Math.floor(n/60)+"h"+(n%60?" "+n%60+"m":""):n+"m";
function Lesson({row,color,start,arrangement=true,guidance=true}:{row:Row;color:string;start?:number;arrangement?:boolean;guidance?:boolean}){
 return <div className="sc-time-paper-lesson" style={{"--paper-lesson-color":color} as CSSProperties}>
  <div className="sc-time-paper-line"><span className="sc-time-paper-duration">{row.minutes}m{row.minutesPlus?"+":""}{start!==undefined&&<span className="sc-time-paper-start">{clockLabel(start).replace(/\s*[AP]M$/i,"")}</span>}</span><span className="sc-time-paper-lesson-title">{row.title}{(arrangement&&row.shared||guidance&&row.guidance)&&<span className="sc-time-paper-symbols"> {arrangement&&row.shared?"↔ ":""}{guidance?(row.guidance==="Guided"?"T":row.guidance==="Partly Guided"?"◩":row.guidance==="Independent"?"□":""):""}</span>}</span></div>
  {row.note&&<small>{row.note}</small>}
 </div>;
}
type PrintOptions={daily:boolean;sections:boolean;starts:boolean;arrangement:boolean;guidance:boolean;notes?:boolean};
function Sheet({sample,view,shown,morning,afternoon,preference,sectionPreference,week,spread=false,options,density=1,split=false}:{sample:Sample;view:Props["view"];shown:Props["shown"];morning:number;afternoon:number;preference:DailyTotalPreference;sectionPreference:DailyTotalPreference;week:readonly Day[];spread?:boolean;options:PrintOptions;density?:number;split?:boolean}){
 const dailyTotal=(day:Day)=>format(sample.rows.filter(row=>row.day===day&&shown.includes(row.period)&&!preference.excluded.includes(sampleBlockId(row,"suggested"))).reduce((n,row)=>n+row.minutes,0));
 const timed=view==="Timetable";
 const sections=projectSampleTimetable(sample.rows,days,morning,afternoon).filter(s=>shown.includes(s.period));
 const blocks=projectSampleBlocks(sample.rows,days).filter(s=>shown.includes(s.period));
 const columns={"--paper-days":spread||split?3:week.length} as CSSProperties;
 Object.assign(columns,{"--paper-density":density});
 return <article className={"sc-print-sheet sc-time-paper-sheet "+(timed?"sc-time-paper-timed":"sc-time-paper-blocks")+(spread?" is-spread-sheet":"")} style={columns}>
  <div className="sc-time-paper-content">
   <SchedulePrintHeader name={"Grade "+sample.grade} kind={timed?"Timetable":"Time Blocks"} imprint="Alveary · Sample schedule"/>
   <div className={"sc-time-paper-week "+(timed?"sc-time-paper-clock-columns":"sc-time-paper-day-columns")}>{timed&&<span/>}{week.map(day=><div key={day}><strong>{day}</strong>{options.daily&&<small>{dailyTotal(day)}</small>}</div>)}{timed&&(spread||split)&&week.length===2&&options.notes&&<div><strong>Notes</strong></div>}</div>
   {timed?sections.map(section=>{
    // One common clock grid per period; content may expand the clock rows on paper.
    // Optional exact lesson start times supplement the elastic clock grid.
    const window=printClockWindows(section,1440)[0];
    if(!window)return null;
    return <section className="sc-time-paper-period" key={section.id}>
     <div className="sc-time-paper-section-heading sc-time-paper-clock-columns"><strong>{section.title}</strong>{window.cells.filter(cell=>week.includes(cell.day)).map(cell=><span key={cell.day}>{!options.sections||sectionPreference.excluded.includes(section.id)?"":format(cell.minutes)}</span>)}</div>
     <div className="sc-time-paper-grid sc-time-paper-clock-columns" style={{gridTemplateRows:window.ticks.slice(0,-1).map((t,i)=>"minmax("+Math.max(1,(window.ticks[i+1]-t)*.65*density)+"px, auto)").join(" ")}}>
      {window.ticks.slice(0,-1).map((t,i)=><div key={t} className={"sc-time-paper-rule"+(i===0||t%30===0?" is-major":"")} style={{gridRow:i+1,gridColumn:"1 / -1"}}>{(i===0||t%30===0)&&<span>{clockLabel(t)}</span>}</div>)}
      {(spread||split)&&week.length===2&&options.notes&&<div className="sc-time-paper-notes" style={{gridColumn:4,gridRow:"1 / "+window.ticks.length}}/>}{window.cells.filter(cell=>week.includes(cell.day)).map((cell,col)=>cell.lessons.map(lesson=><div className="sc-time-paper-timed-cell" key={cell.day+":"+lesson.row.id} style={{gridColumn:col+2,gridRow:(window.ticks.indexOf(lesson.visibleStart)+1)+" / "+(window.ticks.indexOf(lesson.visibleEnd)+1)}}><Lesson row={lesson.row} color={subjectColor(lesson.row.subject??undefined)} start={options.starts?lesson.start:undefined} arrangement={options.arrangement} guidance={options.guidance}/></div>))}
     </div><div className="sc-time-paper-end">{clockLabel(window.end)}</div>
    </section>;
   }):blocks.map(section=><section className="sc-time-paper-block" key={section.id} style={{"--paper-block-color":section.color} as CSSProperties}>
    <h3 className="sc-time-paper-block-title">{section.title}</h3>
    <div className="sc-time-paper-day-columns sc-time-paper-block-grid">{section.cells.filter(cell=>week.includes(cell.day)).map(cell=><div className="sc-time-paper-block-column" key={cell.day}>
     {options.sections&&!sectionPreference.excluded.includes(section.id)&&<div className="sc-time-paper-block-total">{format(cell.minutes)}</div>}
     {cell.lessons.map(row=><Lesson row={row} color={section.color} key={row.id} arrangement={options.arrangement} guidance={options.guidance}/>)}
    </div>)}</div>
   </section>)}
   <footer className="sc-time-paper-footer">{(options.arrangement||options.guidance)&&<p className="sc-time-paper-legend">{[options.arrangement?"↔ Shared across grades":"",options.guidance?"T Guided · ◩ Partly guided · □ Independent":""].filter(Boolean).join(" · ")}</p>}{timed&&<p>Clock rows expand to fit text.{options.starts?" Lesson start times are exact example times.":""}</p>}</footer>
  </div>
 </article>;
}
export default function SampleTimePrintPreview(props:Props){
 const {view,onClose}=props;
 const [ink,setInk]=useState(false);
 const [layout,setLayout]=useState<"auto"|"landscape"|"spread">("auto");
 const [options,setOptions]=useState<PrintOptions>({daily:true,sections:true,starts:false,arrangement:true,guidance:true});
 const [dailyExcluded,setDailyExcluded]=useState(props.preference.excluded);
 const [sectionExcluded,setSectionExcluded]=useState(props.sectionPreference.excluded);
 const paperProps={...props,preference:{...props.preference,excluded:dailyExcluded},sectionPreference:{...props.sectionPreference,excluded:sectionExcluded}};
 const [needsSpread,setNeedsSpread]=useState<boolean|null>(null);
 const [overflow,setOverflow]=useState(false);
 const [fit,setFit]=useState<{land:number;portrait:number;split:number;landOK:boolean;portraitOK:boolean;splitOK:boolean}|null>(null);
 const timed=view==="Timetable";
 const split=timed&&layout==="landscape"&&fit!==null&&!fit.landOK;
 const closeRef=useRef<HTMLButtonElement>(null);
 const measureRef=useRef<HTMLDivElement>(null);
 const sheetsRef=useRef<HTMLDivElement>(null);
 const spread=layout==="spread"||(layout==="auto"&&(timed?fit!==null&&!fit.landOK:needsSpread===true));
 const density=timed?(spread?fit?.portrait:split?fit?.split:fit?.land)??1:1;
 useEffect(()=>{closeRef.current?.focus({preventScroll:true});},[]);
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose();};window.addEventListener("keydown",handler);return ()=>window.removeEventListener("keydown",handler);},[onClose]);
 // Measure actual content at the physical landscape paper width, including loaded fonts.
 // Use a two-page portrait spread if it won't fit without shrinking the type.
 useEffect(()=>{
  if(timed)return;
  const content=measureRef.current?.querySelector<HTMLElement>(".sc-time-paper-content");
  if(!content)return;
  let active=true;
  const measure=()=>{if(active)setNeedsSpread(content.getBoundingClientRect().height>7.56*96);};
  const observer=new ResizeObserver(measure);
  observer.observe(content);
  measure();
  void document.fonts.ready.then(measure);
  return ()=>{active=false;observer.disconnect();};
 },[timed]);
 useEffect(()=>{
  if(!timed)return;
  const root=measureRef.current;if(!root)return;
  let active=true;
  const measure=()=>{if(!active)return;const pick=(kind:string,limit:number)=>{const candidates=Array.from(root.querySelectorAll<HTMLElement>(`[data-fit="${kind}"]`));const match=candidates.find(c=>Array.from(c.querySelectorAll<HTMLElement>(".sc-time-paper-content")).every(el=>el.getBoundingClientRect().height<=limit));return {density:Number((match??candidates[candidates.length-1])?.dataset.density??1),ok:!!match};};const land=pick("land",7.35*96),portrait=pick("portrait",9.85*96),split=pick("split",7.35*96);const next={land:land.density,portrait:portrait.density,split:split.density,landOK:land.ok,portraitOK:portrait.ok,splitOK:split.ok};setFit(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);};
  const observer=new ResizeObserver(measure);root.querySelectorAll(".sc-time-paper-content").forEach(el=>observer.observe(el));measure();void document.fonts.ready.then(measure);return()=>{active=false;observer.disconnect();};
 },[timed]);
 useEffect(()=>{
  const contents=Array.from(sheetsRef.current?.querySelectorAll<HTMLElement>(".sc-time-paper-content")??[]);
  const measure=()=>setOverflow(contents.some(c=>c.getBoundingClientRect().height>(spread?9.85:7.35)*96));
  const observer=new ResizeObserver(measure);
  contents.forEach(c=>observer.observe(c));measure();
  return ()=>observer.disconnect();
 },[spread,split,density]);
 return createPortal(<div className={"sc-print-root sc-time-paper-root"+(timed?" is-timetable-print":"")+(ink?" is-ink-saver":"")+(spread?" is-spread":"")} role="dialog" aria-modal="true" aria-label={"Print sample "+view.toLowerCase()} onClick={onClose}>
  <section className="sc-print-preview sc-time-paper-preview" onClick={e=>e.stopPropagation()}>
   <header className="sc-print-toolbar"><h2>Print {view.toLowerCase()}</h2><button ref={closeRef} type="button" aria-label="Close print preview" onClick={onClose}>×</button>
    <div className="sc-print-options"><label>Color <select value={ink?"mono":"color"} onChange={e=>setInk(e.target.value==="mono")}><option value="color">Color</option><option value="mono">Black &amp; white</option></select></label><label>Layout <select value={layout} onChange={e=>setLayout(e.target.value as typeof layout)}><option value="auto">Automatic</option><option value="landscape">Landscape</option><option value="spread">Portrait spread</option></select></label><span className="sc-print-note">{spread?"Letter · portrait spread":split?"Letter · two landscape pages":"Letter · landscape"}</span><button className="sc-print-action" type="button" disabled={timed?fit===null:needsSpread===null} onClick={()=>window.print()}><Printer size={16} aria-hidden="true"/> Print / Save PDF</button></div>
    <div className="sc-print-options">{(Object.keys(options) as (keyof PrintOptions)[]).filter(k=>k!=="notes"&&(k!=="starts"||view==="Timetable")).map(k=><label key={k}><input type="checkbox" checked={options[k]} onChange={e=>setOptions(old=>({...old,[k]:e.target.checked}))}/>{{daily:"Daily totals",sections:"Section totals",starts:"Lesson start times",arrangement:"Shared lessons",guidance:"Teacher involvement",notes:"Notes column"}[k]}</label>)}</div>
    {options.daily&&<div className="sc-print-options"><span>Include in daily totals:</span>{sampleBlockDefinitions.map(def=><label key={def.id}><input type="checkbox" checked={!dailyExcluded.includes(def.id)} onChange={e=>setDailyExcluded(old=>e.target.checked?old.filter(id=>id!==def.id):[...old,def.id])}/>{def.title}</label>)}</div>}
    {options.sections&&<div className="sc-print-options"><span>Show section totals:</span>{(view==="Timetable"?[{id:"morning",title:"Morning"},{id:"afternoon",title:"Afternoon Work"}]:sampleBlockDefinitions).map(def=><label key={def.id}><input type="checkbox" checked={!sectionExcluded.includes(def.id)} onChange={e=>setSectionExcluded(old=>e.target.checked?old.filter(id=>id!==def.id):[...old,def.id])}/>{def.title}</label>)}</div>}
    {timed&&(spread||split)&&<div className="sc-print-options"><label><input type="checkbox" checked={!!options.notes} onChange={e=>setOptions(old=>({...old,notes:e.target.checked}))}/> Notes column</label></div>}
    {overflow&&<p className="sc-print-note" role="status">This schedule may need extra page space. Review the page count in print preview.</p>}
   </header>
   <div ref={measureRef} className="sc-time-paper-measure" aria-hidden="true">{timed?[1.45,1.2,1,.85,.7,.55,.4].flatMap(d=>["land","portrait","split"].map(kind=><div key={kind+d} data-fit={kind} data-density={d}>{kind==="land"?<Sheet {...paperProps} options={options} week={days} density={d}/>:<><Sheet {...paperProps} options={options} week={days.slice(0,3)} spread={kind==="portrait"} split={kind==="split"} density={d}/><Sheet {...paperProps} options={options} week={days.slice(3)} spread={kind==="portrait"} split={kind==="split"} density={d}/></>}</div>)):<Sheet {...paperProps} options={options} week={days}/>}</div>
   <div ref={sheetsRef} className="sc-print-sheets">
    {spread||split?<><Sheet {...paperProps} options={options} week={days.slice(0,3)} spread={spread} split={split} density={density}/><Sheet {...paperProps} options={options} week={days.slice(3)} spread={spread} split={split} density={density}/></>:<Sheet {...paperProps} options={options} week={days} density={density}/>}
   </div>
  </section>
 </div>,document.body);
}
