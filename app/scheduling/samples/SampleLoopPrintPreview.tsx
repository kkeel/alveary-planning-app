"use client";
import {useEffect,useRef,useState,type CSSProperties} from "react";
import {createPortal} from "react-dom";
import {Printer} from "lucide-react";
import SchedulePrintHeader from "../SchedulePrintHeader";
import {checklistDayTones} from "../SchedulePresentation";
import {paperName,paperImprint,paperSharedLabel,type PaperSchedule} from "../schedule-paper";
import type {ReactNode} from "react";
import type {SamplePaperOrientation} from "../view-preferences.mjs";
import {planSampleLoopActivities,type SampleLoopActivity,type SampleLoopGroup} from "../sample-loops.mjs";
import {PaperTitle,PrintGuidance} from "./SampleTimePrintPreview";
import {planLoopPrintPages,loopPaperColorMode,type LoopColorOverride,type LoopPrintPage} from "./loop-print.mjs";
import {planPaperWritingSpace} from "./paper-writing.mjs";
import SamplePaperWritingSpace from "./SamplePaperWritingSpace";

type Options={guidance:boolean;arrangement:boolean;totals:boolean;notes:boolean;planning:boolean;colorTreatment:LoopColorOverride};
type AnchorColumns={daily:2|3;afternoon:2|3};
type Plan={key:string;portrait:boolean;pages:LoopPrintPage[];capacity:number;anchorColumns:AnchorColumns};
type Paper={sample:PaperSchedule;groups:SampleLoopGroup[];options:Options;portrait:boolean;anchorColumns:AnchorColumns};
const anchorVariants:AnchorColumns[]=[{daily:2,afternoon:2},{daily:3,afternoon:2},{daily:2,afternoon:3},{daily:3,afternoon:3}];
const GAP=8;
const format=(n:number)=>Math.floor(n/60)?Math.floor(n/60)+"h"+(n%60?" "+n%60+"m":""):n+"m";
const isWide=(id:string)=>id==="daily"||id==="afternoon";
const paperHeight=(portrait:boolean)=>(portrait?9.75:7.25)*96;

function Lesson({activity,options}:{activity:SampleLoopActivity;options:Options}){
 const {row,entries}=activity;
 return <div className="sc-loop-paper-row">
  <span className="sc-time-paper-duration">{row.minutes}m{row.minutesPlus?"+":""}</span>
  <div className="sc-loop-paper-title"><PaperTitle title={row.title}/>{row.note&&<small>{row.note}</small>}</div>
  <span className="sc-loop-paper-symbol">{options.guidance&&(row.guidance==="Guided"||row.guidance==="Partly Guided")&&<PrintGuidance guidance={row.guidance}/>}</span>
  <span className="sc-loop-paper-symbol">{options.arrangement&&row.shared&&<span aria-label="Shared across grades">↔</span>}</span>
  <span className="sc-loop-paper-checks" aria-label={entries.length+" recommended sessions"}>{entries.map(entry=><span className="sc-loop-paper-check" key={entry.id} aria-hidden="true"/>)}</span>
 </div>;
}
function Panel({group,options,anchorColumns}:{group:SampleLoopGroup;options:Options;anchorColumns:AnchorColumns}){
 const colorMode=loopPaperColorMode(group,options.colorTreatment);
 const wide=isWide(group.id),columns=planSampleLoopActivities(group.activities,wide,group.id,group.id==="daily"?anchorColumns.daily:anchorColumns.afternoon);
 const rows=group.activities.flatMap(a=>a.entries),weekly=rows.reduce((sum,row)=>sum+row.minutes,0);
 return <section className={"sc-loop-paper-card"+(colorMode==="full"?" is-full-color":" is-header-color")+(wide?" is-wide":"")+(group.id==="daily"?" is-daily":"")+(group.id==="afternoon"?" is-afternoon":"")} data-loop-card={group.id} style={{"--loop-paper-color":group.color,...checklistDayTones(group.color)} as CSSProperties}>
  <header className="sc-loop-paper-card-heading"><h3>{group.title}</h3>{options.totals&&<span>{format(weekly)}{rows.some(r=>r.minutesPlus)?"+":""}</span>}</header>
  <div className="sc-loop-paper-activities" style={{"--loop-activity-columns":columns.length} as CSSProperties}>
   {columns.map((column,i)=><div className="sc-loop-paper-activity-column" key={i} style={{"--loop-check-width":Math.max(1,...column.map(a=>a.entries.length))*15-3+"px","--loop-guidance-width":options.guidance?"12px":"0px","--loop-shared-width":options.arrangement?"12px":"0px"} as CSSProperties}>{column.map(activity=><Lesson activity={activity} options={options} key={activity.id}/>)}</div>)}
  </div>
 </section>;
}
function Sheet({paper,page,probe=false,capacity=0}:{paper:Paper;page?:LoopPrintPage;probe?:boolean;capacity?:number}){
 const {sample,groups,options,portrait,anchorColumns}=paper;
 const get=(id:string)=>groups.find(g=>g.id===id)!;
 const card=(id:string)=><Panel group={get(id)} options={options} anchorColumns={anchorColumns} key={id}/>;
 const writing=!probe&&page?planPaperWritingSpace(capacity,page.used,options.notes,options.planning):null;
 return <article className={"sc-print-sheet sc-time-paper-sheet sc-time-paper-timed sc-loop-paper"+(portrait?" is-spread-sheet":"")}><div className="sc-time-paper-content">
  <SchedulePrintHeader name={paperName(sample)} kind="Loop Schedule" imprint={paperImprint(sample)}/>
  {probe?<div className="sc-loop-paper-probe-body" data-loop-body>{groups.map(g=>card(g.id))}</div>:page&&<div className="sc-loop-paper-body" data-loop-body>
   {page.top&&card(page.top)}
   {page.columns.some(c=>c.length>0)&&<div className={"sc-loop-paper-stacks"+(page.bottom&&page.columns.every(c=>c.length>0)?" is-balanced":"")}>{page.columns.map((col,i)=><div className="sc-loop-paper-stack" key={i}>{col.map(card)}</div>)}</div>}
   {page.bottom&&card(page.bottom)}
  </div>}
  <SamplePaperWritingSpace plan={writing}/>
  {(options.arrangement||options.guidance)&&<footer className="sc-time-paper-footer"><p className="sc-time-paper-legend">{options.arrangement&&("↔ "+paperSharedLabel(sample))}{options.arrangement&&options.guidance&&" · "}{options.guidance&&<><PrintGuidance guidance="Guided"/> Guided · <PrintGuidance guidance="Partly Guided"/> Partly guided</>}</p></footer>}
 </div></article>;
}

export default function SampleLoopPrintPreview({sample,groups,initialOrientation="portrait",onOrientationChange,onClose,studentControl}:{sample:PaperSchedule;groups:SampleLoopGroup[];initialOrientation?:SamplePaperOrientation;onOrientationChange?:(value:SamplePaperOrientation)=>void;onClose:()=>void;studentControl?:ReactNode}){
 const ordered=[...groups.filter(g=>g.id==="daily"),...groups.filter(g=>!isWide(g.id)),...groups.filter(g=>g.id==="afternoon")];
 const [orientation,setOrientation]=useState<"auto"|SamplePaperOrientation>(initialOrientation),[ink,setInk]=useState(false),[options,setOptions]=useState<Options>({guidance:true,arrangement:true,totals:false,notes:true,planning:true,colorTreatment:"as-shown"});
 const [plan,setPlan]=useState<Plan|null>(null),[measuredKey,setMeasuredKey]=useState(""),[overflow,setOverflow]=useState(false);
 const probeRef=useRef<HTMLDivElement>(null),sheetsRef=useRef<HTMLDivElement>(null),closeRef=useRef<HTMLButtonElement>(null);
 const key=JSON.stringify([sample.id,groups.map(g=>[g.id,g.color,g.colorMode,g.activities.map(a=>a.entries.map(r=>r.id))]),orientation,ink,options]);
 const matching=plan?.key===key?plan:null;
 const paper:Paper={sample,groups:ordered,options,portrait:true,anchorColumns:anchorVariants[0]};
 useEffect(()=>{closeRef.current?.focus({preventScroll:true});},[]);
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose();};window.addEventListener("keydown",handler);return()=>window.removeEventListener("keydown",handler);},[onClose]);
 useEffect(()=>{
  const root=probeRef.current;if(!root)return;let active=true;
  const measure=()=>{
   if(!active)return;
   const candidates:Plan[]=[];
   for(const probe of Array.from(root.querySelectorAll<HTMLElement>("[data-loop-probe]"))){
    const portrait=probe.dataset.loopProbe==="portrait";
    if(orientation!=="auto"&&portrait!==(orientation==="portrait"))continue;
    const content=probe.querySelector<HTMLElement>(".sc-time-paper-content"),body=probe.querySelector<HTMLElement>("[data-loop-body]");
    if(!content||!body)continue;
    const capacity=Math.floor(paperHeight(portrait)-(content.getBoundingClientRect().height-body.getBoundingClientRect().height)-8);
    const measured=Array.from(body.querySelectorAll<HTMLElement>("[data-loop-card]")).map(card=>({id:card.dataset.loopCard!,height:Math.ceil(card.getBoundingClientRect().height)}));
    const pages=planLoopPrintPages(measured,capacity,GAP,portrait?2:3);
    const anchorColumns:AnchorColumns={daily:probe.dataset.loopDailyColumns==="3"?3:2,afternoon:probe.dataset.loopAfternoonColumns==="3"?3:2};
    if(pages?.length)candidates.push({key,portrait,pages,capacity,anchorColumns});
   }
   // Retain the calmer two-column anchors unless an extra column saves a page.
   candidates.sort((a,b)=>a.pages.length-b.pages.length||Number(b.portrait)-Number(a.portrait)||(a.anchorColumns.daily+a.anchorColumns.afternoon)-(b.anchorColumns.daily+b.anchorColumns.afternoon)||a.pages.reduce((n,p)=>n+p.used,0)-b.pages.reduce((n,p)=>n+p.used,0));
   const next=candidates[0]??null;
   setPlan(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);setMeasuredKey(key);
  };
  const observer=new ResizeObserver(measure);root.querySelectorAll(".sc-time-paper-content,[data-loop-card]").forEach(el=>observer.observe(el));measure();void document.fonts.ready.then(measure);return()=>{active=false;observer.disconnect();};
 },[key,orientation]);
 useEffect(()=>{
  if(!matching){setOverflow(false);return;}
  const contents=Array.from(sheetsRef.current?.querySelectorAll<HTMLElement>(".sc-time-paper-content")??[]);
  const measure=()=>setOverflow(contents.some(c=>c.getBoundingClientRect().height>paperHeight(matching.portrait)));
  const observer=new ResizeObserver(measure);contents.forEach(c=>observer.observe(c));measure();return()=>observer.disconnect();
 },[matching]);
 const toggle=(field:Exclude<keyof Options,"colorTreatment">,value:boolean)=>setOptions(old=>({...old,[field]:value}));
 return createPortal(<div className={"sc-print-root sc-time-paper-root is-timetable-print sc-loop-print-root"+(ink?" is-ink-saver":"")+(matching?.portrait?" is-spread":"")} role="dialog" aria-modal="true" aria-label="Print loop schedule" onClick={onClose}>
  <section className="sc-print-preview sc-time-paper-preview" onClick={e=>e.stopPropagation()}>
   <header className="sc-print-toolbar sc-time-editor">
    <div className="sc-time-editor-heading"><div><h2>Print Loop Schedule</h2><p>{paperName(sample)} · {sample.name?"Schedule":"Sample schedule"}</p></div><button ref={closeRef} type="button" aria-label="Close print preview" onClick={onClose}>×</button></div>
    <div className="sc-time-editor-settings">
     <fieldset><legend>Paper</legend>{studentControl}<label className="sc-time-editor-select">Orientation<select value={orientation} onChange={e=>{const value=e.target.value as "auto"|SamplePaperOrientation;setOrientation(value);if(value!=="auto")onOrientationChange?.(value);}}><option value="auto">Automatic</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label><label className="sc-time-editor-select">Appearance<select value={ink?"mono":"color"} onChange={e=>setInk(e.target.value==="mono")}><option value="color">Color</option><option value="mono">Black &amp; white</option></select></label><label className="sc-time-editor-select">Loop color treatment<select value={options.colorTreatment} onChange={e=>setOptions(old=>({...old,colorTreatment:e.target.value as LoopColorOverride}))}><option value="as-shown">As shown</option><option value="header">Title only</option><option value="full">Full block</option></select></label></fieldset>
     <fieldset><legend>Lesson details</legend><label><input type="checkbox" checked={options.arrangement} onChange={e=>toggle("arrangement",e.target.checked)}/>Shared lessons</label><label><input type="checkbox" checked={options.guidance} onChange={e=>toggle("guidance",e.target.checked)}/>Teacher involvement</label><label><input type="checkbox" checked={options.totals} onChange={e=>toggle("totals",e.target.checked)}/>Loop time totals</label><label><input type="checkbox" checked={options.notes} onChange={e=>toggle("notes",e.target.checked)}/>Notes space when it fits</label>{options.notes&&<label><input type="checkbox" checked={options.planning} onChange={e=>toggle("planning",e.target.checked)}/>Include priorities and goals when spacious</label>}</fieldset>
    </div>
    <div className="sc-time-editor-bottom"><p className="sc-time-editor-estimate" role="status">{matching?"Letter · "+(matching.portrait?"portrait":"landscape")+" · "+matching.pages.length+(matching.pages.length===1?" page":" pages")+" estimated":measuredKey===key?"No safe page fit. Try another orientation.":"Measuring loop schedule…"}</p>{overflow&&<p className="sc-print-note" role="status">A sheet exceeds the paper area. Try the other orientation.</p>}<button className="sc-print-action" type="button" disabled={!matching||overflow} onClick={()=>window.print()}><Printer size={16} aria-hidden="true"/> Print / Save PDF</button></div>
   </header>
   <div ref={probeRef} className="sc-time-paper-measure" aria-hidden="true">{[true,false].flatMap(portrait=>(portrait?anchorVariants.slice(0,1):anchorVariants).map(anchorColumns=><div key={`${portrait}-${anchorColumns.daily}-${anchorColumns.afternoon}`} data-loop-probe={portrait?"portrait":"landscape"} data-loop-daily-columns={anchorColumns.daily} data-loop-afternoon-columns={anchorColumns.afternoon}><Sheet paper={{...paper,portrait,anchorColumns}} probe/></div>))}</div>
   <div ref={sheetsRef} className="sc-print-sheets">{matching?.pages.map((page,i)=><Sheet key={i} paper={{...paper,portrait:matching.portrait,anchorColumns:matching.anchorColumns}} page={page} capacity={matching.capacity}/>)}</div>
  </section>
 </div>,document.body);
}
