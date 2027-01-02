"use client";
import {useEffect,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {Printer,Sun,Sunset} from "lucide-react";
import SchedulePrintHeader from "../SchedulePrintHeader";
import {checklistDayPalette,checklistDayInk,checklistDayTones} from "../SchedulePresentation";
import {type Day,type Row} from "../sample-catalog-client";
import {paperName,paperImprint,paperDays,paperSharedLabel,type PaperSchedule,type PaperRow,type PrintPlanningSection,type PrintPlanningRow} from "../schedule-paper";
import {sampleBlockDefinitions,sampleBlockId} from "../sample-time.mjs";
import type {DailyTotalPreference} from "../DailyTotal";
import {PaperTitle,PrintGuidance} from "./SampleTimePrintPreview";
import {planChecklistPages,type ChecklistPart,type ChecklistPage,type ChecklistDayMeasure} from "./checklist-print.mjs";
import {planPaperWritingSpace} from "./paper-writing.mjs";
import SamplePaperWritingSpace from "./SamplePaperWritingSpace";

import type {SamplePaperOrientation} from "../view-preferences.mjs";

type Period=Row["period"];

type Props={initialOrientation?:SamplePaperOrientation;onOrientationChange?:(value:SamplePaperOrientation)=>void;sample:PaperSchedule;additionalSchedules?:PaperSchedule[];view:"Weekly Planner"|"Term Agenda";shown:readonly Period[];preference:DailyTotalPreference;sectionPreference:DailyTotalPreference;onClose:()=>void;studentControl?:ReactNode;initialDetails?:{guidance:boolean;arrangement:boolean}};
type Options={daily:boolean;sections:boolean;arrangement:boolean;guidance:boolean;notes:boolean;planning:boolean};
type DayData={day:Day;sections:{period:Period;rows:PaperRow[]}[]};
type PaperProps={sample:PaperSchedule;term:boolean;termLabel:string;portrait:boolean;data:DayData[];options:Options;dailyExcluded:string[];sectionExcluded:string[]};
const weeks=Array.from({length:12},(_,i)=>i+1);
const format=(n:number)=>Math.floor(n/60)?Math.floor(n/60)+"h"+(n%60?" "+n%60+"m":""):n+"m";
const minutes=(rows:Row[])=>rows.reduce((n,r)=>n+r.minutes,0);
const sectionId=(p:Period)=>p==="Morning"?"morning":"afternoon";
const sectionTitle=(p:Period)=>p==="Morning"?"Morning":"Afternoon Work";
const GAP=8;
const weekClass=(w:number)=>"sc-checklist-paper-week"+(w>=5&&w<=8?" is-middle":"")+(w===5||w===9?" is-group-start":"");

function LessonRow({row,term,options}:{row:Row;term:boolean;options:Options}){
 return <div className="sc-checklist-paper-row" data-checklist-row>
  {!term&&<span className="sc-checklist-paper-check-slot"><span className="sc-checklist-paper-check" aria-hidden="true"/></span>}
  <span className="sc-time-paper-duration">{row.minutes>0?<>{row.minutes}m{row.minutesPlus?"+":""}</>:"—"}</span>
  <div className="sc-checklist-paper-lesson-title"><PaperTitle title={row.title}/>{row.note&&<small>{row.note}</small>}</div>
  {(options.guidance||options.arrangement)&&<span className="sc-checklist-paper-symbol-track sc-time-paper-symbols">{options.guidance&&<span className="sc-checklist-paper-symbol-slot">{(row.guidance==="Guided"||row.guidance==="Partly Guided")&&<PrintGuidance guidance={row.guidance}/>}</span>}{options.arrangement&&<span className="sc-checklist-paper-symbol-slot">{row.shared&&<span aria-label="Shared lesson">↔</span>}</span>}</span>}
  {term&&weeks.map(week=><span key={week} className={weekClass(week)}><span className="sc-checklist-paper-check" aria-label={"Week "+week}/></span>)}
 </div>;
}
function DayPanel({data,part,term,options,dailyExcluded,sectionExcluded,sample}:{sample:PaperSchedule;data:DayData;part:ChecklistPart;term:boolean;options:Options;dailyExcluded:string[];sectionExcluded:string[]}){
 const continued=part.slices[0]?.section!==0||part.slices[0]?.start!==0;
 const daily=minutes(data.sections.flatMap(s=>s.rows).filter(row=>!dailyExcluded.includes(row.totalGroupId??sampleBlockId(row,"suggested"))));
 const color=sample.dayColors?.[data.day]??checklistDayPalette[Math.max(0,paperDays(sample).indexOf(data.day))%checklistDayPalette.length];
 const periodPanel=(slice:ChecklistPart["slices"][number])=>{
   const section=data.sections[slice.section],rows=section.rows.slice(slice.start,slice.end);
   const showTotal=options.sections&&!sectionExcluded.includes(sectionId(section.period));
   const columns=!term&&section.period==="Morning"?2:1;
   const cut=Math.ceil(rows.length/columns);
   return <div className={"sc-checklist-paper-section"+(section.period==="Afternoon"?" is-afternoon":" is-morning")} data-checklist-section key={slice.section}>
    {term?<div className="sc-checklist-paper-period"><strong>{sectionTitle(section.period)}{slice.start>0?" (cont.)":""}</strong>{showTotal&&<span>{format(minutes(section.rows))}</span>}</div>:showTotal?<div className="sc-weekly-paper-period" title={sectionTitle(section.period)}>{section.period==="Morning"?<Sun size={12} aria-hidden="true"/>:<Sunset size={12} aria-hidden="true"/>}<span>{format(minutes(section.rows))}</span></div>:null}
    {term?rows.map(row=><LessonRow key={row.id} row={row} term={term} options={options}/>):<div className="sc-weekly-paper-lesson-columns" style={{"--weekly-lesson-columns":columns} as CSSProperties}>{Array.from({length:columns},(_,i)=><div className="sc-weekly-paper-lesson-column" key={i}>{rows.slice(i*cut,(i+1)*cut).map(row=><LessonRow key={row.id} row={row} term={term} options={options}/>)}</div>)}</div>}
   </div>;
 };
 return <section className={"sc-checklist-paper-day"+(!term&&part.slices.length===1?" is-single-period":"")} data-checklist-day={part.day} style={{"--check-day-color":color,"--check-day-ink":checklistDayInk(color),...checklistDayTones(color)} as CSSProperties}>
  <header className="sc-checklist-paper-day-head"><div className="sc-checklist-paper-day-label"><strong>{data.day}{continued&&" (cont.)"}</strong>{!term&&options.daily&&<small>{format(daily)}</small>}</div>{term&&weeks.map(week=><span key={week} className={weekClass(week)}>{week}</span>)}</header>
  {term?part.slices.map(periodPanel):<div className="sc-weekly-paper-day-sections">{part.slices.map(periodPanel)}</div>}
 </section>;
}
function Sheet({paper,page,probe=false,capacity=0}:{paper:PaperProps;page:ChecklistPage;probe?:boolean;capacity?:number}){
 const {sample,term,termLabel,portrait,data,options}=paper;
 const columns=1;
 const symbolCount=Number(options.guidance)+Number(options.arrangement);
 const writing=!probe?planPaperWritingSpace(capacity,page.used,options.notes,options.planning):null;
 return <article className={"sc-print-sheet sc-time-paper-sheet sc-time-paper-timed sc-checklist-paper"+(term?" is-term-checklist":" is-weekly-checklist")+(symbolCount?" has-checklist-symbols":"")+(portrait?" is-spread-sheet":"")} style={{"--check-columns":columns,"--check-symbol-width":symbolCount*13+"px"} as CSSProperties}>
  <div className="sc-time-paper-content">
   <SchedulePrintHeader name={paperName(sample)} kind={term?"Term Checklist":"Weekly Checklist"} imprint={paperImprint(sample)}/>
   {term&&<div className="sc-checklist-paper-term">{termLabel?"Term "+termLabel:"Term __________"}<span>Weeks 1–12</span></div>}
   <div className="sc-checklist-paper-body" data-checklist-body>
    {page.columns.map((parts,i)=><div className="sc-checklist-paper-column" key={i}>{parts.map((part,j)=><DayPanel key={part.day+":"+j} {...paper} data={data[part.day]} part={part}/>)}</div>)}
   </div>
   <SamplePaperWritingSpace plan={writing}/>
   {(options.arrangement||options.guidance)&&<footer className="sc-time-paper-footer"><p className="sc-time-paper-legend">{options.arrangement&&("↔ "+paperSharedLabel(sample))}{options.arrangement&&options.guidance&&" · "}{options.guidance&&<><PrintGuidance guidance="Guided"/> Guided · <PrintGuidance guidance="Partly Guided"/> Partly guided</>}</p></footer>}
  </div>
 </article>;
}
function PlanningPrintPanel({section}:{section:PrintPlanningSection}){
 return <section className="sc-agenda-paper-planning"><h3 style={{borderColor:section.color}}>{section.title}</h3>{section.kind==="notes"?(section.notes.trim()?<p>{section.notes}</p>:<div className="sc-agenda-paper-blank-note" aria-hidden="true"/>):<ul>{section.items.length?section.items.map(item=><li key={item.id}>{section.kind==="checklist"?<span className="sc-agenda-paper-planning-check" aria-label={item.done?"Complete":"Incomplete"}>{item.done?"✓":""}</span>:<span aria-hidden="true">•</span>}<span>{item.text}</span></li>):<li>{section.kind==="checklist"?<span className="sc-agenda-paper-planning-check"/>:<span aria-hidden="true">•</span>}<span className="sc-agenda-paper-writing-line"/></li>}</ul>}</section>;
}
function PlanningPrintRow({row}:{row:PrintPlanningRow}){
 return <div className="sc-saved-planning-row"><div className={"sc-agenda-paper-planning-grid"+(row.every(col=>col.sections.length===1)?" is-single-row":"")}>{row.map(col=><div key={col.sections[0]?.id??col.width} className="sc-agenda-paper-planning-column" style={{"--sc-agenda-paper-span":col.width} as CSSProperties}>{col.sections.map(section=><PlanningPrintPanel section={section} key={section.id}/>)}</div>)}</div></div>;
}

function SavedPlanningSheet({paper,portrait}:{paper:PaperProps;portrait:boolean}){
 return <article className={"sc-print-sheet sc-time-paper-sheet sc-time-paper-timed sc-checklist-personal-planning"+(portrait?" is-spread-sheet":"")}><div className="sc-time-paper-content">
  <SchedulePrintHeader name={paperName(paper.sample)} kind="Term Checklist" imprint={paperImprint(paper.sample)}/>
  <div className="sc-checklist-paper-term">{paper.termLabel?"Term "+paper.termLabel:"Term __________"}<span>Planning notes</span></div>
  {paper.sample.planning?.map(group=><section key={group.label} className="sc-saved-planning-group"><h3>{group.label}</h3>{group.rows.map((row,i)=><PlanningPrintRow key={i} row={row}/>)}</section>)}
 </div></article>;
}
type Plan={key:string;portrait:boolean;pages:{paperIndex:number;page:ChecklistPage;capacity:number}[]};
export default function SampleChecklistPrintPreview({sample,additionalSchedules=[],view,shown,preference,sectionPreference,initialOrientation,onOrientationChange,onClose,studentControl,initialDetails}:Props){
 const term=view==="Term Agenda",kind=term?"Term Checklist":"Weekly Checklist";
 const [orientation,setOrientation]=useState<"auto"|SamplePaperOrientation>(initialOrientation??"auto"),[ink,setInk]=useState(false),[termLabel,setTermLabel]=useState("1");
 const [options,setOptions]=useState<Options>({daily:false,sections:true,arrangement:initialDetails?.arrangement??true,guidance:initialDetails?.guidance??true,notes:true,planning:true});
 const [dailyExcluded,setDailyExcluded]=useState(preference.excluded),[sectionExcluded,setSectionExcluded]=useState(sectionPreference.excluded);
 const [plan,setPlan]=useState<Plan|null>(null),[overflow,setOverflow]=useState(false),[measuredKey,setMeasuredKey]=useState("");
 const measureRef=useRef<HTMLDivElement>(null),sheetsRef=useRef<HTMLDivElement>(null),closeRef=useRef<HTMLButtonElement>(null);
 const papers=[sample,...additionalSchedules].map(sample=>({sample,term,termLabel,portrait:false,data:paperDays(sample).map(day=>({day,sections:shown.map(period=>({period,rows:sample.rows.filter(r=>r.day===day&&r.period===period)}))})),options,dailyExcluded,sectionExcluded}));
 const key=JSON.stringify([papers.map(p=>[p.sample.id,paperDays(p.sample),p.sample.rows,p.sample.planning]),view,shown,orientation,ink,termLabel,options,dailyExcluded,sectionExcluded]);
 const matching=plan?.key===key?plan:null;
 const fullParts=(data:DayData[])=>data.map((day,i)=>({day:i,slices:day.sections.map((s,section)=>({section,start:0,end:s.rows.length}))}));
 const planningCount=papers.filter(p=>p.sample.planning?.length).length;
 useEffect(()=>{closeRef.current?.focus({preventScroll:true});},[]);
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose();};window.addEventListener("keydown",handler);return()=>window.removeEventListener("keydown",handler);},[onClose]);
 useEffect(()=>{
  const root=measureRef.current;if(!root)return;let active=true;
  const measure=()=>{
   if(!active)return;
   const candidates:Plan[]=[];
   const groups=new Map<boolean,{paperIndex:number;pages:ChecklistPage[];capacity:number}[]>();
   for(const item of Array.from(root.querySelectorAll<HTMLElement>("[data-checklist-probe]"))){
    const portrait=item.dataset.checklistProbe==="portrait";
    const content=item.querySelector<HTMLElement>(".sc-time-paper-content"),body=item.querySelector<HTMLElement>("[data-checklist-body]");
    if(!content||!body)continue;
    const capacity=Math.floor((portrait?9.75:7.25)*96-(content.getBoundingClientRect().height-body.getBoundingClientRect().height)-8);
    const measured:ChecklistDayMeasure[]=Array.from(body.querySelectorAll<HTMLElement>("[data-checklist-day]")).map(day=>{
     const sections=Array.from(day.querySelectorAll<HTMLElement>("[data-checklist-section]")).map(section=>{
      const rows=Array.from(section.querySelectorAll<HTMLElement>("[data-checklist-row]")).map(row=>row.getBoundingClientRect().height);
      return {height:section.getBoundingClientRect().height,heading:Math.max(0,section.getBoundingClientRect().height-rows.reduce((a,b)=>a+b,0)),rows};
     });
     const height=day.getBoundingClientRect().height;
     return {day:Number(day.dataset.checklistDay),height,heading:Math.max(0,height-sections.reduce((sum,s)=>sum+s.height,0)),sections};
    });
    let pages=planChecklistPages(measured,capacity,1,GAP);
    // For a two-sheet weekly schedule, avoid a single orphan weekday when
    // whole-day 3/2 or 2/3 spreads fit. Never add sheets just for writing space.
    if(!term&&pages?.length===2&&measured.length>=4&&pages.some(p=>p.columns[0].length===1)){
     const balanced=[Math.ceil(measured.length/2),Math.floor(measured.length/2)].map(cut=>{
      const left=planChecklistPages(measured.slice(0,cut),capacity,1,GAP),right=planChecklistPages(measured.slice(cut),capacity,1,GAP);
      return left?.length===1&&right?.length===1?[...left,...right]:null;
     }).find(candidate=>candidate!==null);
     if(balanced)pages=balanced;
    }
    if(pages){const group=groups.get(portrait)??[];group.push({paperIndex:Number(item.dataset.checklistPaperIndex),pages,capacity});groups.set(portrait,group);}
   }
   for(const [portrait,group] of groups)if(group.length===papers.length)candidates.push({key,portrait,pages:group.flatMap(g=>g.pages.map(page=>({paperIndex:g.paperIndex,page,capacity:g.capacity})))});
   const eligible=candidates.filter(c=>orientation==="auto"||c.portrait===(orientation==="portrait"));
   // Prefer fewer sheets; portrait wins a tie for planner-friendly filing.
   eligible.sort((a,b)=>a.pages.length-b.pages.length||Number(b.portrait)-Number(a.portrait));
   const next=eligible[0]??null;
   setPlan(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);setMeasuredKey(key);
  };
  const observer=new ResizeObserver(measure);root.querySelectorAll(".sc-time-paper-content,[data-checklist-day]").forEach(el=>observer.observe(el));measure();void document.fonts.ready.then(measure);return()=>{active=false;observer.disconnect();};
 },[key,orientation,term]);
 useEffect(()=>{
  if(!matching){setOverflow(false);return;}
  const contents=Array.from(sheetsRef.current?.querySelectorAll<HTMLElement>(".sc-checklist-paper .sc-time-paper-content")??[]);
  const measure=()=>setOverflow(contents.some(c=>c.getBoundingClientRect().height>(matching.portrait?9.75:7.25)*96));
  const observer=new ResizeObserver(measure);contents.forEach(c=>observer.observe(c));measure();return()=>observer.disconnect();
 },[matching]);
 const toggle=(field:keyof Options,value:boolean)=>setOptions(old=>({...old,[field]:value}));
 const choose=(values:string[],set:(v:string[])=>void,id:string,checked:boolean)=>set(checked?values.filter(v=>v!==id):[...values,id]);
 return createPortal(<div className={"sc-print-root sc-time-paper-root is-timetable-print sc-checklist-print-root"+(ink?" is-ink-saver":"")+(matching?.portrait?" is-spread":"")} role="dialog" aria-modal="true" aria-label={"Print "+kind} onClick={onClose}>
  <section className="sc-print-preview sc-time-paper-preview" onClick={e=>e.stopPropagation()}>
   <header className="sc-print-toolbar sc-time-editor">
    <div className="sc-time-editor-heading"><div><h2>Print {kind}</h2><p>{papers.length>1?papers.length+" students":paperName(sample)} · {sample.name!==undefined?"Your schedule":"Sample schedule"}</p></div><button ref={closeRef} type="button" aria-label="Close print preview" onClick={onClose}>×</button></div>
    <div className="sc-time-editor-settings">
     <fieldset><legend>Paper</legend>{studentControl}<label className="sc-time-editor-select">Orientation<select value={orientation} onChange={e=>{const value=e.target.value as "auto"|SamplePaperOrientation;setOrientation(value);if(value!=="auto")onOrientationChange?.(value);}}><option value="auto">Automatic</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label>
      <label className="sc-time-editor-select">Appearance<select value={ink?"mono":"color"} onChange={e=>setInk(e.target.value==="mono")}><option value="color">Color</option><option value="mono">Black &amp; white</option></select></label>
      {term&&<label className="sc-time-editor-select">Term<select value={termLabel} onChange={e=>setTermLabel(e.target.value)}><option value="">Blank</option>{[1,2,3].map(t=><option key={t} value={t}>Term {t}</option>)}</select></label>}
     </fieldset>
     <fieldset><legend>Lesson details</legend><label><input type="checkbox" checked={options.arrangement} onChange={e=>toggle("arrangement",e.target.checked)}/>Shared lessons</label><label><input type="checkbox" checked={options.guidance} onChange={e=>toggle("guidance",e.target.checked)}/>Teacher involvement</label><label><input type="checkbox" checked={options.notes} onChange={e=>toggle("notes",e.target.checked)}/>Notes space when it fits</label>{options.notes&&<label><input type="checkbox" checked={options.planning} onChange={e=>toggle("planning",e.target.checked)}/>Include priorities and goals when spacious</label>}</fieldset>
     <fieldset><legend>Time totals</legend>{!term&&<><label><input type="checkbox" checked={options.daily} onChange={e=>toggle("daily",e.target.checked)}/>Daily totals</label>
      {options.daily&&<details className="sc-time-editor-detail"><summary>Include in daily totals</summary>{(sample.totalGroups??sampleBlockDefinitions.filter(def=>shown.includes(def.period))).map(def=><label key={def.id}><input type="checkbox" checked={!dailyExcluded.includes(def.id)} onChange={e=>choose(dailyExcluded,setDailyExcluded,def.id,e.target.checked)}/>{def.title}</label>)}</details>}</>}
      <label><input type="checkbox" checked={options.sections} onChange={e=>toggle("sections",e.target.checked)}/>Section totals</label>
      {options.sections&&<details className="sc-time-editor-detail"><summary>Show section totals for</summary>{shown.map(p=><label key={p}><input type="checkbox" checked={!sectionExcluded.includes(sectionId(p))} onChange={e=>choose(sectionExcluded,setSectionExcluded,sectionId(p),e.target.checked)}/>{sectionTitle(p)}</label>)}</details>}
     </fieldset>
    </div>
    <div className="sc-time-editor-bottom"><p className="sc-time-editor-estimate" role="status">{matching?"Letter · "+(matching.portrait?"portrait":"landscape")+" · "+matching.pages.length+(matching.pages.length===1?" page":" pages")+" estimated"+(planningCount?" + saved planning sheets":""):measuredKey===key?"No safe page fit. Try another orientation.":"Measuring checklist…"}</p>{overflow&&<p className="sc-print-note" role="status">A sheet exceeds the paper area. Try the other orientation.</p>}<button className="sc-print-action" type="button" disabled={!matching||overflow} onClick={()=>window.print()}><Printer size={16} aria-hidden="true"/> Print / Save PDF</button></div>
   </header>
   <div ref={measureRef} className="sc-time-paper-measure" aria-hidden="true">{[true,false].flatMap(portrait=>papers.map((paper,paperIndex)=><div key={String(portrait)+":"+paperIndex} data-checklist-probe={portrait?"portrait":"landscape"} data-checklist-paper-index={paperIndex}><Sheet paper={{...paper,portrait}} page={{columns:[fullParts(paper.data)],used:0}} probe/></div>))}</div>
   <div ref={sheetsRef} className="sc-print-sheets">{matching&&papers.flatMap((paper,paperIndex)=>[...matching.pages.filter(p=>p.paperIndex===paperIndex).map(({page,capacity},i)=><Sheet key={paperIndex+":"+i} paper={{...paper,portrait:matching.portrait}} page={page} capacity={capacity}/>),...(paper.sample.planning?.length?[<SavedPlanningSheet key={paperIndex+":planning"} paper={paper} portrait={matching.portrait}/>]:[])])}</div>
  </section>
 </div>,document.body);
}
