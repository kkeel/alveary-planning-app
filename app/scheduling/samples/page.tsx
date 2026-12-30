"use client";
import {Suspense,useEffect,useRef,useState,type CSSProperties,type ReactNode} from "react";
import Link from "next/link";
import {useRouter,useSearchParams} from "next/navigation";
import {ArrowLeft,ChevronDown,Sun,Sunset,ChartNoAxesColumn} from "lucide-react";
import {usePlannerAuth} from "../../components/PlannerAuthProvider";
import {ConnectingScreen} from "../../components/ConnectingScreen";
import {subjectColor} from "../../courses/legacy-subject-colors.mjs";
import {days,periods,loadSampleCatalog,sampleCatalogCached,clearSampleCatalog,type Row,type Sample} from "../sample-catalog-client";
import {fitSchedulingToolbar,ResponsiveActivityRow,checklistDayPalette,checklistDayInk,agendaWeekGroups,guidanceGlyph,PeriodFilterControls,ScheduleFormatSelector,GridLessonBody,CompactLessonBody,styleForView,styleViews,type View} from "../SchedulePresentation";
import {initialActivityLayout} from "../organization.mjs";
import type {SchedulePeriodFilter} from "../DailyBoard";
import {PeriodStartField,WeeklyTimeRail,TimetableHeadingTotals} from "../TimetableBoard";
import {CLOCK_SCALE,clockLabel,clockMinute,clockValue} from "../timetable.mjs";
import {projectSampleTimetable,projectSampleBlocks,sampleDefaultMorningStart,sampleTimetableFits,SAMPLE_MORNING_START,SAMPLE_AFTERNOON_START,type SampleTimeSection} from "../sample-time.mjs";
import "../scheduling.css";
import "./samples.css";

type Day=typeof days[number];type Period=typeof periods[number];
const time=(n:number)=>Math.floor(n/60)?Math.floor(n/60)+"h"+(n%60?" "+n%60+"m":""):n+"m";
const total=(rows:Row[])=>rows.reduce((n,r)=>n+r.minutes,0);
const lane=(s:Sample,d:Day,p:Period)=>s.rows.filter(r=>r.day===d&&r.period===p);
const tint=(r:Row)=>({"--sc-subject":subjectColor(r.subject??undefined)} as CSSProperties);
const title=(r:Row)=>r.title;
function Shared({row}:{row:Row}){return row.shared?<span className="sc-inline-pref" role="img" aria-label="Shared across grades" title="Shared across grades">↔</span>:null;}
function Guidance({row}:{row:Row}){return row.guidance?<span className="sc-inline-pref" role="img" aria-label={row.guidance} title={row.guidance}>{guidanceGlyph(row.guidance)}</span>:null;}
function Note({row}:{row:Row}){return row.note?<small className="sc-sample-note">{row.note}</small>:null;}
function Tile({row}:{row:Row}){return <article className="sc-tile" style={tint(row)} title={row.title+" · "+row.minutes+" min"+(row.minutesPlus?"+":"")+(row.note?" · "+row.note:"")}><GridLessonBody title={title(row)} duration={<span className="sc-inline-pref">{row.minutes} min{row.minutesPlus?"+":""}</span>} preferences={row.guidance||row.shared?<div className="sc-card-preferences"><Shared row={row}/><Guidance row={row}/></div>:null}/><Note row={row}/></article>;}
function ListRow({row,agenda=false}:{row:Row;agenda?:boolean}){return <article className="sc-tile sc-activity-list-row" style={tint(row)}><CompactLessonBody title={title(row)} checks={!agenda?<div className="sc-loop-checks"><span className="sc-print-check" aria-hidden="true"/></div>:null} duration={<span className="sc-inline-pref sc-loop-minutes">{row.minutes}m{row.minutesPlus?"+":""}</span>} details={<div className="sc-activity-details"><div className="sc-activity-guidance">{(row.guidance==="Guided"||row.guidance==="Partly Guided")&&<Guidance row={row}/>}</div><div className="sc-activity-combined"><Shared row={row}/></div></div>}/><Note row={row}/></article>;}
function PeriodMeta({rows,period,agenda=false}:{rows:Row[];period:Period;agenda?:boolean}){const Icon=period==="Morning"?Sun:Sunset;return <div className={agenda?"sc-agenda-period-meta":"sc-checklist-period-meta"} title={period==="Morning"?"Morning lessons":"Afternoon work"}><Icon size={13} aria-hidden="true"/><span className="sr-only">{period}: </span>{agenda?<span>{time(total(rows))}</span>:<strong>{time(total(rows))}</strong>}</div>;}
function SampleHeading({grade,period}:{grade:number;period?:Period}){return <div className="sc-checklist-student-heading sc-sample-heading"><h3>Grade {grade}{period&&<span className="sc-single-period-heading">{period==="Morning"?<><Sun size={14}/>Morning Lessons</>:<><Sunset size={14}/>Afternoon Work</>}</span>}</h3><span className="sc-sample-readonly">Read-only sample</span></div>;}
function Grid({sample,shown}:{sample:Sample;shown:readonly Period[]}){return <section className="sc-student-week"><SampleHeading grade={sample.grade} period={shown.length===1?shown[0]:undefined}/><div className="sc-board-scroll" role="region" aria-label="Weekly sample rhythm" tabIndex={0}><div className="sc-board" style={{gridTemplateColumns:"repeat(5,minmax(var(--sc-column-min),1fr))",minWidth:"calc(5 * var(--sc-column-min) + 24px)"}}>
 {days.map(d=><div className="sc-column-heading" key={d}><div className="sc-column-title"><h3>{d}</h3></div></div>)}
 {shown.map(p=><div className="sc-sample-grid-period" key={p}>{p==="Afternoon"&&shown.length===2&&<div className="sc-section-divider" role="heading" aria-level={3}><span>Afternoon Work</span></div>}{days.map(d=>{const rows=lane(sample,d,p);return <div className="sc-day-zone" key={d} aria-label={d+" "+p}><div className="sc-section-total"><span className="sr-only">{p}</span><strong>{time(total(rows))}</strong></div>{rows.map(r=><div key={r.id}><div className="sc-drop-slot"/><Tile row={r}/></div>)}</div>;})}</div>)}
 </div></div></section>;}
function ChecklistPeriod({rows,period}:{rows:Row[];period:Period}){const layout=initialActivityLayout(rows.map(r=>r.id),period==="Morning"?2:1);return <div className="sc-planner-section"><PeriodMeta rows={rows} period={period}/><div className={"sc-layout-board sc-layout-activities sc-layout-activities-"+(period==="Morning"?"two":"one")}><div className="sc-layout-rows">{layout.map((row,i)=><div className="sc-layout-row-wrap" key={i}><ResponsiveActivityRow enabled className="sc-layout-row">{row.map((col,j)=><div className="sc-layout-column" style={{"--sc-layout-span":col.width} as CSSProperties} key={j}>{col.ids.map(id=>{const r=rows.find(r=>r.id===id)!;return <div className="sc-planner-row" key={id}><ListRow row={r}/></div>;})}</div>)}</ResponsiveActivityRow></div>)}</div></div></div>;}
function Checklist({sample,shown}:{sample:Sample;shown:readonly Period[]}){return <section className="sc-student-week sc-planner-sheet sc-checklist-sheet"><SampleHeading grade={sample.grade}/><div className="sc-planner-layout sc-weekly-sidebar-layout"><div className="sc-planner-days">{days.map((d,i)=>{const color=checklistDayPalette[i];return <section className={"sc-planner-day sc-weekly-sidebar-day"+(shown.length===1?" sc-checklist-single-period":"")} key={d}><header className="sc-checklist-day-heading" style={{"--sc-day-color":color,"--sc-day-ink":checklistDayInk(color)} as CSSProperties}><h4><span className="sc-checklist-day-color"><span>{d}</span></span></h4></header>{shown.map(p=><div key={p} className={p==="Morning"?"sc-weekly-morning":"sc-weekly-afternoon"}><ChecklistPeriod rows={lane(sample,d,p)} period={p}/></div>)}</section>;})}</div></div></section>;}
function Term({sample,shown}:{sample:Sample;shown:readonly Period[]}){return <section className="sc-student-week sc-planner-sheet sc-agenda-sheet"><SampleHeading grade={sample.grade}/><div className="sc-planner-layout sc-agenda-layout"><div className="sc-planner-days">{days.map(d=><section className="sc-planner-day sc-agenda-day" key={d}><header className="sc-agenda-day-heading"><div className="sc-agenda-day-title"><h4>{d}</h4>{shown[0]==="Afternoon"&&<span className="sc-agenda-only-period">Afternoon Work</span>}<PeriodMeta rows={lane(sample,d,shown[0])} period={shown[0]} agenda/></div>{agendaWeekGroups(true)}</header><ResponsiveActivityRow enabled className="sc-agenda-content"><div className="sc-layout-column">{shown.map((p,i)=><div className="sc-planner-section sc-agenda-period" key={p}>{i>0&&<div className="sc-agenda-afternoon-heading"><span>Afternoon Work</span><PeriodMeta rows={lane(sample,d,p)} period={p} agenda/></div>}{lane(sample,d,p).map(r=><div key={r.id}><div className="sc-drop-slot"/><div className="sc-planner-row sc-tracking-row"><ListRow row={r} agenda/>{agendaWeekGroups(false,r.title)}</div></div>)}</div>)}</div></ResponsiveActivityRow></section>)}</div></div></section>;}
function SampleTimeTrack({section,cell}:{section:SampleTimeSection;cell:SampleTimeSection["cells"][number]}){
 const ticks=Array.from({length:Math.floor(section.end/10)-Math.ceil(section.start/10)+1},(_,i)=>Math.ceil(section.start/10)*10+i*10);
 return <div className="sc-timetable-track sc-sample-time-track" style={{height:section.height*CLOCK_SCALE,gridTemplateColumns:"minmax(0,1fr)"}} aria-label={cell.day+" "+section.title}>
  {ticks.map(t=><div key={t} className={"sc-timetable-line"+(t%60===0?" is-hour":"")} aria-hidden="true" style={{top:(t-section.start)*CLOCK_SCALE}}/>)}
  {cell.lessons.map(({row,start,end})=><div key={row.id} className={"sc-timetable-cell sc-daily-cell"+(row.minutes<15?" is-short":"")+(row.minutes<8?" is-tiny":"")} style={{gridColumn:1,gridRow:1,alignSelf:"start",marginTop:(start-section.start)*CLOCK_SCALE,height:(end-start)*CLOCK_SCALE}} aria-label={row.title+" · "+clockLabel(start)+" to "+clockLabel(end)}><Tile row={row}/></div>)}
 </div>;
}
function SampleWeekFrame({sample,shown,view,children}:{sample:Sample;shown:readonly Period[];view:"Timetable"|"Blocks";children:ReactNode}){
 const timed=view==="Timetable",columns=(timed?"64px ":"")+"repeat(5,minmax(var(--sc-week-day-min),1fr))";
 return <section className="sc-student-week sc-sample-time-board"><SampleHeading grade={sample.grade} period={shown.length===1?shown[0]:undefined}/>
  <div className="sc-board-scroll sc-week-quick-scroll" role="region" aria-label={"Weekly sample "+view.toLowerCase()} tabIndex={0}><div className={"sc-week-quick-grid"+(timed?" is-timetable":" is-blocks")} style={{minWidth:"calc(5 * var(--sc-week-day-min) + "+(timed?64:0)+"px)"}}>
   <div className="sc-week-quick-headings" style={{gridTemplateColumns:columns}}>{timed&&<div/>}{days.map(day=><h3 key={day} className={"sc-week-quick-day-heading"+(timed?" sc-timetable-total-heading":"")}><span>{day}</span>{timed&&<TimetableHeadingTotals morning={shown.includes("Morning")?time(total(lane(sample,day,"Morning"))):undefined} afternoon={shown.includes("Afternoon")?time(total(lane(sample,day,"Afternoon"))):undefined}/>}</h3>)}</div>
   {children}
  </div></div>
 </section>;
}
function SampleTimetableBoard({sample,shown,morning,afternoon}:{sample:Sample;shown:readonly Period[];morning:number;afternoon:number}){
 const sections=projectSampleTimetable(sample.rows,days,morning,afternoon).filter(s=>shown.includes(s.period));
 return <SampleWeekFrame sample={sample} shown={shown} view="Timetable">
  {sections.map(section=><section key={section.id} aria-label={section.title} className="sc-week-timetable-section">
   <div className="sc-timetable-period-heading sc-week-section-heading"><span className="sc-timetable-period-label">{section.title}</span><span className="sc-timetable-clock" title="Time range and longest day duration">{clockLabel(section.start)} – {clockLabel(section.end)}<span className="sc-sample-section-duration"> · {time(section.height)}</span></span></div>
   <div className="sc-week-section-grid" style={{gridTemplateColumns:"64px repeat(5,minmax(var(--sc-week-day-min),1fr))"}}>
    <WeeklyTimeRail window={{start:section.start,height:section.height}}/>
    {section.cells.map(cell=><div key={cell.day} className="sc-week-section-cell" aria-label={cell.day+" "+section.title}><SampleTimeTrack section={section} cell={cell}/></div>)}
   </div>
  </section>)}
 </SampleWeekFrame>;
}
function SampleBlocksBoard({sample,shown}:{sample:Sample;shown:readonly Period[]}){
 const sections=projectSampleBlocks(sample.rows,days).filter(s=>shown.includes(s.period));
 return <SampleWeekFrame sample={sample} shown={shown} view="Blocks">
  {sections.map(section=><section key={section.id} aria-label={section.title} className="sc-family-block is-named sc-week-block-section sc-sample-time-block" style={{"--sc-block-color":section.color} as CSSProperties}>
   <div className="sc-timetable-period-heading sc-week-section-heading sc-family-block-heading"><span className="sc-family-block-title">{section.title}</span></div>
   <div className="sc-week-section-grid" style={{gridTemplateColumns:"repeat(5,minmax(var(--sc-week-day-min),1fr))"}}>
    {section.cells.map(cell=><div key={cell.day} className="sc-week-section-cell" aria-label={cell.day+" "+section.title}><div className="sc-week-block-duration">{time(cell.minutes)}</div><div className="sc-sample-block-cards">{cell.lessons.map(row=><Tile row={row} key={row.id}/>)}</div></div>)}
   </div>
  </section>)}
 </SampleWeekFrame>;
}
function Loading(){return <ConnectingScreen title="Loading sample schedules" message="Gathering the grade-level schedules."/>;}
export default function SampleSchedulesPage(){return <Suspense fallback={<Loading/>}><SampleViewer/></Suspense>;}
function SampleViewer(){
 const {status,userId,getAccessToken}=usePlannerAuth(),params=useSearchParams(),router=useRouter();
 const [data,setData]=useState<{owner:string;samples:Sample[]}|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 const [view,setView]=useState<View>("Weekly"),[lastChecklist,setLastChecklist]=useState<"Weekly Planner"|"Term Agenda">("Weekly Planner"),[filter,setFilter]=useState<SchedulePeriodFilter>("Both"),[showTotals,setShowTotals]=useState(false);
 const [lastTime,setLastTime]=useState<"Timetable"|"Blocks">("Timetable"),[clockOverrides,setClockOverrides]=useState<Record<string,{morning:number;afternoon:number}>>({}),[clockNotice,setClockNotice]=useState("");
 const toolbar=useRef<HTMLDivElement>(null),formatMenuRef=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{if(status==="checking")return;if(status!=="signed-in"||!userId){clearSampleCatalog();return;}let active=true;setError(false);const cached=attempt===0?sampleCatalogCached(userId):null;if(cached)setData({owner:userId,samples:cached.samples});void loadSampleCatalog(userId,getAccessToken,attempt>0).then(result=>{if(active)setData({owner:userId,samples:result.samples});}).catch(()=>{if(active){setData(null);setError(true);}});return()=>{active=false;};},[status,userId,getAccessToken,attempt]);
 const samples=status==="signed-in"&&userId?(data?.owner===userId?data.samples:sampleCatalogCached(userId)?.samples??null):null;
 const sample=samples?.find(s=>s.grade===Number(params.get("grade")))??samples?.[0];
 useEffect(()=>{const node=toolbar.current;if(!node)return;let active=true;const measure=()=>{if(active)fitSchedulingToolbar(node);};measure();const resize=new ResizeObserver(measure);resize.observe(node);const mutation=new MutationObserver(measure);mutation.observe(node,{subtree:true,childList:true,characterData:true});document.fonts?.ready.then(measure);return()=>{active=false;resize.disconnect();mutation.disconnect();};},[sample,view]);
 useEffect(()=>{const dismiss=(e:PointerEvent)=>{if(formatMenuRef.current?.open&&!formatMenuRef.current.contains(e.target as Node))formatMenuRef.current.open=false;};const escape=(e:KeyboardEvent)=>{if(e.key==="Escape"&&formatMenuRef.current?.open){formatMenuRef.current.open=false;formatMenuRef.current.querySelector("summary")?.focus();}};document.addEventListener("pointerdown",dismiss);document.addEventListener("keydown",escape);return()=>{document.removeEventListener("pointerdown",dismiss);document.removeEventListener("keydown",escape);};},[]);
 if(!samples)return <ConnectingScreen title={error?"Sample schedules temporarily unavailable":"Loading sample schedules"} message={error?"Your saved schedule is unchanged. Please try again.":"Gathering the grade-level schedules."} onRetry={error?()=>setAttempt(n=>n+1):undefined}/>;
 if(!sample)return <div className="sc-page"><h1>Sample Schedules</h1><p>No complete samples are available for review yet.</p><Link href="/scheduling/dashboard">Back to Scheduling</Link></div>;
 const shown=filter==="Both"?periods:[filter];const style=styleForView(view);
 const hasSharedMetadata=sample.rows.every(row=>typeof row.shared==="boolean");
 const afternoon=clockOverrides[sample.id]?.afternoon??SAMPLE_AFTERNOON_START;
 const defaultMorning=sampleDefaultMorningStart(sample.rows,days,afternoon);
 const morning=clockOverrides[sample.id]?.morning??defaultMorning;
 const validTime=sampleTimetableFits(sample.rows,days,morning,afternoon);
 const changeClock=(period:Period,value:string)=>{const minute=clockMinute(value);if(minute===null)return;const m=period==="Morning"?minute:morning,a=period==="Afternoon"?minute:afternoon;
  if(!sampleTimetableFits(sample.rows,days,m,a)){setClockNotice("Choose start times that fit every day’s lessons before Afternoon Work and before midnight.");return;}
  setClockNotice("");setClockOverrides(current=>({...current,[sample.id]:{morning:m,afternoon:a}}));
 };
 const chooseGrade=(grade:string)=>{setClockNotice("");router.replace("/scheduling/samples?grade="+grade,{scroll:false});};
 return <div className="sc-page sc-compact sc-sample-page">
 <h1>Sample Schedules</h1><p className="lead">Explore suggested weekly rhythms for each grade.</p>
 <div ref={toolbar} className="sc-toolbar"><Link href="/scheduling/dashboard" className="sc-toolbar-neutral sc-sample-back"><ArrowLeft size={15} aria-hidden="true"/><span>Scheduling</span></Link><div className="sc-sample-grade"><select className="sc-toolbar-neutral" aria-label="Sample grade" value={sample.grade} onChange={e=>chooseGrade(e.target.value)}>{samples.map(s=><option key={s.id} value={s.grade}>Grade {s.grade}</option>)}</select><ChevronDown size={14} aria-hidden="true"/></div>
 <div className="sc-schedule-style-controls"><ScheduleFormatSelector scheduleStyle={style} chooseStyle={next=>setView(next==="Grid"?"Weekly":next==="Time"?lastTime:lastChecklist)} formatMenuRef={formatMenuRef} allowLoops={false}/><div className="sc-tabs sc-view-switch" role="group" aria-label={(style==="Grid"?"Rhythm":style)+" view"}>{style!=="Loops"&&styleViews[style].filter(option=>option.value!=="Daily").map(option=><button key={option.value} type="button" title={option.description} aria-pressed={view===option.value} onClick={()=>{setView(option.value);if(option.value==="Weekly Planner"||option.value==="Term Agenda")setLastChecklist(option.value);if(option.value==="Timetable"||option.value==="Blocks")setLastTime(option.value);}}>{option.label}</button>)}</div></div>
 <PeriodFilterControls value={filter} onChange={setFilter}/><div className="sc-toolbar-right"><button type="button" aria-label="Time Summary" aria-expanded={showTotals} onClick={()=>setShowTotals(v=>!v)}><ChartNoAxesColumn size={15} aria-hidden="true"/><span className="sc-toolbar-action-label">Time Summary</span></button></div></div>
 {showTotals&&<div className="sc-totals-scroll"><table className="sc-totals"><caption>Time Summary · Grade {sample.grade}</caption><thead><tr><th scope="col">Period</th>{days.map(d=><th key={d} scope="col">{d.slice(0,3)}</th>)}<th scope="col">Week</th></tr></thead><tbody>{shown.map(p=><tr key={p}><th scope="row">{p}</th>{days.map(d=><td key={d}>{time(total(lane(sample,d,p)))}</td>)}<td>{time(total(sample.rows.filter(r=>r.period===p)))}</td></tr>)}</tbody></table></div>}
 {sample.notes&&<p className="sc-sample-note">{sample.notes}</p>}
 {view==="Timetable"&&<div className="sc-sample-time-options"><div className="sc-sample-starts"><span>Example start times:</span><span>Morning <PeriodStartField section="Morning" goal={clockValue(morning)} actual={morning} onChange={value=>changeClock("Morning",value)}/></span><span>Afternoon <PeriodStartField section="Afternoon" goal={clockValue(afternoon)} actual={afternoon} onChange={value=>changeClock("Afternoon",value)}/></span></div>{clockNotice?<span role="status">{clockNotice}</span>:morning===defaultMorning&&defaultMorning<SAMPLE_MORNING_START?<span>Earlier morning start to fit all lessons before Afternoon Work.</span>:null}</div>}
 {view==="Blocks"&&!hasSharedMetadata&&<p role="status">Refresh sample data to see suggested teaching blocks.</p>}
 <div className="sc-layout sc-no-desk"><div className="sc-workspace">{view==="Weekly"?<Grid sample={sample} shown={shown}/>:view==="Weekly Planner"?<Checklist sample={sample} shown={shown}/>:view==="Term Agenda"?<Term sample={sample} shown={shown}/>:view==="Timetable"?validTime?<SampleTimetableBoard sample={sample} shown={shown} morning={morning} afternoon={afternoon}/>:<p role="status">Choose suitable example start times to fit this grade’s lessons within the day.</p>:view==="Blocks"&&hasSharedMetadata?<SampleBlocksBoard sample={sample} shown={shown}/>:null}</div></div></div>;
}
