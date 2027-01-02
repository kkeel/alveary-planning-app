"use client";
import {Fragment,useEffect,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {Printer} from "lucide-react";
import SchedulePrintHeader from "../SchedulePrintHeader";
import {ScheduleAppearanceSelect} from "../SchedulePresentation";
import type {ScheduleAppearance} from "../view-preferences.mjs";
import {subjectColor} from "../../courses/legacy-subject-colors.mjs";
import {days,type Day,type Row} from "../sample-catalog-client";
import {paperName,paperImprint,paperDays,paperSharedLabel,paperPlannerWeeks,type PaperSchedule} from "../schedule-paper";
import {clockLabel} from "../timetable.mjs";
import {projectSampleTimetable,projectSampleBlocks,sampleBlockId,sampleBlockDefinitions} from "../sample-time.mjs";
import {printClockWindows,trueScaleWindows,omitEmptyScaleWindows,planRhythmPages,planBlockPages,exposedEndRanges,type RhythmPageSlice} from "../time-print.mjs";
import type {DailyTotalPreference} from "../DailyTotal";
type Period=Row["period"];
type Props={sample:PaperSchedule;view:"Timetable"|"Blocks"|"Weekly";shown:readonly Period[];morning:number;afternoon:number;preference:DailyTotalPreference;sectionPreference:DailyTotalPreference;onClose:()=>void;studentControl?:ReactNode;initialDetails?:{guidance:boolean;arrangement:boolean}};

function paperTimetable(sample:PaperSchedule,morning:number,afternoon:number){
 if(!sample.builderTime)return projectSampleTimetable(sample.rows,paperDays(sample),morning,afternoon);
 return (["Morning","Afternoon"] as const).flatMap(period=>{
  const cells=paperDays(sample).map(day=>{
   const lessons=sample.rows.filter(r=>r.day===day&&r.period===period&&r.clockStart!==undefined&&r.clockEnd!==undefined&&r.clockEnd>r.clockStart).map(row=>({row,start:row.clockStart!,end:row.clockEnd!}));
   return {day,lessons,start:Math.min(...lessons.map(l=>l.start)),end:Math.max(...lessons.map(l=>l.end)),minutes:lessons.reduce((n,l)=>n+l.row.minutes,0)};
  });
  const start=Math.min(...cells.map(c=>c.start)),end=Math.max(...cells.map(c=>c.end));
  return Number.isFinite(start)&&Number.isFinite(end)?[{id:period==="Morning"?"morning":"afternoon",title:period==="Morning"?"Morning":"Afternoon Work",period,color:"#9690aa",cells:cells.map(c=>({...c,start:Number.isFinite(c.start)?c.start:start,end:Number.isFinite(c.end)?c.end:start})),start,end,height:end-start}]:[];
 });
}
function paperBlocks(sample:PaperSchedule){
 if(!sample.builderTime)return projectSampleBlocks(sample.rows,paperDays(sample));
 return (sample.totalGroups??[]).flatMap(group=>(["Morning","Afternoon"] as const).flatMap(period=>{
  const cells=paperDays(sample).map(day=>{const lessons=sample.rows.filter(r=>r.day===day&&r.period===period&&r.totalGroupId===group.id);return {day,lessons,minutes:lessons.reduce((n,r)=>n+r.minutes,0)};});
  return cells.some(c=>c.lessons.length)?[{...group,period,color:group.color??"#9690aa",cells}]:[];
 }));
}

const format=(n:number)=>Math.floor(n/60)?Math.floor(n/60)+"h"+(n%60?" "+n%60+"m":""):n+"m";
export function PrintGuidance({guidance}:{guidance:Row["guidance"]}){
 if(guidance==="Guided")return <span className="sc-guidance-glyph is-guided" aria-label="Guided">T</span>;
 if(guidance==="Partly Guided")return <svg className="sc-time-paper-partly-glyph" viewBox="0 0 10 10" role="img" aria-label="Partly guided"><path d="M1 1H9V9Z" fill="currentColor"/><rect x=".65" y=".65" width="8.7" height="8.7" rx=".45" fill="none" stroke="currentColor" strokeWidth="1.1"/></svg>;
 if(guidance==="Independent")return <span className="sc-guidance-glyph" aria-label="Independent"/>;
 return null;
}
// Prefer breaks at the existing slash without adding or changing printed text.
function PaperWords({text}:{text:string}){return <>{text.split(/(\/)/).map((part,i)=>part==="/"?<Fragment key={i}>/<wbr/></Fragment>:part)}</>;}
export function PaperTitle({title}:{title:string}){
 const colon=title.indexOf(":");
 if(colon<0||!title.slice(colon+1).trim())return <PaperWords text={title}/>;
 return <><PaperWords text={title.slice(0,colon+1)}/>{" "}<span className="sc-time-paper-title-tail"><PaperWords text={title.slice(colon+1).trim().replace(/\b(Grades?)\s+(?=\d)/gi,"$1\u00a0")}/></span></>;
}
function Lesson({row,color,start,arrangement=true,guidance=true,timed=false}:{row:Row;color:string;start?:number;arrangement?:boolean;guidance?:boolean;timed?:boolean}){
 return <div className="sc-time-paper-lesson" style={{"--paper-lesson-color":color} as CSSProperties}>
  <div className="sc-time-paper-line"><span className="sc-time-paper-duration">{row.minutes}m{row.minutesPlus?"+":""}{start!==undefined&&<span className="sc-time-paper-start">{clockLabel(start).replace(/\s*[AP]M$/i,"")}</span>}</span><span className="sc-time-paper-lesson-title">{timed?<PaperTitle title={row.title}/>:row.title}{(arrangement&&row.shared||guidance&&row.guidance)&&<>{" "}<span className="sc-time-paper-symbols">{arrangement&&row.shared&&(timed?<span aria-label="Shared">↔</span>:"↔ ")}{guidance&&(timed?<PrintGuidance guidance={row.guidance}/>:row.guidance==="Guided"?"T":row.guidance==="Partly Guided"?"◩":row.guidance==="Independent"?"□":"")}</span></>}</span></div>
  {row.note&&<small>{row.note}</small>}
 </div>;
}
type PrintOptions={daily:boolean;sections:boolean;starts:boolean;arrangement:boolean;guidance:boolean;notes?:boolean};
type PaperAlignment={weekHeight:number;sections:Record<string,{headingHeight:number;rows:number[]}>};
function ClockEndRules({cells,ticks}:{cells:readonly {day:Day;lessons:readonly {visibleStart:number;visibleEnd:number}[]}[];ticks:readonly number[]}){
 return <>{cells.flatMap((cell,col)=>cell.lessons.flatMap((lesson,i)=>exposedEndRanges(lesson.visibleStart,lesson.visibleEnd,cells[col+1]?.lessons??[]).map(([start,end])=><span aria-hidden="true" className={"sc-clock-end-rule"+(end===lesson.visibleEnd?" is-lesson-end":"")+(col===cells.length-1?" is-outer-end":"")} key={cell.day+":"+i+":"+start} style={{gridColumn:col+2,gridRow:(ticks.indexOf(start)+1)+" / "+(ticks.indexOf(end)+1)}}/>)))}</>;
}
function NotesRules(){
 return <div className="sc-time-paper-notes-rules" aria-hidden="true">{Array.from({length:42},(_,i)=><span key={i}/>)}</div>;
}
function Sheet({sample,view,shown,morning,afternoon,preference,sectionPreference,week,spread=false,options,density=1,split=false,periodFilter,alignment,measureShared=false}:{sample:PaperSchedule;view:Props["view"];shown:Props["shown"];morning:number;afternoon:number;preference:DailyTotalPreference;sectionPreference:DailyTotalPreference;week:readonly Day[];spread?:boolean;options:PrintOptions;density?:number;split?:boolean;periodFilter?:Period;alignment?:PaperAlignment;measureShared?:boolean}){
 const dailyTotal=(day:Day)=>format(sample.rows.filter(row=>row.day===day&&shown.includes(row.period)&&!preference.excluded.includes((sample.builderTime?row.totalGroupId??"":sampleBlockId(row,"suggested")))).reduce((n,row)=>n+row.minutes,0));
 const timed=view==="Timetable";
 const editorial=timed;
 const notesSpace=editorial&&(spread||split)&&week.length===2;
 const showNotes=notesSpace&&options.notes;
 const sections=paperTimetable(sample,morning,afternoon).filter(s=>shown.includes(s.period)&&(!periodFilter||s.period===periodFilter));
 const blocks=paperBlocks(sample).filter(s=>shown.includes(s.period));
 const columns={"--paper-days":spread||split?3:week.length} as CSSProperties;
 Object.assign(columns,{"--paper-density":density});
 // Five invisible measurement columns, each exactly as wide as a portrait weekday.
 if(measureShared)columns.width="calc(13.5666667in - 43.3333333px)";
 return <article className={"sc-print-sheet sc-time-paper-sheet "+(timed?"sc-time-paper-timed":"sc-time-paper-blocks")+(spread?" is-spread-sheet":"")} style={columns}>
  <div className="sc-time-paper-content">
   <SchedulePrintHeader name={paperName(sample)} kind={timed?"Timetable":"Time Blocks"} imprint={paperImprint(sample)}/>
   <div className={"sc-time-paper-week "+(timed?"sc-time-paper-clock-columns":"sc-time-paper-day-columns")} style={alignment?{minHeight:alignment.weekHeight,boxSizing:"border-box"}:undefined}>{timed&&<span/>}{week.map(day=><div key={day}><strong>{sample.columnLabels?.[day]??day}</strong>{options.daily&&<small>{dailyTotal(day)}</small>}</div>)}{showNotes&&<div><strong>Notes</strong></div>}</div>
   {timed?<div className={"sc-time-paper-periods"+(notesSpace?" has-notes-space":"")}><div className="sc-time-paper-period-list">{sections.map(section=>{
    // One common clock grid per period; content may expand the clock rows on paper.
    // Optional exact lesson start times supplement the elastic clock grid.
    const window=printClockWindows(section,1440)[0];
    if(!window)return null;
    const shared=alignment?.sections[section.id];
    return <section className="sc-time-paper-period" key={section.id} data-paper-section={section.id}>
     <div className="sc-time-paper-section-heading sc-time-paper-clock-columns" style={shared?{minHeight:shared.headingHeight,boxSizing:"border-box"}:undefined}><strong>{section.title}</strong>{window.cells.filter(cell=>week.includes(cell.day)).map((cell,col)=><span key={cell.day} style={{gridColumn:col+2,gridRow:2}}>{!options.sections||sectionPreference.excluded.includes(section.id)?"":format(cell.minutes)}</span>)}</div>
     <div className="sc-time-paper-grid sc-time-paper-clock-columns" style={{gridTemplateRows:window.ticks.slice(0,-1).map((t,i)=>"minmax("+Math.max(1,shared?.rows[i]??(window.ticks[i+1]-t)*.65*density)+"px, auto)").join(" ")}}>
      {window.ticks.slice(0,-1).map((t,i)=><div key={t} className={"sc-time-paper-rule"+(i===0||t%30===0?" is-major":"")+(i===0?" is-start":"")} style={{gridRow:i+1,gridColumn:1}}>{(i===0||t%30===0)&&<span>{clockLabel(t)}</span>}</div>)}
      {window.cells.filter(cell=>week.includes(cell.day)).map((cell,col)=>cell.lessons.map(lesson=><div className="sc-time-paper-timed-cell" key={cell.day+":"+lesson.row.id} style={{gridColumn:col+2,gridRow:(window.ticks.indexOf(lesson.visibleStart)+1)+" / "+(window.ticks.indexOf(lesson.visibleEnd)+1)}}><Lesson row={lesson.row} color={subjectColor(lesson.row.subject??undefined)} start={options.starts?lesson.start:undefined} arrangement={options.arrangement} guidance={options.guidance} timed/></div>))}
      <ClockEndRules cells={window.cells.filter(cell=>week.includes(cell.day))} ticks={window.ticks}/>
     </div>
    </section>;
   })}</div>{showNotes&&<div className="sc-time-paper-notes"><NotesRules/></div>}</div>:blocks.map(section=><section className="sc-time-paper-block" key={section.id} style={{"--paper-block-color":section.color} as CSSProperties}>
    <h3 className="sc-time-paper-block-title">{section.title}</h3>
    <div className="sc-time-paper-day-columns sc-time-paper-block-grid">{section.cells.filter(cell=>week.includes(cell.day)).map(cell=><div className="sc-time-paper-block-column" key={cell.day}>
     {options.sections&&!sectionPreference.excluded.includes(section.id)&&<div className="sc-time-paper-block-total">{format(cell.minutes)}</div>}
     {cell.lessons.map(row=><Lesson row={row} color={section.color} key={row.id} arrangement={options.arrangement} guidance={options.guidance}/>)}
    </div>)}</div>
   </section>)}
   <footer className="sc-time-paper-footer">{(options.arrangement||options.guidance)&&<p className="sc-time-paper-legend">{editorial?<>{options.arrangement&&<span>↔ {paperSharedLabel(sample)}</span>}{options.arrangement&&options.guidance&&" · "}{options.guidance&&<><PrintGuidance guidance="Guided"/> Guided · <PrintGuidance guidance="Partly Guided"/> Partly guided · <PrintGuidance guidance="Independent"/> Independent</>}</>:[options.arrangement?"↔ "+paperSharedLabel(sample):"",options.guidance?"T Guided · ◩ Partly guided · □ Independent":""].filter(Boolean).join(" · ")}</p>}{timed&&<p className="sc-time-paper-disclaimer">* Clock rows expand to fit text.{options.starts?" Lesson start times are exact scheduled times.":""}</p>}</footer>
  </div>
 </article>;
}
type RhythmKind="land"|"portrait"|"planner";
type RhythmPage={slices:RhythmPageSlice<string>[];bottomNotes:number;sideNotes:number};
type RhythmPlan={kind:RhythmKind;density:number;slotHeight:number;slotHeights:Record<string,number>;rowHeights?:Record<string,number[]>;pages:RhythmPage[]};
type RhythmPlans={key:string;plans:Record<RhythmKind,RhythmPlan|null>};
const RHYTHM_GAP=6;
const RHYTHM_MIN_NOTES=64;
type GridPrintSection={id:string;title:string;preferenceId:string;color?:string;cells:{day:Day;rows:Row[];minutes:number}[]};
const gridRows=(section:GridPrintSection)=>Math.max(0,...section.cells.map(cell=>cell.rows.length));
function gridPrintSections(sample:PaperSchedule,shown:readonly Period[],blocks:boolean):GridPrintSection[]{
 if(blocks)return paperBlocks(sample).filter(s=>shown.includes(s.period)).map(s=>({id:s.id,title:s.title,preferenceId:s.id,color:s.color,cells:s.cells.map(c=>({day:c.day,rows:c.lessons,minutes:c.minutes}))}));
 return shown.filter(period=>sample.rows.some(row=>row.period===period)).map(period=>({id:period,title:period==="Morning"?"Morning":"Afternoon Work",preferenceId:period==="Morning"?"morning":"afternoon",cells:paperDays(sample).map(day=>{const rows=sample.rows.filter(row=>row.day===day&&row.period===period);return {day,rows,minutes:rows.reduce((n,row)=>n+row.minutes,0)};})}));
}
function RhythmSheet({sample,week,kind,page,options,sectionPreference,preference,sections,blocks=false,density=1,slotHeight,slotHeights,rowHeights,probe=false,notes=false}:{sample:PaperSchedule;week:readonly Day[];kind:RhythmKind;page:RhythmPage;options:PrintOptions;sectionPreference:DailyTotalPreference;preference:DailyTotalPreference;sections:GridPrintSection[];blocks?:boolean;density?:number;slotHeight?:number;slotHeights?:Record<string,number>;rowHeights?:Record<string,number[]>;probe?:boolean;notes?:boolean}){
 const planner=kind==="planner",side=planner&&week.length===2;
 const sideNotes=side&&notes;
 const joinedNotes=sideNotes&&page.bottomNotes>=RHYTHM_MIN_NOTES;
 const bottomNotes=!side&&notes&&page.bottomNotes>=RHYTHM_MIN_NOTES;
 const style={"--paper-days":planner?3:week.length,"--paper-density":density} as CSSProperties;
 return <article className={"sc-print-sheet sc-time-paper-sheet sc-time-paper-timed sc-time-paper-rhythm sc-rhythm-summary"+(blocks?" sc-block-print":"")+(kind!=="land"?" is-spread-sheet":"")+(probe?" is-rhythm-probe":"")} style={style}>
  <div className="sc-time-paper-content">
   <SchedulePrintHeader name={paperName(sample)} kind={blocks?"Time Blocks":"Weekly Rhythm"} imprint={paperImprint(sample)}/>
   <div className="sc-time-paper-week sc-time-paper-day-columns">{week.map(day=><div key={day}><strong>{sample.columnLabels?.[day]??day}</strong>{blocks&&options.daily&&<small>{format(sections.filter(s=>!preference.excluded.includes(s.id)).reduce((n,s)=>n+(s.cells.find(c=>c.day===day)?.minutes??0),0))}</small>}</div>)}{side&&(sideNotes||probe)&&<div><strong>Notes</strong></div>}</div>
   <div className={"sc-rhythm-page-body"+(side?" has-rhythm-side":"")+(joinedNotes?" has-joined-notes":"")} style={joinedNotes?{minHeight:page.sideNotes}:undefined} data-rhythm-body>
    <div className="sc-rhythm-section-list">
     {page.slices.map(slice=>{
      const {period,start,end}=slice;
      const section=sections.find(s=>s.id===period)!;
      const cells=section.cells.filter(cell=>week.includes(cell.day));
      const showTotals=options.sections&&!sectionPreference.excluded.includes(section.preferenceId);
      const height=slotHeights?.[period]??slotHeight;
      const tracks=blocks?rowHeights?.[period]?.slice(start,end):undefined;
      return <section className="sc-time-paper-period" key={period+":"+start} data-rhythm-period={period}>
       <div className={"sc-time-paper-section-heading sc-time-paper-day-columns"+(blocks?" sc-block-print-heading":"")} style={blocks?{"--paper-block-color":section.color} as CSSProperties:undefined}><strong>{section.title}{start>0?" (continued)":""}</strong>{(!blocks||showTotals)&&cells.map((cell,col)=><span key={cell.day} style={{gridColumn:col+1,gridRow:2}}>{showTotals?format(cell.minutes):""}</span>)}</div>
       <div className="sc-time-paper-day-columns sc-rhythm-grid" data-rhythm-grid style={{gridTemplateRows:tracks?.length?tracks.map(h=>h+"px").join(" "):"repeat("+Math.max(1,end-start)+", "+(height?height+"px":"auto")+")"}}>
        {cells.flatMap((cell,col)=>cell.rows.slice(start,end).map((row,i)=><div className={"sc-rhythm-slot"+(!cells[col+1]?.rows[start+i]?" has-exposed-end":"")+(col===cells.length-1?" is-outer-end":"")} key={cell.day+":"+row.id} data-rhythm-row={start+i} style={{gridColumn:col+1,gridRow:i+1}}><Lesson row={row} color={section.color??subjectColor(row.subject??undefined)} arrangement={options.arrangement} guidance={options.guidance} timed/></div>))}
       </div>
      </section>;
     })}
    </div>
    {sideNotes&&<div className="sc-time-paper-notes sc-rhythm-side-notes" style={joinedNotes?undefined:{minHeight:page.sideNotes}}><NotesRules/></div>}
    {joinedNotes&&<div className="sc-time-paper-notes sc-rhythm-joined-notes"><NotesRules/></div>}
   </div>
   {bottomNotes&&<div className="sc-rhythm-bottom-notes" style={{height:page.bottomNotes}}><strong>Notes</strong><div className="sc-time-paper-notes"><NotesRules/></div></div>}
   <footer className="sc-time-paper-footer">{(options.arrangement||options.guidance)&&<p className="sc-time-paper-legend">{options.arrangement&&<span>↔ {paperSharedLabel(sample)}</span>}{options.arrangement&&options.guidance&&" · "}{options.guidance&&<><PrintGuidance guidance="Guided"/> Guided · <PrintGuidance guidance="Partly Guided"/> Partly guided · <PrintGuidance guidance="Independent"/> Independent</>}</p>}</footer>
  </div>
 </article>;
}
type ScaleLesson={row:Row;start:number;end:number};
type ScaleCell={day:Day;lessons:ScaleLesson[];minutes:number};
type ScaleSection={id:string;title:string;period:Period;start:number;end:number;cells:ScaleCell[]};
type ScaleWindow={start:number;end:number;skippedBefore?:{start:number;end:number};ticks:number[];cells:{day:Day;lessons:(ScaleLesson&{visibleStart:number;visibleEnd:number;continued:boolean;continues:boolean;showLabel:boolean})[]}[]};
type ScaleTimeline={start:number;end:number;sectionStarts:number[];cells:ScaleCell[]};
type ScalePlan={key:string;scale:number;windows:ScaleWindow[]|null};
function makeTimeline(sections:ScaleSection[]):ScaleTimeline{
 return {start:sections[0]?.start??0,end:sections[sections.length-1]?.end??0,sectionStarts:sections.map(s=>s.start),cells:Array.from(new Set(sections.flatMap(s=>s.cells.map(c=>c.day)))).map(day=>{
  const cells=sections.flatMap(s=>s.cells.filter(c=>c.day===day));
  return {day,lessons:cells.flatMap(c=>c.lessons),minutes:cells.reduce((sum,c)=>sum+c.minutes,0)};
 })};
}
function TrueScaleSheet({sample,preference,sectionPreference,shown,week,spread,options,sections,timeline,window,scale=1,probe=false,pageNumber,pageCount}:{sample:PaperSchedule;preference:DailyTotalPreference;sectionPreference:DailyTotalPreference;shown:readonly Period[];week:readonly Day[];spread:boolean;options:PrintOptions;sections:ScaleSection[];timeline:ScaleTimeline;window?:ScaleWindow;scale?:number;probe?:boolean;pageNumber?:number;pageCount?:number}){
 const notesSpace=spread&&week.length===2;
 const notes=notesSpace&&options.notes;
 const visible=window?sections.filter(s=>s.start<window.end&&s.end>window.start):sections;
 const totals=(day:Day)=>format(sample.rows.filter(row=>row.day===day&&shown.includes(row.period)&&!preference.excluded.includes((sample.builderTime?row.totalGroupId??"":sampleBlockId(row,"suggested")))).reduce((n,row)=>n+row.minutes,0));
 const style={"--paper-days":spread?3:week.length,"--paper-density":1} as CSSProperties;
 const renderLesson=(l:ScaleLesson)=><Lesson row={l.row} color={subjectColor(l.row.subject??undefined)} start={options.starts?l.start:undefined} arrangement={options.arrangement} guidance={options.guidance} timed/>;
 return <article className={"sc-print-sheet sc-time-paper-sheet sc-time-paper-timed sc-time-paper-true-scale"+(spread?" is-spread-sheet":"")+(probe?" is-scale-probe":"")} style={style}>
  <div className="sc-time-paper-content">
   <SchedulePrintHeader name={paperName(sample)} kind="Timetable" imprint={paperImprint(sample)}/>
   <div className="sc-time-paper-week sc-time-paper-clock-columns"><span/>{week.map(day=><div key={day}><strong>{sample.columnLabels?.[day]??day}</strong>{options.daily&&<small>{totals(day)}</small>}</div>)}{notes&&<div><strong>Notes</strong></div>}</div>
   <div className={"sc-time-paper-periods"+(notesSpace?" has-notes-space":"")}>
    <div className="sc-time-paper-period-list">
     <div className="sc-time-paper-skipped">{window?.skippedBefore&&<>Open time: {clockLabel(window.skippedBefore.start)} – {clockLabel(window.skippedBefore.end)} (not printed)</>}{probe&&"Open time: 11:00 AM – 2:00 PM (not printed)"}</div>
     <div className="sc-time-paper-scale-range"><span>{window?clockLabel(window.start)+" – "+clockLabel(window.end):"8:00 AM – 12:00 PM"}</span><span>{probe?"True scale · 99 / 99":"True scale · "+pageNumber+" / "+pageCount}</span></div>
     <section className="sc-time-paper-period">
      {visible.length?visible.map(section=><div className="sc-time-paper-section-heading sc-time-paper-clock-columns" key={section.id}><strong>{section.title}</strong>{section.cells.filter(c=>week.includes(c.day)).map((cell,col)=><span key={cell.day} style={{gridColumn:col+2,gridRow:2}}>{options.sections&&!sectionPreference.excluded.includes(section.id)?format(cell.minutes):""}</span>)}</div>):<div className="sc-time-paper-section-heading sc-time-paper-clock-columns"><strong>Open time</strong></div>}
      {probe?<div className="sc-time-paper-clock-columns sc-time-paper-scale-probe-grid" data-scale-grid><span/>{timeline.cells.filter(c=>week.includes(c.day)).map(cell=><div className="sc-time-paper-scale-probe-day" key={cell.day}>{cell.lessons.map(l=><div key={l.row.id} className="sc-time-paper-timed-cell" data-scale-key={cell.day+":"+l.row.id} data-scale-minutes={l.end-l.start}>{renderLesson(l)}</div>)}</div>)}</div>:
       window&&<div className="sc-time-paper-grid sc-time-paper-clock-columns sc-time-paper-fixed-grid" style={{gridTemplateRows:window.ticks.slice(0,-1).map((t,i)=>(window.ticks[i+1]-t)*scale+"px").join(" ")}}>
        {window.ticks.slice(0,-1).map((t,i)=>{
         const major=i===0||t%30===0||timeline.sectionStarts.includes(t);
         return <div key={t} className={"sc-time-paper-rule"+(major?" is-major":"")+(i===0?" is-start":"")} style={{gridRow:i+1,gridColumn:1}}>{major&&<span>{clockLabel(t)}</span>}</div>;
        })}
        {window.cells.filter(cell=>week.includes(cell.day)).map((cell,col)=>cell.lessons.map(l=><div key={cell.day+":"+l.row.id} className={"sc-time-paper-timed-cell"+(l.continued?" is-continued":"")+(l.continues?" continues":"")} style={{gridColumn:col+2,gridRow:(window.ticks.indexOf(l.visibleStart)+1)+" / "+(window.ticks.indexOf(l.visibleEnd)+1)}}>{l.showLabel?renderLesson(l):<div className="sc-time-paper-lesson sc-time-paper-continuation" style={{"--paper-lesson-color":subjectColor(l.row.subject??undefined)} as CSSProperties} aria-label={l.row.title+", continued from previous page"}><span>↳</span></div>}</div>))}
        <ClockEndRules cells={window.cells.filter(cell=>week.includes(cell.day))} ticks={window.ticks}/>
       </div>}
     </section>
    </div>{notes&&<div className="sc-time-paper-notes"><NotesRules/></div>}
   </div>
   <footer className="sc-time-paper-footer">{(options.arrangement||options.guidance)&&<p className="sc-time-paper-legend">{options.arrangement&&<span>↔ {paperSharedLabel(sample)}</span>}{options.arrangement&&options.guidance&&" · "}{options.guidance&&<><PrintGuidance guidance="Guided"/> Guided · <PrintGuidance guidance="Partly Guided"/> Partly guided · <PrintGuidance guidance="Independent"/> Independent</>}</p>}<p className="sc-time-paper-disclaimer">* Equal clock intervals on every page. Dashed edges mark continuations.{options.sections?" Section totals cover the full period.":""}</p></footer>
  </div>
 </article>;
}
type FitChoice={density:number;ok:boolean;alignment?:PaperAlignment;unalignedDensity?:number};
// Measure all five weekdays together at the exact width of a portrait weekday.
// This lets the CSS grid solve all lesson-height constraints together rather
// than adding the maximum of separately expanded tracks (which can waste space).
// Apply the shared tracks only if the complete aligned spread fits.
function alignedSpread(contents:HTMLElement[],sharedContent:HTMLElement|undefined,limit:number):PaperAlignment|undefined{
 if(contents.length!==2)return;
 const ceil=(value:number)=>Math.ceil(value*16)/16;
 const heights=contents.map(el=>el.getBoundingClientRect().height);
 const weeks=contents.map(el=>el.querySelector<HTMLElement>(".sc-time-paper-week"));
 if(weeks.some(el=>!el))return;
 const weekHeights=weeks.map(el=>el!.getBoundingClientRect().height);
 const weekHeight=ceil(Math.max(...weekHeights));
 const extra=weekHeights.map(h=>weekHeight-h);
 const sections:PaperAlignment["sections"]={};
 const firstSections=Array.from(contents[0].querySelectorAll<HTMLElement>("[data-paper-section]"));
 const secondSections=Array.from(contents[1].querySelectorAll<HTMLElement>("[data-paper-section]"));
 if(firstSections.length!==secondSections.length)return;
 for(const first of firstSections){
  const id=first.dataset.paperSection;
  const second=secondSections.find(el=>el.dataset.paperSection===id);
  if(!id||!second)return;
  const grids=[first,second].map(el=>el.querySelector<HTMLElement>(".sc-time-paper-grid"));
  const headings=[first,second].map(el=>el.querySelector<HTMLElement>(".sc-time-paper-section-heading"));
  if(grids.some(el=>!el)||headings.some(el=>!el))return;
  const tracks=grids.map(el=>getComputedStyle(el!).gridTemplateRows.trim().split(/\s+/).map(val=>/^\d+(?:\.\d+)?px$/.test(val)?parseFloat(val):NaN));
  if(!tracks[0].length||tracks[0].length!==tracks[1].length||tracks.some(row=>row.some(n=>!Number.isFinite(n))))return;
  const combined=sharedContent&&Array.from(sharedContent.querySelectorAll<HTMLElement>("[data-paper-section]")).find(el=>el.dataset.paperSection===id)?.querySelector<HTMLElement>(".sc-time-paper-grid");
  const combinedRows=combined?getComputedStyle(combined).gridTemplateRows.trim().split(/\s+/).map(val=>/^\d+(?:\.\d+)?px$/.test(val)?parseFloat(val):NaN):[];
  const rows=combinedRows.length===tracks[0].length&&combinedRows.every(Number.isFinite)?combinedRows.map(ceil):tracks[0].map((n,i)=>ceil(Math.max(n,tracks[1][i])));
  const headingHeights=headings.map(el=>el!.getBoundingClientRect().height);
  const headingHeight=ceil(Math.max(...headingHeights));
  for(let i=0;i<2;i++)extra[i]+=headingHeight-headingHeights[i]+rows.reduce((sum,n,j)=>sum+n-tracks[i][j],0);
  sections[id]={headingHeight,rows};
 }
 return heights.every((h,i)=>h+extra[i]<=limit)?{weekHeight,sections}:undefined;
}
type PaperFit={land:FitChoice;portrait:FitChoice;portraitNotes:FitChoice;split:FitChoice;splitNotes:FitChoice;period:FitChoice};
const DENSITIES=[1.45,1.2,1,.85,.7,.55,.4,.25,.1];
export default function SampleTimePrintPreview(props:Props){
 const {view,onClose}=props;
 const printDays=paperDays(props.sample),plannerWeeks=paperPlannerWeeks(printDays);
 const [appearance,setAppearance]=useState<ScheduleAppearance>("accent");
 const ink=appearance==="mono";
 const [layout,setLayout]=useState<"auto"|"landscape"|"spread">("auto");
 const [scaleMode,setScaleMode]=useState<"compact"|"true">("compact");
 const [rhythmMode,setRhythmMode]=useState<"summary"|"planner">("summary");
 const [rhythmPlans,setRhythmPlans]=useState<RhythmPlans|null>(null);
 const [scaledPlan,setScaledPlan]=useState<ScalePlan|null>(null);
 const [options,setOptions]=useState<PrintOptions>({daily:view!=="Weekly",sections:true,starts:view==="Timetable",arrangement:props.initialDetails?.arrangement??true,guidance:props.initialDetails?.guidance??true});
 const [notesChoice,setNotesChoice]=useState<boolean|null>(null);
 const [dailyExcluded,setDailyExcluded]=useState(props.preference.excluded);
 const [sectionExcluded,setSectionExcluded]=useState(props.sectionPreference.excluded);
 const paperProps={...props,preference:{...props.preference,excluded:dailyExcluded},sectionPreference:{...props.sectionPreference,excluded:sectionExcluded}};
 const [needsSpread,setNeedsSpread]=useState<boolean|null>(null);
 const [overflow,setOverflow]=useState(false);
 const [fit,setFit]=useState<PaperFit|null>(null);
 const [rejectedAlignment,setRejectedAlignment]=useState<PaperAlignment|undefined>(undefined);
 const timed=view==="Timetable";
 const rhythm=view==="Weekly";
 const blocks=view==="Blocks";
 const gridPrint=rhythm||blocks;
 const editorial=timed||gridPrint;
 const printSections=gridPrintSections(props.sample,props.shown,blocks);
 const trueScale=timed&&scaleMode==="true";
 const rhythmKey=JSON.stringify([props.sample.id,printDays,props.shown,view,ink,options.daily,options.sections,options.arrangement,options.guidance,dailyExcluded,sectionExcluded]);
 const measuredRhythm=gridPrint&&rhythmPlans?.key===rhythmKey?rhythmPlans.plans:null;
 const rhythmKind:RhythmKind=rhythmMode==="planner"?"planner":layout==="spread"?"portrait":layout==="landscape"?"land":measuredRhythm?.land&&(!measuredRhythm.portrait||measuredRhythm.land.pages.length<=measuredRhythm.portrait.pages.length)?"land":measuredRhythm?.portrait?"portrait":"land";
 const rhythmPlan=measuredRhythm?.[rhythmKind]??null;
 const split=timed&&!trueScale&&layout==="landscape"&&fit!==null&&!fit.land.ok;
 const periodSplit=split&&fit!==null&&!fit.split.ok&&!fit.splitNotes.ok&&fit.period.ok&&notesChoice!==true;
 const closeRef=useRef<HTMLButtonElement>(null);
 const measureRef=useRef<HTMLDivElement>(null);
 const sheetsRef=useRef<HTMLDivElement>(null);
 const spread=gridPrint?rhythmKind!=="land":layout==="spread"||(!trueScale&&layout==="auto"&&(timed?fit!==null&&!fit.land.ok:needsSpread===true));
 const canHaveNotes=gridPrint?!!rhythmPlan&&(rhythmKind==="planner"||rhythmPlan.pages.some(page=>page.bottomNotes>=RHYTHM_MIN_NOTES)):timed&&(spread||split);
 const plainFit=spread?fit?.portrait:split?fit?.split:fit?.land;
 const notesFit=spread?fit?.portraitNotes:fit?.splitNotes;
 const notes=canHaveNotes&&!periodSplit&&(notesChoice??(gridPrint||trueScale||!!notesFit?.ok));
 const paperOptions={...options,notes};
 const selectedFit=periodSplit?fit?.period:notes?notesFit:plainFit;
 const alignment=timed&&!trueScale&&spread&&selectedFit?.alignment!==rejectedAlignment?selectedFit?.alignment:undefined;
 const density=editorial?(alignment?selectedFit?.density:selectedFit?.unalignedDensity??selectedFit?.density)??1:1;
 const visiblePeriods=props.shown.filter(period=>props.sample.rows.some(row=>row.period===period));
 const scaleSections=paperTimetable(props.sample,props.morning,props.afternoon).filter(s=>props.shown.includes(s.period)) as ScaleSection[];
 const timeline=makeTimeline(scaleSections);
 const scaleWeeks=spread?plannerWeeks:[printDays];
 const scaleKey=JSON.stringify([props.sample.id,props.shown,props.morning,props.afternoon,spread,ink,options,notes,dailyExcluded,sectionExcluded]);
 const matchingPlan=trueScale&&scaledPlan?.key===scaleKey?scaledPlan:null;
 const scalePages=matchingPlan?.windows?omitEmptyScaleWindows(matchingPlan.windows):[];
 const pageCount=scalePages.length*scaleWeeks.length;
 const estimatedPages=gridPrint?(rhythmPlan?.pages.length??0)*(rhythmKind==="planner"?plannerWeeks.length:1):trueScale?pageCount:spread||split?2:1;
 const ready=gridPrint?!!estimatedPages&&!overflow:trueScale?!!pageCount&&!overflow:timed?fit!==null:needsSpread!==null;
 const sectionChoices=props.sample.builderTime&&view==="Blocks"?paperBlocks(props.sample).filter(b=>props.shown.includes(b.period)): (view==="Blocks"?sampleBlockDefinitions:[{id:"morning",title:"Morning"},{id:"afternoon",title:"Afternoon Work"}]).filter(def=>view==="Blocks"?props.shown.includes(sampleBlockDefinitions.find(b=>b.id===def.id)!.period as Period):props.shown.includes(def.id==="morning"?"Morning":"Afternoon"));
 const dailyChoices=props.sample.builderTime?props.sample.totalGroups??[]:sampleBlockDefinitions.filter(def=>props.shown.includes(def.period as Period));
 useEffect(()=>{closeRef.current?.focus({preventScroll:true});},[]);
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose();};window.addEventListener("keydown",handler);return ()=>window.removeEventListener("keydown",handler);},[onClose]);
 // Measure actual content at the physical landscape paper width, including loaded fonts.
 // Use a two-page portrait spread if it won't fit without shrinking the type.
 useEffect(()=>{
  if(editorial)return;
  const content=measureRef.current?.querySelector<HTMLElement>(".sc-time-paper-content");
  if(!content)return;
  let active=true;
  const measure=()=>{if(active)setNeedsSpread(content.getBoundingClientRect().height>7.56*96);};
  const observer=new ResizeObserver(measure);
  observer.observe(content);
  measure();
  void document.fonts.ready.then(measure);
  return ()=>{active=false;observer.disconnect();};
 },[editorial]);
 useEffect(()=>{
  if(!timed||trueScale)return;
  const root=measureRef.current;if(!root)return;
  let active=true;
  const measure=()=>{if(!active)return;const pick=(kind:string,limit:number):FitChoice=>{
   const candidates=Array.from(root.querySelectorAll<HTMLElement>(`[data-fit="${kind}"]`));
   let fallback:FitChoice|undefined;
   for(const c of candidates){
    const contents=Array.from(c.querySelectorAll<HTMLElement>(".sc-time-paper-content"));
    if(kind.endsWith("Notes")){
     const first=root.querySelector<HTMLElement>(`[data-fit="${kind.replace("Notes","")}"][data-density="${c.dataset.density}"] .sc-time-paper-content`);
     if(!first)continue;
     contents.unshift(first);
    }
    const density=Number(c.dataset.density??1);
    if(!contents.length||!contents.every(el=>el.getBoundingClientRect().height<=limit))continue;
    fallback??={density,ok:true};
    if(!kind.startsWith("portrait"))return fallback;
    const combined=root.querySelector<HTMLElement>(`[data-fit="portraitShared"][data-density="${c.dataset.density}"] .sc-time-paper-content`)??undefined;
    const alignment=alignedSpread(contents,combined,limit);
    if(alignment)return {density,ok:true,alignment,unalignedDensity:fallback.density};
   }
   return fallback??{density:Number(candidates[candidates.length-1]?.dataset.density??1),ok:false};
  };
  const next={land:pick("land",7.25*96),portrait:pick("portrait",9.75*96),portraitNotes:pick("portraitNotes",9.75*96),split:pick("split",7.25*96),splitNotes:pick("splitNotes",7.25*96),period:pick("period",7.25*96)};
  setFit(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);};
  const observer=new ResizeObserver(measure);root.querySelectorAll(".sc-time-paper-content").forEach(el=>observer.observe(el));measure();void document.fonts.ready.then(measure);return()=>{active=false;observer.disconnect();};
 },[timed,trueScale,ink,options,props.sample,props.shown,props.morning,props.afternoon,dailyExcluded,sectionExcluded]);
 useEffect(()=>{
  if(!gridPrint)return;
  const root=measureRef.current;if(!root)return;
  let active=true;
  const measure=()=>{
   if(!active)return;
   const plans:RhythmPlans["plans"]={land:null,portrait:null,planner:null};
   for(const kind of ["land","portrait","planner"] as const){
    for(const candidate of Array.from(root.querySelectorAll<HTMLElement>(`[data-rhythm-fit="${kind}"]`))){
     const contents=Array.from(candidate.querySelectorAll<HTMLElement>(".sc-time-paper-content"));
     const cards=Array.from(candidate.querySelectorAll<HTMLElement>(".sc-time-paper-lesson"));
     if(!contents.length||!cards.length)continue;
     const slotHeight=Math.ceil(Math.max(...cards.map(card=>card.getBoundingClientRect().height))+1);
     const base=Math.ceil(Math.max(...contents.map(content=>content.getBoundingClientRect().height-(content.querySelector<HTMLElement>("[data-rhythm-body]")?.getBoundingClientRect().height??0))))+4;
     const capacity=(kind==="land"?7.25:9.75)*96-base;
     const sections=printSections.map(section=>{
      const period=section.id;
      const matches=Array.from(candidate.querySelectorAll<HTMLElement>(`[data-rhythm-period="${period}"]`));
      const heading=Math.ceil(Math.max(0,...matches.map(section=>section.getBoundingClientRect().height-(section.querySelector<HTMLElement>("[data-rhythm-grid]")?.getBoundingClientRect().height??0))))+1;
      const rows=gridRows(section);
      // Both halves of a planner spread use the same row tracks, but each
      // row is only as tall as its own tallest lesson, not the entire block.
      const rowHeights=Array.from({length:rows},()=>0);
      if(blocks)for(const match of matches){
       for(const slot of Array.from(match.querySelectorAll<HTMLElement>("[data-rhythm-row]"))){
        const index=Number(slot.dataset.rhythmRow);
        const card=slot.querySelector<HTMLElement>(".sc-time-paper-lesson");
        if(card&&index>=0&&index<rows)rowHeights[index]=Math.max(rowHeights[index],Math.ceil(card.getBoundingClientRect().height+1));
       }
      }
      return {period,rows,heading,slotHeight,rowHeights:rowHeights.map(h=>h||slotHeight)};
     });
     const slices=blocks?planBlockPages(sections,capacity,RHYTHM_GAP):planRhythmPages(sections,slotHeight,capacity,RHYTHM_GAP);
     if(!slices?.length)continue;
     const pages=slices.map(slice=>{
      const used=slice.reduce((sum,p,i)=>{
       const section=sections.find(s=>s.period===p.period)!;
       const height=blocks?section.rowHeights.slice(p.start,p.end).reduce((n,h)=>n+h,0):(p.end-p.start)*slotHeight;
       return sum+(i?RHYTHM_GAP:0)+section.heading+height;
      },0);
      return {slices:slice,bottomNotes:Math.max(0,Math.floor(capacity-used-12)),sideNotes:Math.max(0,Math.floor(capacity-4))};
     });
     const plan={kind,density:Number(candidate.dataset.density),slotHeight,slotHeights:Object.fromEntries(sections.map(s=>[s.period,s.slotHeight])),rowHeights:blocks?Object.fromEntries(sections.map(s=>[s.period,s.rowHeights])):undefined,pages};
     if(!plans[kind]||pages.length<plans[kind]!.pages.length)plans[kind]=plan;
    }
   }
   const next={key:rhythmKey,plans};setRhythmPlans(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);
  };
  const observer=new ResizeObserver(measure);root.querySelectorAll(".sc-time-paper-content,.sc-time-paper-lesson").forEach(el=>observer.observe(el));measure();void document.fonts.ready.then(measure);
  return()=>{active=false;observer.disconnect();};
 },[gridPrint,rhythmKey,props.sample]);
 useEffect(()=>{
  if(!trueScale)return;
  const root=measureRef.current;if(!root)return;
  let active=true;
  const measure=()=>{
   if(!active)return;
   const cards=Array.from(root.querySelectorAll<HTMLElement>("[data-scale-key]"));
   const heights:Record<string,number>={};
   let scale=1.5;
   for(const card of cards){
    const minutes=Number(card.dataset.scaleMinutes);
    const key=card.dataset.scaleKey;
    if(!key||!Number.isFinite(minutes)||minutes<=0)continue;
    const height=card.getBoundingClientRect().height+3;
    heights[key]=Math.max(heights[key]??0,height);
    scale=Math.max(scale,height/minutes);
   }
   const contents=Array.from(root.querySelectorAll<HTMLElement>(".sc-time-paper-content"));
   if(!cards.length||!contents.length){setScaledPlan({key:scaleKey,scale:1.5,windows:null});return;}
   // One physical scale for every sheet; enough height for the shortest/wrapped card.
   scale=Math.ceil(scale*4)/4;
   const overhead=Math.max(...contents.map(content=>content.getBoundingClientRect().height-(content.querySelector<HTMLElement>("[data-scale-grid]")?.getBoundingClientRect().height??0)));
   const pageLimit=(spread?9.75:7.25)*96;
   let windows:ScaleWindow[]|null=null;
   // A little extra scale can allow a safe cut between tightly staggered short lessons.
   for(let attempt=0;attempt<5;attempt++){
    const minimums=Object.fromEntries(Object.entries(heights).map(([key,height])=>[key,height/scale]));
    const capacity=Math.floor((pageLimit-overhead-12)/scale);
    windows=trueScaleWindows(timeline,capacity,minimums) as ScaleWindow[]|null;
    if(windows)break;
    if(attempt<4)scale=Math.ceil(scale*1.2*4)/4;
   }
   const next={key:scaleKey,scale,windows};
   setScaledPlan(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);
  };
  const observer=new ResizeObserver(measure);
  root.querySelectorAll(".sc-time-paper-content,[data-scale-key]").forEach(el=>observer.observe(el));
  measure();void document.fonts.ready.then(measure);
  return()=>{active=false;observer.disconnect();};
 },[trueScale,scaleKey,props.sample]);
 useEffect(()=>{
  const contents=Array.from(sheetsRef.current?.querySelectorAll<HTMLElement>(".sc-time-paper-content")??[]);
  const measure=()=>{
   const over=contents.some(c=>c.getBoundingClientRect().height>(spread?9.75:7.25)*96);
   // Guard against any browser rounding or unexpected reflow after sharing tracks.
   if(over&&alignment){setRejectedAlignment(alignment);return;}
   setOverflow(over);
  };
  const observer=new ResizeObserver(measure);
  contents.forEach(c=>observer.observe(c));measure();
  return ()=>observer.disconnect();
 },[spread,split,periodSplit,density,notes,options,alignment,trueScale,matchingPlan,rhythmPlan]);
 return createPortal(<div data-schedule-appearance={appearance} className={"sc-print-root sc-time-paper-root"+(editorial?" is-timetable-print":"")+(ink?" is-ink-saver":"")+(spread?" is-spread":"")} role="dialog" aria-modal="true" aria-label={"Print "+(rhythm?"weekly rhythm":view.toLowerCase())} onClick={onClose}>
  <section className="sc-print-preview sc-time-paper-preview" onClick={e=>e.stopPropagation()}>
   <header className="sc-print-toolbar sc-time-editor">
    <div className="sc-time-editor-heading"><div><h2>Print {rhythm?"Weekly Rhythm":view==="Blocks"?"Time Blocks":"Timetable"}</h2><p>{paperName(props.sample)} · {props.sample.name!==undefined?"Your schedule":"Sample schedule"}</p></div><button ref={closeRef} type="button" aria-label="Close print preview" onClick={onClose}>×</button></div>
    <div className="sc-time-editor-settings">
     <fieldset><legend>Paper</legend>{props.studentControl}<label className="sc-time-editor-select">Orientation<select value={gridPrint&&rhythmMode==="planner"?"spread":layout} disabled={gridPrint&&rhythmMode==="planner"} onChange={e=>setLayout(e.target.value as typeof layout)}><option value="auto">Automatic</option><option value="landscape">Landscape</option><option value="spread">Portrait</option></select></label>
     <label className="sc-time-editor-select">Appearance{blocks?<select value={ink?"mono":"color"} onChange={e=>setAppearance(e.target.value==="mono"?"mono":"accent")}><option value="color">Color</option><option value="mono">Black &amp; white</option></select>:<ScheduleAppearanceSelect value={appearance} onChange={setAppearance}/>}</label>
     {gridPrint&&<div className="sc-time-editor-scale"><span>Layout style</span><label><input type="radio" name="sample-rhythm-layout" checked={rhythmMode==="summary"} onChange={()=>setRhythmMode("summary")}/><span>Weekly summary<small>All visible school days together</small></span></label><label><input type="radio" name="sample-rhythm-layout" checked={rhythmMode==="planner"} onChange={()=>setRhythmMode("planner")}/><span>Planner spread<small>Portrait pages with room for notes</small></span></label></div>}
     {timed&&<div className="sc-time-editor-scale"><span>Time scale</span><label><input type="radio" name="sample-print-scale" checked={scaleMode==="compact"} onChange={()=>setScaleMode("compact")}/><span>Compact<small>Optimized for fewer pages</small></span></label><label><input type="radio" name="sample-print-scale" checked={scaleMode==="true"} onChange={()=>setScaleMode("true")}/><span>True to scale<small>Proportional lesson heights; may span many pages</small></span></label></div>}</fieldset>
     <fieldset><legend>Lesson details</legend>{(["starts","arrangement","guidance"] as const).filter(k=>k!=="starts"||timed).map(k=><label key={k}><input type="checkbox" checked={options[k]} onChange={e=>setOptions(old=>({...old,[k]:e.target.checked}))}/>{{starts:"Lesson start times",arrangement:"Shared lessons",guidance:"Teacher involvement"}[k]}</label>)}
     {canHaveNotes&&<label><input type="checkbox" checked={notes} onChange={e=>setNotesChoice(e.target.checked)}/>{gridPrint?"Notes space":"Notes column"}</label>}{gridPrint&&rhythmPlan&&!canHaveNotes&&<small className="sc-print-note">No extra notes space fits in this layout.</small>}{!gridPrint&&canHaveNotes&&!trueScale&&notesFit&&!notesFit.ok&&<small className="sc-print-note">Notes may require extra page space.</small>}</fieldset>
     <fieldset><legend>Time totals</legend>{!rhythm&&<><label><input type="checkbox" checked={options.daily} onChange={e=>setOptions(old=>({...old,daily:e.target.checked}))}/>Daily totals</label>
     {options.daily&&<details className="sc-time-editor-detail"><summary>Include in daily totals</summary>{dailyChoices.map(def=><label key={def.id}><input type="checkbox" checked={!dailyExcluded.includes(def.id)} onChange={e=>setDailyExcluded(old=>e.target.checked?old.filter(id=>id!==def.id):[...old,def.id])}/>{def.title}</label>)}</details>}</>}
     <label><input type="checkbox" checked={options.sections} onChange={e=>setOptions(old=>({...old,sections:e.target.checked}))}/>Section totals</label>
     {options.sections&&<details className="sc-time-editor-detail"><summary>Show section totals for</summary>{sectionChoices.map(def=><label key={def.id}><input type="checkbox" checked={!sectionExcluded.includes(def.id)} onChange={e=>setSectionExcluded(old=>e.target.checked?old.filter(id=>id!==def.id):[...old,def.id])}/>{def.title}</label>)}</details>}</fieldset>
    </div>
    <div className="sc-time-editor-bottom"><p className="sc-time-editor-estimate" role="status">{spread?"Letter · portrait": "Letter · landscape"}{ready&&!overflow?" · "+estimatedPages+(estimatedPages===1?" page":" pages")+" estimated":""}</p>
     {gridPrint&&!printSections.length&&<p className="sc-print-note" role="status">No scheduled lessons in this selection.</p>}{gridPrint&&printSections.length>0&&measuredRhythm&&!rhythmPlan&&<p className="sc-print-note" role="status">This layout could not fit a full lesson row. Try another orientation.</p>}
     {trueScale&&matchingPlan&&!pageCount&&<p className="sc-print-note" role="status">No safe page break at this scale. Try another orientation or Compact.</p>}
     {overflow&&<p className="sc-print-note" role="status">{trueScale?"A page exceeds the paper area. Try another orientation or Compact.":"This schedule may need extra pages. Check the print preview."}</p>}
     <button className="sc-print-action" type="button" disabled={!ready} onClick={()=>window.print()}><Printer size={16} aria-hidden="true"/> Print / Save PDF</button>
    </div>
   </header>
   <div ref={measureRef} className="sc-time-paper-measure" aria-hidden="true">{gridPrint?([1,.7,.4,.1].flatMap(d=>(["land","portrait","planner"] as const).map(kind=><div key={kind+d} data-rhythm-fit={kind} data-density={d}>{(kind==="planner"?plannerWeeks:[printDays]).map(week=><RhythmSheet key={week[0]} {...paperProps} kind={kind} week={week} options={paperOptions} sections={printSections} blocks={blocks} density={d} page={{slices:printSections.map(section=>({period:section.id,start:0,end:gridRows(section)})),bottomNotes:0,sideNotes:0}} probe/>)}</div>))):trueScale?scaleWeeks.map(week=><TrueScaleSheet key={week[0]} {...paperProps} options={paperOptions} week={week} spread={spread} sections={scaleSections} timeline={timeline} probe/>):editorial?DENSITIES.flatMap(d=>["land","portrait","portraitNotes",...(timed?["portraitShared"]:[]),"split","splitNotes",...(visiblePeriods.length===2?["period"]:[])].map(kind=>{
    const candidateOptions={...options,notes:kind.endsWith("Notes")};
    return <div key={kind+d} data-fit={kind} data-density={d}>{kind==="land"||kind==="portraitShared"?<Sheet {...paperProps} options={candidateOptions} week={printDays} density={d} measureShared={kind==="portraitShared"}/>:kind==="period"?visiblePeriods.map(period=><Sheet key={period} {...paperProps} options={candidateOptions} week={printDays} density={d} periodFilter={period}/>):<>{!kind.endsWith("Notes")&&<Sheet {...paperProps} options={candidateOptions} week={printDays.slice(0,3)} spread={kind.startsWith("portrait")} split={kind.startsWith("split")} density={d}/>}<Sheet {...paperProps} options={candidateOptions} week={printDays.slice(3)} spread={kind.startsWith("portrait")} split={kind.startsWith("split")} density={d}/></>}</div>;
   })):<Sheet {...paperProps} options={options} week={printDays}/>}</div>
   <div ref={sheetsRef} className="sc-print-sheets">
    {gridPrint?rhythmPlan?.pages.flatMap((page,i)=>(rhythmKind==="planner"?plannerWeeks:[printDays]).map(week=><RhythmSheet key={i+":"+week[0]} {...paperProps} kind={rhythmKind} week={week} page={page} options={paperOptions} sections={printSections} blocks={blocks} density={rhythmPlan.density} slotHeight={rhythmPlan.slotHeight} slotHeights={rhythmPlan.slotHeights} rowHeights={rhythmPlan.rowHeights} notes={notes}/>)):trueScale?scalePages.flatMap((window,i)=>scaleWeeks.map((week,j)=><TrueScaleSheet key={window.start+":"+week[0]} {...paperProps} options={paperOptions} week={week} spread={spread} sections={scaleSections} timeline={timeline} window={window} scale={matchingPlan?.scale} pageNumber={i*scaleWeeks.length+j+1} pageCount={pageCount}/>)):periodSplit?visiblePeriods.map(period=><Sheet key={period} {...paperProps} options={paperOptions} week={printDays} density={density} periodFilter={period}/>):spread||split?<><Sheet {...paperProps} options={paperOptions} week={printDays.slice(0,3)} spread={spread} split={split} density={density} alignment={alignment}/><Sheet {...paperProps} options={paperOptions} week={printDays.slice(3)} spread={spread} split={split} density={density} alignment={alignment}/></>:<Sheet {...paperProps} options={paperOptions} week={printDays} density={density}/>}
   </div>
  </section>
 </div>,document.body);
}
