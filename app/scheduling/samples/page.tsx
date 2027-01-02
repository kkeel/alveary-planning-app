"use client";
import {Suspense,useEffect,useRef,useState,type CSSProperties,type ReactNode} from "react";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {ArrowLeft,ChevronDown,Sun,Sunset,ChartNoAxesColumn,Printer,RectangleVertical,RectangleHorizontal} from "lucide-react";
import {usePlannerAuth} from "../../components/PlannerAuthProvider";
import {ConnectingScreen} from "../../components/ConnectingScreen";
import {subjectColor} from "../../courses/legacy-subject-colors.mjs";
import {days,periods,loadSampleCatalog,sampleCatalogCached,clearSampleCatalog,type Row,type Sample} from "../sample-catalog-client";
import {fitSchedulingToolbar,ResponsiveActivityRow,LoopActivityLine,checklistDayPalette,checklistDayInk,checklistDayTones,agendaWeekGroups,guidanceGlyph,PeriodFilterControls,ScheduleFormatSelector,ScheduleCounterpartLink,GridLessonBody,CompactLessonBody,ScheduleAppearanceSelect,useScheduleAppearance,styleForView,styleViews,type View} from "../SchedulePresentation";
import {projectSampleLoops,planSampleLoopColumns,planSampleLoopActivities,type SampleLoopActivity,type SampleLoopGroup} from "../sample-loops.mjs";
import type {SchedulePeriodFilter} from "../DailyBoard";
import {PeriodStartField,WeeklyTimeRail} from "../TimetableBoard";
import {CLOCK_SCALE,clockLabel,clockMinute,clockValue} from "../timetable.mjs";
import {projectSampleTimetable,projectSampleBlocks,sampleBlockDefinitions,sampleBlockId,sampleDefaultMorningStart,sampleTimetableFits,SAMPLE_MORNING_START,SAMPLE_AFTERNOON_START,type SampleTimeSection} from "../sample-time.mjs";
import {DailyTotal,useDailyTotalPreference,type DailyTotalPreference} from "../DailyTotal";
import {SectionTitle,type DisplaySection} from "../SectionTitle";
import {schedulingPreferenceKey,sampleViewPreferenceKey,readSampleViewPreferences,writeSampleViewPreferences,resolveSampleGrade,sampleEntryPreferences,consumeScheduleEntryStyle,type SampleViewPreferences,type SamplePaperOrientation} from "../view-preferences.mjs";
import SampleTimePrintPreview from "./SampleTimePrintPreview";
import SampleChecklistPrintPreview from "./SampleChecklistPrintPreview";
import SampleLoopPrintPreview from "./SampleLoopPrintPreview";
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
function Tile({row,rhythm=false,timed=false}:{row:Row;rhythm?:boolean;timed?:boolean}){return <article className={"sc-tile"+(rhythm?" sc-rhythm-card":"")+(timed?" sc-timetable-appearance-card":"")} style={tint(row)} title={row.title+" · "+row.minutes+" min"+(row.minutesPlus?"+":"")+(row.note?" · "+row.note:"")}><GridLessonBody title={title(row)} duration={<span className="sc-inline-pref">{row.minutes} min{row.minutesPlus?"+":""}</span>} preferences={row.guidance||row.shared?<div className="sc-card-preferences"><Shared row={row}/><Guidance row={row}/></div>:null}/><Note row={row}/></article>;}
function ListRow({row,agenda=false}:{row:Row;agenda?:boolean}){return <article className="sc-tile sc-activity-list-row" style={tint(row)}><CompactLessonBody title={title(row)} checks={!agenda?<div className="sc-loop-checks"><span className="sc-print-check" aria-hidden="true"/></div>:null} duration={<span className="sc-inline-pref sc-loop-minutes">{row.minutes}m{row.minutesPlus?"+":""}</span>} details={<div className="sc-activity-details"><div className="sc-activity-guidance">{(row.guidance==="Guided"||row.guidance==="Partly Guided")&&<Guidance row={row}/>}</div><div className="sc-activity-combined"><Shared row={row}/></div></div>}/><Note row={row}/></article>;}
function SampleLoopRow({activity}:{activity:SampleLoopActivity}){
 const {row,entries}=activity;
 return <article className="sc-tile sc-activity-list-row sc-loop-completion-activity"><LoopActivityLine><div className="sc-loop-lesson-info"><strong><span className="sc-inline-pref sc-loop-minutes">{row.minutes}m{row.minutesPlus?"+":""}</span><span className="sc-activity-title" title={row.title}>{row.title}</span></strong><div className="sc-activity-details"><div className="sc-activity-guidance">{(row.guidance==="Guided"||row.guidance==="Partly Guided")&&<Guidance row={row}/>}</div><div className="sc-activity-combined"><Shared row={row}/></div></div></div><div className="sc-loop-checks" role="img" aria-label={entries.length+" recommended weekly "+(entries.length===1?"session":"sessions")} title={entries.length+" recommended weekly "+(entries.length===1?"session":"sessions")}>{entries.map(entry=><span key={entry.id} className="sc-print-check" aria-hidden="true"/>)}</div></LoopActivityLine><Note row={row}/></article>;
}
function SampleLoopPanel({group,wide=false,orientation="portrait"}:{group:SampleLoopGroup;wide?:boolean;orientation?:SamplePaperOrientation}){
 const daily=group.id==="daily";
 const columns=planSampleLoopActivities(group.activities,wide,group.id,orientation==="landscape"&&group.activities.length>=9?3:2);
 return <section className={"sc-list-section sc-loop-zone sc-sample-loop-panel"+(daily?" sc-loop-daily":"")+(group.colorMode==="full"?" sc-loop-full-color":" sc-loop-header-color")+(wide?" is-wide":"")} style={{"--sc-loop-color":group.color,...checklistDayTones(group.color)} as CSSProperties}><div className="sc-view-heading"><div className="sc-loop-heading-main"><h3 title={group.title==="World Studies"?"History, Geography & Science":group.title==="Literature & Mod. Lang."?"Literature & Modern Language":undefined}>{group.title}</h3></div></div><div className={"sc-layout-board sc-layout-activities sc-layout-activities-"+(columns.length>1?"custom":"one")}><div className="sc-layout-rows"><div className="sc-layout-row-wrap"><ResponsiveActivityRow enabled wrapInsteadOfStack={wide} className="sc-layout-row">{columns.map((col,j)=><div className="sc-layout-column" key={j} style={{"--sc-layout-span":6/columns.length} as CSSProperties}>{col.map(activity=><SampleLoopRow activity={activity} key={activity.id}/>)}</div>)}</ResponsiveActivityRow></div></div></div></section>;
}
function SampleLoopColumns({groups,fill=false,orientation}:{groups:SampleLoopGroup[];fill?:boolean;orientation:SamplePaperOrientation}){
 if(!groups.length)return null;
 const columns=planSampleLoopColumns(groups,orientation==="landscape"?3:2);
 return <div className={"sc-sample-loop-columns"+(columns.length===1?" is-single":columns.length===3?" is-three":"")+(fill&&columns.length>1?" is-balanced":"")}>{columns.map((column,i)=><div className="sc-sample-loop-column" key={i}>{column.map(group=><SampleLoopPanel group={group} key={group.id} wide={columns.length===1}/>)}</div>)}</div>;
}
function SampleLoops({sample,groups,orientation,onOrientationChange}:{sample:Sample;groups:SampleLoopGroup[];orientation:SamplePaperOrientation;onOrientationChange:(value:SamplePaperOrientation)=>void}){
 const daily=groups.find(g=>g.id==="daily"),afternoon=groups.find(g=>g.id==="afternoon"),rotations=groups.filter(g=>g.id!=="daily"&&g.id!=="afternoon");
 return <section className={"sc-student-week sc-sample-loops sc-sample-paper-canvas is-"+orientation}><SampleHeading grade={sample.grade} orientation={orientation} onOrientationChange={onOrientationChange}/><div className="sc-sample-loop-grid">{daily&&<SampleLoopPanel group={daily} wide orientation={orientation}/>}<SampleLoopColumns groups={rotations} fill={!!afternoon} orientation={orientation}/>{afternoon&&<SampleLoopPanel group={afternoon} wide orientation={orientation}/>}</div>{!groups.length&&<p>No lessons in this period.</p>}</section>;
}
function SampleLoopTimeSummary({grade,groups,shown}:{grade:number;groups:SampleLoopGroup[];shown:readonly Period[]}){
 const groupRows=(group:SampleLoopGroup)=>group.activities.flatMap(a=>a.entries);
 const all=groups.flatMap(groupRows);
 const label=(rows:Row[])=>time(total(rows))+(rows.some(r=>r.minutesPlus)?"+":"");
 return <div className="sc-totals-scroll"><table className="sc-totals"><caption>Time Summary · Grade {grade}</caption><thead><tr><th scope="col">Loop</th>{shown.map(p=><th key={p} scope="col">{p}</th>)}<th scope="col">Week</th></tr></thead><tbody>{groups.map(group=><tr key={group.id}><th scope="row">{group.title}</th>{shown.map(p=><td key={p}>{label(groupRows(group).filter(r=>r.period===p))}</td>)}<td>{label(groupRows(group))}</td></tr>)}</tbody><tfoot><tr><th scope="row">Total</th>{shown.map(p=><td key={p}>{label(all.filter(r=>r.period===p))}</td>)}<td>{label(all)}</td></tr></tfoot></table></div>;
}
function PeriodMeta({rows,period,agenda=false}:{rows:Row[];period:Period;agenda?:boolean}){const Icon=period==="Morning"?Sun:Sunset;return <div className={agenda?"sc-agenda-period-meta":"sc-checklist-period-meta"} title={period==="Morning"?"Morning lessons":"Afternoon work"}>{!agenda&&<Icon size={13} aria-hidden="true"/>}<span className="sr-only">{period}: </span>{agenda?<span>{time(total(rows))}</span>:<strong>{time(total(rows))}</strong>}</div>;}
function SampleHeading({grade,period,orientation,onOrientationChange}:{grade:number;period?:Period;orientation?:SamplePaperOrientation;onOrientationChange?:(value:SamplePaperOrientation)=>void}){return <div className="sc-checklist-student-heading sc-sample-heading"><h3>Grade {grade}{period&&<span className="sc-single-period-heading">{period==="Morning"?<><Sun size={14}/>Morning Lessons</>:<><Sunset size={14}/>Afternoon Work</>}</span>}</h3>{orientation&&onOrientationChange&&<div className="sc-sample-paper-orientation" role="group" aria-label="Paper orientation">{(["portrait","landscape"] as const).map(value=>{const Icon=value==="portrait"?RectangleVertical:RectangleHorizontal;const label=value==="portrait"?"Portrait":"Landscape";return <button type="button" key={value} aria-label={label} title={label} aria-pressed={orientation===value} onClick={()=>onOrientationChange(value)}><Icon size={18} aria-hidden="true"/></button>;})}</div>}</div>;}
function Grid({sample,shown}:{sample:Sample;shown:readonly Period[]}){return <section className="sc-student-week"><SampleHeading grade={sample.grade} period={shown.length===1?shown[0]:undefined}/><div className="sc-board-scroll" role="region" aria-label="Weekly sample rhythm" tabIndex={0}><div className="sc-board" style={{gridTemplateColumns:"repeat(5,minmax(var(--sc-column-min),1fr))",minWidth:"calc(5 * var(--sc-column-min) + 24px)"}}>
 {days.map(d=><div className="sc-column-heading" key={d}><div className="sc-column-title"><h3>{d}</h3></div></div>)}
 {shown.map(p=><div className="sc-sample-grid-period" key={p}>{p==="Afternoon"&&shown.length===2&&<div className="sc-section-divider" role="heading" aria-level={3}><span>Afternoon Work</span></div>}{days.map(d=>{const rows=lane(sample,d,p);return <div className="sc-day-zone" key={d} aria-label={d+" "+p}><div className="sc-section-total"><span className="sr-only">{p}</span><strong>{time(total(rows))}</strong></div>{rows.map(r=><div key={r.id}><div className="sc-drop-slot"/><Tile row={r} rhythm/></div>)}</div>;})}</div>)}
 </div></div></section>;}
function ChecklistPeriod({rows,period}:{rows:Row[];period:Period}){
 const columns=period==="Morning"?2:1,cut=Math.ceil(rows.length/columns);
 return <div className="sc-planner-section"><PeriodMeta rows={rows} period={period}/><div className="sc-sample-weekly-lesson-columns" style={{"--sample-weekly-columns":columns} as CSSProperties}>
  {Array.from({length:columns},(_,i)=>{const column=rows.slice(i*cut,(i+1)*cut);return <div className="sc-sample-weekly-lesson-column" key={i}>
   {column.map(row=><article className="sc-sample-weekly-lesson" key={row.id}>
    <span className="sc-print-check" aria-hidden="true"/>
    <span className="sc-sample-weekly-minutes">{row.minutes}m{row.minutesPlus?"+":""}</span>
    <div className="sc-sample-weekly-lesson-title">{row.title}<Note row={row}/></div>
    <span className="sc-sample-weekly-symbols"><span className="sc-sample-weekly-guidance">{(row.guidance==="Guided"||row.guidance==="Partly Guided")&&<Guidance row={row}/>}</span><span className="sc-sample-weekly-shared"><Shared row={row}/></span></span>
   </article>)}
  </div>;})}
 </div></div>;
}
function Checklist({sample,shown,orientation,onOrientationChange}:{sample:Sample;shown:readonly Period[];orientation:SamplePaperOrientation;onOrientationChange:(value:SamplePaperOrientation)=>void}){return <section className={"sc-student-week sc-planner-sheet sc-checklist-sheet sc-sample-paper-canvas is-"+orientation}><SampleHeading grade={sample.grade} orientation={orientation} onOrientationChange={onOrientationChange}/><div className="sc-planner-layout sc-weekly-sidebar-layout"><div className="sc-planner-days">{days.map((d,i)=>{const color=checklistDayPalette[i];return <section className={"sc-planner-day sc-weekly-sidebar-day"+(shown.length===1?" sc-checklist-single-period":"")} key={d}><header className="sc-checklist-day-heading" style={{"--sc-day-color":color,"--sc-day-ink":checklistDayInk(color)} as CSSProperties}><h4><span className="sc-checklist-day-color"><span>{d}</span></span></h4></header>{shown.map(p=><div key={p} className={p==="Morning"?"sc-weekly-morning":"sc-weekly-afternoon"}><ChecklistPeriod rows={lane(sample,d,p)} period={p}/></div>)}</section>;})}</div></div></section>;}
function Term({sample,shown}:{sample:Sample;shown:readonly Period[]}){return <section className="sc-student-week sc-planner-sheet sc-agenda-sheet"><SampleHeading grade={sample.grade}/><div className="sc-planner-layout sc-agenda-layout"><div className="sc-planner-days"><div className="sc-agenda-weeks-caption">Weeks 1–12</div>{days.map((d,i)=><section className="sc-planner-day sc-agenda-day" key={d} style={{"--sc-agenda-day-color":checklistDayPalette[i],...checklistDayTones(checklistDayPalette[i])} as CSSProperties}><header className="sc-agenda-day-heading"><div className="sc-agenda-day-title"><h4>{d}</h4></div>{agendaWeekGroups(true)}</header><ResponsiveActivityRow enabled className="sc-agenda-content"><div className="sc-layout-column">{shown.map(p=><div className={"sc-planner-section sc-agenda-period"+(p==="Afternoon"?" is-afternoon":" is-morning")} key={p}><div className="sc-agenda-afternoon-heading"><span>{p==="Morning"?"Morning":"Afternoon Work"}</span><PeriodMeta rows={lane(sample,d,p)} period={p} agenda/></div>{lane(sample,d,p).map(r=><div key={r.id}><div className="sc-drop-slot"/><div className="sc-planner-row sc-tracking-row"><ListRow row={r} agenda/>{agendaWeekGroups(false,r.title)}</div></div>)}</div>)}</div></ResponsiveActivityRow></section>)}</div></div></section>;}
function SampleTimeTrack({section,cell}:{section:SampleTimeSection;cell:SampleTimeSection["cells"][number]}){
 const ticks=Array.from({length:Math.floor(section.end/10)-Math.ceil(section.start/10)+1},(_,i)=>Math.ceil(section.start/10)*10+i*10);
 return <div className="sc-timetable-track sc-sample-time-track" style={{height:section.height*CLOCK_SCALE,gridTemplateColumns:"minmax(0,1fr)"}} aria-label={cell.day+" "+section.title}>
  {ticks.map(t=><div key={t} className={"sc-timetable-line"+(t%60===0?" is-hour":"")} aria-hidden="true" style={{top:(t-section.start)*CLOCK_SCALE}}/>)}
  {cell.lessons.map(({row,start,end})=><div key={row.id} className={"sc-timetable-cell sc-daily-cell"+(row.minutes<15?" is-short":"")+(row.minutes<8?" is-tiny":"")} style={{gridColumn:1,gridRow:1,alignSelf:"start",marginTop:(start-section.start)*CLOCK_SCALE,height:(end-start)*CLOCK_SCALE}} aria-label={row.title+" · "+clockLabel(start)+" to "+clockLabel(end)}><Tile row={row} timed/></div>)}
 </div>;
}
function SampleWeekFrame({sample,view,shown,preference,children}:{sample:Sample;view:"Timetable"|"Blocks";shown:readonly Period[];preference:DailyTotalPreference;children:ReactNode}){
 const timed=view==="Timetable";
 return <section className="sc-student-week sc-sample-time-board">
  <div className={timed?"sc-sample-time-title":undefined}><SampleHeading grade={sample.grade}/></div>
  <div className="sc-board-scroll sc-week-quick-scroll" role="region" aria-label={"Read-only weekly sample "+view.toLowerCase()} tabIndex={0}><div className={"sc-week-quick-grid"+(timed?" is-timetable":" is-blocks")}>
   <div className="sc-week-quick-headings sc-sample-week-grid">{timed&&<div/>}{days.map(day=><h3 key={day} className="sc-week-quick-day-heading sc-timetable-total-heading"><span>{day}</span><DailyTotal label={day} minutes={total(sample.rows.filter(r=>r.day===day&&shown.includes(r.period)&&!preference.excluded.includes(sampleBlockId(r,"suggested"))))} options={sampleBlockDefinitions} preference={preference}/></h3>)}</div>
   {children}
  </div></div>
 </section>;
}
function SampleSectionHeading({title,cells,sectionId,sectionPreference,options,notice}:{title:string;cells:readonly {day:Day;minutes:number}[];sectionId:string;sectionPreference:DailyTotalPreference;options:readonly DisplaySection[];notice:string}){
 return <div className="sc-timetable-period-heading sc-week-section-heading sc-sample-week-grid">
  <span className="sc-sample-section-title sc-timetable-period-label"><SectionTitle title={title} sectionId={sectionId} preference={sectionPreference} options={options} notice={notice}/></span>
  {!sectionPreference.excluded.includes(sectionId)&&cells.map((cell,i)=><span key={cell.day} className="sc-sample-section-total" style={{gridColumn:i+2,gridRow:2}} title={cell.day+" "+title+" total"}><span className="sr-only">{cell.day} {title}: </span>{time(cell.minutes)}</span>)}
 </div>;
}
function SampleTimetableBoard({sample,shown,morning,afternoon,preference,sectionPreference,onClockChange,clockNotice}:{sample:Sample;shown:readonly Period[];morning:number;afternoon:number;preference:DailyTotalPreference;sectionPreference:DailyTotalPreference;onClockChange:(period:Period,value:string)=>void;clockNotice:string}){
 const allSections=projectSampleTimetable(sample.rows,days,morning,afternoon);
 const sections=allSections.filter(s=>shown.includes(s.period));
 const options=allSections.map(s=>({...s,startControl:<PeriodStartField section={s.title} goal={clockValue(s.start)} actual={s.start} onChange={value=>onClockChange(s.period,value)}/>}));
 return <SampleWeekFrame sample={sample} view="Timetable" shown={shown} preference={preference}>
  {sections.map(section=><section key={section.id} aria-label={section.title} className="sc-week-timetable-section">
   <SampleSectionHeading title={section.title} cells={section.cells} sectionId={section.id} sectionPreference={sectionPreference} options={options} notice={clockNotice}/>
   <div className="sc-week-section-grid sc-sample-week-grid">
    <WeeklyTimeRail window={{start:section.start,height:section.height}}/>
    {section.cells.map(cell=><div key={cell.day} className="sc-week-section-cell" aria-label={cell.day+" "+section.title}><SampleTimeTrack section={section} cell={cell}/></div>)}
   </div>
  </section>)}
 </SampleWeekFrame>;
}
function SampleBlocksBoard({sample,shown,preference,sectionPreference}:{sample:Sample;shown:readonly Period[];preference:DailyTotalPreference;sectionPreference:DailyTotalPreference}){
 const allSections=projectSampleBlocks(sample.rows,days);
 const sections=allSections.filter(s=>shown.includes(s.period));
 return <SampleWeekFrame sample={sample} view="Blocks" shown={shown} preference={preference}>
  {sections.map(section=><section key={section.id} aria-label={section.title} className="sc-family-block is-named sc-week-block-section sc-sample-time-block" style={{"--sc-block-color":section.color} as CSSProperties}>
   <div className="sc-timetable-period-heading sc-week-section-heading sc-family-block-heading"><span className="sc-family-block-title"><SectionTitle title={section.title} sectionId={section.id} preference={sectionPreference} options={allSections}/></span></div>
   <div className="sc-week-section-grid sc-sample-week-grid">
    {section.cells.map(cell=><div key={cell.day} className="sc-week-section-cell" aria-label={cell.day+" "+section.title}>{!sectionPreference.excluded.includes(section.id)&&<div className="sc-week-block-duration" title={cell.day+" "+section.title+" total"}>{time(cell.minutes)}</div>}<div className="sc-sample-block-cards">{cell.lessons.map(row=><Tile row={row} key={row.id}/>)}</div></div>)}
   </div>
  </section>)}
 </SampleWeekFrame>;
}
function Loading(){return <ConnectingScreen title="Loading sample schedules" message="Gathering the grade-level schedules."/>;}
export default function SampleSchedulesPage(){return <Suspense fallback={<Loading/>}><SampleViewer/></Suspense>;}
function samplePreferenceStorage(){try{return window.localStorage;}catch{return null;}}
function SampleViewer(){
 const {status,userId}=usePlannerAuth();
 const [loaded,setLoaded]=useState<{owner:string;preferences:SampleViewPreferences}|null>(null);
 useEffect(()=>{
  if(status==="checking")return;
  if(status!=="signed-in"||!userId){clearSampleCatalog();setLoaded(null);return;}
  setLoaded({owner:userId,preferences:readSampleViewPreferences(samplePreferenceStorage(),sampleViewPreferenceKey(userId))});
 },[status,userId]);
 if(status!=="signed-in"||!userId||!loaded||loaded.owner!==userId)return <Loading/>;
 return <SampleViewerContent key={userId} savedPreferences={loaded.preferences}/>;
}
function SampleViewerContent({savedPreferences}:{savedPreferences:SampleViewPreferences}){
 const {status,userId,getAccessToken}=usePlannerAuth(),params=useSearchParams();
 const requestedView=params.get("view");
 const [scheduleAppearance,setScheduleAppearance]=useScheduleAppearance(schedulingPreferenceKey(userId));
 const initialPreferences=useRef(sampleEntryPreferences(requestedView,savedPreferences)).current;
 const previousViewRequest=useRef(requestedView);
 const [data,setData]=useState<{owner:string;samples:Sample[]}|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 const [view,setView]=useState<View>(initialPreferences.view),[lastChecklist,setLastChecklist]=useState<"Weekly Planner"|"Term Agenda">(initialPreferences.lastChecklist),[filter,setFilter]=useState<SchedulePeriodFilter>(initialPreferences.filter),[showTotals,setShowTotals]=useState(false),[showPrint,setShowPrint]=useState(false);
 const [loopPaperOrientation,setLoopPaperOrientation]=useState<SamplePaperOrientation>(initialPreferences.loopPaperOrientation),[weeklyPaperOrientation,setWeeklyPaperOrientation]=useState<SamplePaperOrientation>(initialPreferences.weeklyPaperOrientation);
 const [lastTime,setLastTime]=useState<"Timetable"|"Blocks">(initialPreferences.lastTime),[lastGrade,setLastGrade]=useState(initialPreferences.grade),[clockOverrides,setClockOverrides]=useState<Record<string,{morning:number;afternoon:number}>>({}),[clockNotice,setClockNotice]=useState("");
 const totalPreference=useDailyTotalPreference(userId?"alveary:sample-daily-totals:"+userId:null);
 const sectionPreference=useDailyTotalPreference(userId?"alveary:sample-section-totals:"+userId:null);
 const toolbar=useRef<HTMLDivElement>(null),formatMenuRef=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{if(status==="checking")return;if(status!=="signed-in"||!userId){clearSampleCatalog();return;}let active=true;setError(false);const cached=attempt===0?sampleCatalogCached(userId):null;if(cached)setData({owner:userId,samples:cached.samples});void loadSampleCatalog(userId,getAccessToken,attempt>0).then(result=>{if(active)setData({owner:userId,samples:result.samples});}).catch(()=>{if(active){setData(null);setError(true);}});return()=>{active=false;};},[status,userId,getAccessToken,attempt]);
 const samples=status==="signed-in"&&userId?(data?.owner===userId?data.samples:sampleCatalogCached(userId)?.samples??null):null;
 // Exact links choose the matching sample before rendering; grade browsing remains local.
 useEffect(()=>{
  if(previousViewRequest.current!==requestedView){
   previousViewRequest.current=requestedView;
   if(requestedView){
    const next=sampleEntryPreferences(requestedView,{...initialPreferences,view:view==="Daily"?"Weekly":view,lastChecklist,lastTime});
    setView(next.view);setLastChecklist(next.lastChecklist);setLastTime(next.lastTime);
   }
  }
  if(!requestedView||!samples)return;
  const cleaned=consumeScheduleEntryStyle(window.location.href);
  if(cleaned!==null)window.history.replaceState(null,"",cleaned);
 },[requestedView,samples]);
 const selectedGrade=resolveSampleGrade(samples?.map(s=>s.grade)??[],params.get("grade"),lastGrade);
 const sample=samples?.find(s=>s.grade===selectedGrade);
 useEffect(()=>{
  if(status!=="signed-in"||!userId||selectedGrade===null)return;
  setLastGrade(selectedGrade);
  writeSampleViewPreferences(samplePreferenceStorage(),sampleViewPreferenceKey(userId),{grade:selectedGrade,view,lastChecklist,lastTime,filter,loopPaperOrientation,weeklyPaperOrientation});
 },[status,userId,selectedGrade,view,lastChecklist,lastTime,filter,loopPaperOrientation,weeklyPaperOrientation]);
 useEffect(()=>{const node=toolbar.current;if(!node)return;let active=true;const measure=()=>{if(active)fitSchedulingToolbar(node);};measure();const resize=new ResizeObserver(measure);resize.observe(node);const mutation=new MutationObserver(measure);mutation.observe(node,{subtree:true,childList:true,characterData:true});document.fonts?.ready.then(measure);return()=>{active=false;resize.disconnect();mutation.disconnect();};},[sample,view]);
 useEffect(()=>{const dismiss=(e:PointerEvent)=>{if(formatMenuRef.current?.open&&!formatMenuRef.current.contains(e.target as Node))formatMenuRef.current.open=false;};const escape=(e:KeyboardEvent)=>{if(e.key==="Escape"&&formatMenuRef.current?.open){formatMenuRef.current.open=false;formatMenuRef.current.querySelector("summary")?.focus();}};document.addEventListener("pointerdown",dismiss);document.addEventListener("keydown",escape);return()=>{document.removeEventListener("pointerdown",dismiss);document.removeEventListener("keydown",escape);};},[]);
 if(!samples)return <ConnectingScreen title={error?"Sample schedules temporarily unavailable":"Loading sample schedules"} message={error?"Your saved schedule is unchanged. Please try again.":"Gathering the grade-level schedules."} onRetry={error?()=>setAttempt(n=>n+1):undefined}/>;
 if(!sample)return <div className="sc-page"><h1>Sample Schedules</h1><p>No complete samples are available for review yet.</p><Link href="/scheduling/dashboard">Back to Scheduling</Link></div>;
 const shown=filter==="Both"?periods:[filter];const style=styleForView(view);
 const loopGroups=view==="Loop"?projectSampleLoops(sample.rows,shown,sample.grade):[];
 const hasSharedMetadata=sample.rows.every(row=>typeof row.shared==="boolean");
 const afternoon=clockOverrides[sample.id]?.afternoon??SAMPLE_AFTERNOON_START;
 const defaultMorning=sampleDefaultMorningStart(sample.rows,days,afternoon);
 const morning=clockOverrides[sample.id]?.morning??defaultMorning;
 const validTime=sampleTimetableFits(sample.rows,days,morning,afternoon);
 const changeClock=(period:Period,value:string)=>{const minute=clockMinute(value);if(minute===null)return;const m=period==="Morning"?minute:morning,a=period==="Afternoon"?minute:afternoon;
  if(!sampleTimetableFits(sample.rows,days,m,a)){setClockNotice("Choose start times that fit every day’s lessons before Afternoon Work and before midnight.");return;}
  setClockNotice("");setClockOverrides(current=>({...current,[sample.id]:{morning:m,afternoon:a}}));
 };
 // All grades are already in the member-scoped catalog. Changing the
 // query is a display preference, not a server route navigation.
 const chooseGrade=(grade:string)=>{setClockNotice("");const url=new URL(window.location.href);url.searchParams.set("grade",grade);window.history.replaceState(null,"",url.pathname+url.search+url.hash);};
 return <div className="sc-page sc-compact sc-sample-page" data-schedule-appearance={scheduleAppearance}>
 <div className="sc-sample-page-heading"><h1>Sample Schedules</h1><div className="sc-sample-heading-controls">{view==="Timetable"&&<div className="sc-sample-starts"><span>Example start times:</span><span>Morning <PeriodStartField section="Morning" goal={clockValue(morning)} actual={morning} onChange={value=>changeClock("Morning",value)}/></span><span>Afternoon <PeriodStartField section="Afternoon" goal={clockValue(afternoon)} actual={afternoon} onChange={value=>changeClock("Afternoon",value)}/></span></div>}<span className="sc-sample-readonly">Read-only sample</span><ScheduleCounterpartLink view={view} destination="builder"/></div></div>
 <p className="lead">Explore suggested weekly rhythms for each grade.</p>
 {view==="Timetable"&&(clockNotice?<p className="sc-sample-clock-notice" role="status">{clockNotice}</p>:morning===defaultMorning&&defaultMorning<SAMPLE_MORNING_START?<p className="sc-sample-clock-notice">Earlier morning start to fit all lessons before Afternoon Work.</p>:null)}
 <div ref={toolbar} className="sc-toolbar"><Link href="/scheduling/dashboard" className="sc-toolbar-neutral sc-sample-back"><ArrowLeft size={15} aria-hidden="true"/><span>Scheduling</span></Link><div className="sc-sample-grade"><select className="sc-toolbar-neutral" aria-label="Sample grade" value={sample.grade} onChange={e=>chooseGrade(e.target.value)}>{samples.map(s=><option key={s.id} value={s.grade}>Grade {s.grade}</option>)}</select><ChevronDown size={14} aria-hidden="true"/></div>
 <div className="sc-schedule-style-controls"><ScheduleFormatSelector scheduleStyle={style} chooseStyle={next=>setView(next==="Grid"?"Weekly":next==="Time"?lastTime:next==="Loops"?"Loop":lastChecklist)} formatMenuRef={formatMenuRef}/>{style!=="Loops"&&<div className="sc-tabs sc-view-switch" role="group" aria-label={(style==="Grid"?"Rhythm":style)+" view"}>{styleViews[style].filter(option=>option.value!=="Daily").map(option=><button key={option.value} type="button" title={option.description} aria-pressed={view===option.value} onClick={()=>{setView(option.value);if(option.value==="Weekly Planner"||option.value==="Term Agenda")setLastChecklist(option.value);if(option.value==="Timetable"||option.value==="Blocks")setLastTime(option.value);}}>{option.label}</button>)}</div>}</div>
 <PeriodFilterControls value={filter} onChange={setFilter}/>{(view==="Weekly"||view==="Timetable")&&<ScheduleAppearanceSelect value={scheduleAppearance} onChange={setScheduleAppearance}/>}<div className="sc-toolbar-right"><button type="button" aria-label="Time Summary" aria-expanded={showTotals} onClick={()=>setShowTotals(v=>!v)}><ChartNoAxesColumn size={15} aria-hidden="true"/><span className="sc-toolbar-action-label">Time Summary</span></button>{(view==="Weekly"||(view==="Timetable"&&validTime)||(view==="Blocks"&&hasSharedMetadata)||view==="Weekly Planner"||view==="Term Agenda"||(view==="Loop"&&loopGroups.length>0))&&<button type="button" aria-label="Print" onClick={()=>setShowPrint(true)}><Printer size={15} aria-hidden="true"/><span className="sc-toolbar-action-label">Print</span></button>}</div></div>
 {showTotals&&(view==="Loop"?<SampleLoopTimeSummary grade={sample.grade} groups={loopGroups} shown={shown}/>:<div className="sc-totals-scroll"><table className="sc-totals"><caption>Time Summary · Grade {sample.grade}</caption><thead><tr><th scope="col">Period</th>{days.map(d=><th key={d} scope="col">{d.slice(0,3)}</th>)}<th scope="col">Week</th></tr></thead><tbody>{shown.map(p=><tr key={p}><th scope="row">{p}</th>{days.map(d=><td key={d}>{time(total(lane(sample,d,p)))}</td>)}<td>{time(total(sample.rows.filter(r=>r.period===p)))}</td></tr>)}</tbody></table></div>)}
 {sample.notes&&<p className="sc-sample-note">{sample.notes}</p>}

 {view==="Blocks"&&!hasSharedMetadata&&<p role="status">Refresh sample data to see suggested teaching blocks.</p>}
 <div className="sc-layout sc-no-desk"><div className="sc-workspace">{view==="Weekly"?<Grid sample={sample} shown={shown}/>:view==="Loop"?<SampleLoops sample={sample} groups={loopGroups} orientation={loopPaperOrientation} onOrientationChange={setLoopPaperOrientation}/>:view==="Weekly Planner"?<Checklist sample={sample} shown={shown} orientation={weeklyPaperOrientation} onOrientationChange={setWeeklyPaperOrientation}/>:view==="Term Agenda"?<Term sample={sample} shown={shown}/>:view==="Timetable"?validTime?<SampleTimetableBoard sample={sample} shown={shown} morning={morning} afternoon={afternoon} preference={totalPreference} sectionPreference={sectionPreference} onClockChange={changeClock} clockNotice={clockNotice}/>:<p role="status">Choose suitable example start times to fit this grade’s lessons within the day.</p>:view==="Blocks"&&hasSharedMetadata?<SampleBlocksBoard sample={sample} shown={shown} preference={totalPreference} sectionPreference={sectionPreference}/>:null}</div></div>{showPrint&&(view==="Weekly"||view==="Timetable"||view==="Blocks")&&<SampleTimePrintPreview sample={sample} shown={shown} view={view} morning={morning} afternoon={afternoon} preference={totalPreference} sectionPreference={sectionPreference} onClose={()=>setShowPrint(false)}/>} {showPrint&&view==="Loop"&&<SampleLoopPrintPreview sample={sample} groups={loopGroups} initialOrientation={loopPaperOrientation} onOrientationChange={setLoopPaperOrientation} onClose={()=>setShowPrint(false)}/>} {showPrint&&(view==="Weekly Planner"||view==="Term Agenda")&&<SampleChecklistPrintPreview sample={sample} shown={shown} view={view} initialOrientation={view==="Weekly Planner"?weeklyPaperOrientation:undefined} onOrientationChange={view==="Weekly Planner"?setWeeklyPaperOrientation:undefined} preference={totalPreference} sectionPreference={sectionPreference} onClose={()=>setShowPrint(false)}/>}</div>;
}
