import {useRef,useState,type CSSProperties,type ReactNode,type DragEvent,type MouseEvent} from "react";
import {SectionTitle} from "./SectionTitle";
import type {DailyTotalPreference} from "./DailyTotal";
import {Clock,Plus,Pencil,Sun,Sunset} from "lucide-react";
import type {DailyAlignment} from "./daily-alignment.mjs";
import type {WeekdayPlacement} from "./organization.mjs";
import {contiguousRuns} from "./daily-layout.mjs";
import {openSpaceBlock,type OpenSpaceSource} from "./daily-spacing.mjs";
import {CLOCK_SCALE,clockLabel,clockMinute,timetableTrackMinutes,timetableFreeSlots,type ClockPeriod} from "./timetable.mjs";
type Student={id:string;displayName:string};
export type WeeklyClockWindow={start:number;height:number};
export function WeeklyTimeRail({window}:{window:WeeklyClockWindow}){
 const {start,height}=window;
 const ticks=Array.from({length:Math.floor((start+height)/10)-Math.ceil(start/10)+1},(_,i)=>Math.ceil(start/10)*10+i*10);
 return <div className="sc-timetable-rail sc-week-time-rail" style={{height:height*CLOCK_SCALE}}><span className="is-hour" style={{top:0}}>{clockLabel(start)}</span>{ticks.filter(t=>t-start>=5).map(t=><span key={t} className={t%60===0?"is-hour":undefined} style={{top:(t-start)*CLOCK_SCALE}}>{clockLabel(t)}</span>)}</div>;
}
export function TimetableHeadingTotals({morning,afternoon}:{morning?:string;afternoon?:string}){
 return <span className="sc-timetable-heading-totals">
  {morning!==undefined&&<span title={"Morning: "+morning}><Sun size={12} aria-hidden="true"/><span className="sr-only">Morning: </span>{morning}</span>}
  {afternoon!==undefined&&<span title={"Afternoon: "+afternoon}><Sunset size={12} aria-hidden="true"/><span className="sr-only">Afternoon: </span>{afternoon}</span>}
 </span>;
}
type Props={sectionPreference?:DailyTotalPreference;sectionId?:string;sectionTotals?:string[];onEditTitle?:(anchor:HTMLButtonElement)=>void;weeklyLane?:boolean;weeklyWindow?:WeeklyClockWindow;label?:string;allStudents?:Student[];onEditBlock?:(e:MouseEvent<HTMLButtonElement>)=>void;readOnlyStart?:boolean;compactTrack?:boolean;clockDropInfo:(sid:string)=>number|null;onClockDrop:(e:DragEvent,sid:string,minute:number)=>void;startGoal:string;onStartChange:(value:string)=>void;onAddAt:(sid:string,minute:number)=>void;dragging:boolean;day:string;students:Student[];rows:WeekdayPlacement[];section:"Morning"|"Afternoon";alignment:DailyAlignment;clock:ClockPeriod|null;review:ReactNode;fallback:(sid:string)=>ReactNode;card:(p:WeekdayPlacement,sid:string,names?:string[])=>ReactNode;drop:(sid:string,before?:string,gap?:boolean)=>ReactNode;gap:(source:OpenSpaceSource)=>ReactNode;spacing:(sid:string,lane:DailyAlignment["lanes"][number])=>ReactNode;tint:(key:string)=>CSSProperties;};
const boardWidth=(count:number,clockRail:boolean)=>"calc("+(clockRail?64:Math.max(0,count-1)*6)+"px + "+Math.max(1,count)+" * var(--sc-column-min,235px))";
// Keep the column headings outside the horizontal overflow container so they
// can stick under the scheduling toolbar even while the document scrolls.
export function TimetableDayFrame({students,children,clockRail=true,topControls,headingAction,headingTotals}:{students:Student[];children:ReactNode;clockRail?:boolean;topControls?:ReactNode;headingAction?:(student:Student)=>ReactNode;headingTotals?:(student:Student)=>ReactNode}){
 const headings=useRef<HTMLDivElement>(null);
 return <div className={"sc-timetable-day-frame"+(clockRail?"":" sc-timetable-no-rail")}>
  <div className="sc-timetable-sticky">{topControls}<div ref={headings} className="sc-timetable-heading-scroll"><div style={{minWidth:boardWidth(students.length,clockRail)}}><div className="sc-timetable-headers" style={{gridTemplateColumns:"repeat("+Math.max(1,students.length)+",minmax(0,1fr))"}}>{students.map(s=><h3 key={s.id} className={headingTotals?"sc-timetable-total-heading":undefined}>{headingTotals?<><span className="sc-timetable-heading-name">{s.displayName}</span>{headingTotals(s)}{headingAction?.(s)}</>:<>{s.displayName}{headingAction?.(s)}</>}</h3>)}</div></div></div></div>
  <div className="sc-board-scroll sc-timetable-scroll" onScroll={e=>{if(headings.current)headings.current.scrollLeft=e.currentTarget.scrollLeft;}}><div className="sc-timetable-board" style={{minWidth:boardWidth(students.length,clockRail)}}>{children}</div></div>
 </div>;
}
// Native time fields allow multi-part keyboard edits without moving the schedule
// at each keystroke. A valid value is committed when editing finishes.
export function PeriodStartField({section,goal,actual,onChange,rail=false,optional=false}:{section:string;goal:string;actual:number|null;onChange:(value:string)=>void;rail?:boolean;optional?:boolean}){
 const [draft,setDraft]=useState<string|null>(null);
 const trigger=useRef<HTMLButtonElement>(null);
 const finished=useRef(false);
 const label=section+" start time";
 const finish=(value:string,commit:boolean,restoreFocus=false)=>{
  if(finished.current)return;
  finished.current=true;
  if(commit&&(clockMinute(value)!==null||optional&&value==="")&&value!==goal)onChange(value);
  setDraft(null);
  if(restoreFocus)requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));
 };
 return draft===null?<button ref={trigger} type="button" className={rail?"sc-timetable-rail-start":"sc-timetable-start"} title={"Edit "+label.toLowerCase()} aria-label={"Edit "+label.toLowerCase()} onClick={()=>{finished.current=false;setDraft(goal);}}>{actual===null?"No start target":clockLabel(actual)}{!rail&&<Clock size={13} aria-hidden="true"/>}</button>:
  <input autoFocus className={"sc-timetable-start-input"+(rail?" sc-timetable-rail-start-input":"")} type="time" aria-label={label} required={!optional} value={draft}
   onChange={e=>setDraft(e.target.value)}
   onBlur={e=>finish(e.currentTarget.value,true)}
   onKeyDown={e=>{if(e.key==="Enter"||e.key==="Escape"){e.preventDefault();e.stopPropagation();finish(e.currentTarget.value,e.key==="Enter",true);}}}/>;
}
export default function TimetableBoard({weeklyLane=false,weeklyWindow,label,allStudents,onEditBlock,sectionPreference,sectionId,sectionTotals,onEditTitle,readOnlyStart=false,compactTrack=false,day,students,rows,section,alignment,clock,review,fallback,card,drop,gap,spacing,tint,startGoal,onStartChange,onAddAt,dragging,clockDropInfo,onClockDrop}:Props){
 const [preview,setPreview]=useState<{column:number;minute:number;length:number}|null>(null);
 const ids=students.map(s=>s.id),lanes=ids.map(id=>alignment.lanes.find(l=>l.studentId===id));
 const columns="repeat("+Math.max(1,ids.length)+",minmax(0,1fr))";
 const byId=new Map(rows.map(p=>[p.id,p]));
 const visible=alignment.nodes.filter(n=>n.studentIds.some(id=>ids.includes(id)));
 const style={gridTemplateColumns:columns};
 const height=weeklyWindow?.height??(clock?(compactTrack?Math.min(1440-clock.start,Math.max(10,Math.ceil(clock.elapsed/10)*10+(dragging?40:10))):timetableTrackMinutes(clock,dragging)):0);
 const origin=weeklyWindow?.start??clock?.start??0;
 const offset=(clock?.start??origin)-origin;
 const clockTarget=(e:DragEvent<HTMLDivElement>)=>{
  if(!clock||!ids.length)return null;
  const rect=e.currentTarget.getBoundingClientRect();
  const column=Math.max(0,Math.min(ids.length-1,Math.floor((e.clientX-rect.left)/rect.width*ids.length)));
  const length=clockDropInfo(ids[column]);if(!length)return null;
  const minute=Math.min(1439,Math.round((origin+(e.clientY-rect.top)/CLOCK_SCALE)/5)*5);
  if(weeklyLane&&minute<clock.start)return null;
  return {column,minute:Math.max(clock.start,minute),length};
 };
 const ticks=clock?Array.from({length:Math.floor((origin+height)/10)-Math.ceil(origin/10)+1},(_,i)=>Math.ceil(origin/10)*10+i*10):[];
 const position=(start:number,end:number,first:number,last:number):CSSProperties=>({gridColumn:(first+1)+" / "+(last+1),gridRow:1,alignSelf:"start",marginTop:(start+offset)*CLOCK_SCALE,height:(end-start)*CLOCK_SCALE});
 return <section className={"sc-timetable-period"+(weeklyLane?" sc-timetable-week-lane":"")} aria-label={day+" "+(label??section)}>
 {!weeklyLane&&<><div className="sc-timetable-period-heading"><div className="sc-timetable-period-label">{sectionPreference&&sectionId?<SectionTitle title={label??(section==="Morning"?"Morning":"Afternoon Work")} sectionId={sectionId} preference={sectionPreference} onEdit={onEditTitle}/>:<span>{label??(section==="Morning"?"Morning":"Afternoon Work")}</span>}</div><div className="sc-timetable-clock">{readOnlyStart?<span>{clock?clockLabel(clock.start):"Time unresolved"}</span>:<PeriodStartField section={section} goal={startGoal} actual={clock?.start??clockMinute(startGoal)??0} onChange={onStartChange}/>}{clock&&clock.elapsed>0&&<span>– {clockLabel(clock.end)}</span>}{onEditBlock&&<button type="button" className="sc-timetable-start sc-timetable-block-edit" title={"Edit "+label+" block"} aria-label={"Edit "+label+" block"} onClick={onEditBlock}><Pencil size={14} aria-hidden="true"/></button>}</div></div>
 {sectionTotals&&sectionPreference&&sectionId&&!sectionPreference.excluded.includes(sectionId)&&<div className="sc-day-section-totals" style={style}>{students.map((s,i)=><span key={s.id} title={s.displayName+" section total"}>{sectionTotals[i]}</span>)}</div>}
 {review}</>}

 {!clock?<><p className="sc-daily-layout-note">Clock times are unavailable until lesson order, durations and the day’s time range are resolved.</p><div className="sc-timetable-fallback" style={style}>{students.map(s=><div key={s.id}>{fallback(s.id)}</div>)}</div></>:<div className="sc-timetable-body">
 {!weeklyLane&&<div className="sc-timetable-rail" style={{height:height*CLOCK_SCALE}}>{readOnlyStart?<span className="sc-timetable-rail-start">{clockLabel(clock.start)}</span>:<PeriodStartField rail section={section} goal={startGoal} actual={clock.start} onChange={onStartChange}/>}{ticks.filter(t=>t-clock.start>=5).map(t=><span key={t} className={t%60===0?"is-hour":undefined} style={{top:(t-clock.start)*CLOCK_SCALE}}>{clockLabel(t)}</span>)}</div>}
 <div className="sc-timetable-track" style={{...style,height:height*CLOCK_SCALE}} onDragOverCapture={e=>{const target=clockTarget(e);if(!target)return;e.preventDefault();e.stopPropagation();setPreview(target);}} onDragLeave={e=>{if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setPreview(null);}} onDropCapture={e=>{const target=clockTarget(e);setPreview(null);if(target)onClockDrop(e,ids[target.column],target.minute);}}>
 {dragging&&preview&&<div className="sc-timetable-clock-preview" style={{left:(preview.column/ids.length*100)+"%",width:(100/ids.length)+"%",top:(preview.minute-origin)*CLOCK_SCALE,height:preview.length*CLOCK_SCALE}}>{clockLabel(preview.minute)} – {clockLabel(Math.min(1440,preview.minute+preview.length))}</div>}
 {ticks.map(t=><div key={t} aria-hidden="true" className={"sc-timetable-line"+(t%60===0?" is-hour":"")} style={{top:(t-origin)*CLOCK_SCALE}}/>)}
 {lanes.map((lane,i)=><div className="sc-timetable-lane" key={ids[i]} style={{gridColumn:i+1,gridRow:1}}/>)}
 {lanes.flatMap((lane,i)=>{
  if(!lane)return [];let end=0;const gaps:ReactNode[]=[];
  for(const a of lane.activities){if(a.start===null||a.end===null)continue;if(a.start>end){const g=openSpaceBlock(lane,day,section,a.placementId);gaps.push(<div key={"gap:"+a.placementId} className="sc-daily-gap sc-timetable-gap" style={position(end,a.start,i,i+1)}>{drop(lane.studentId,a.placementId,true)}{a.start-end>=8&&gap(g)}</div>);}end=a.end;}
  const trailing=openSpaceBlock(lane,day,section,null);if(trailing.minutes>0)gaps.push(<div key={"gap:end:"+lane.studentId} className="sc-daily-gap sc-timetable-gap" style={position(end,end+trailing.minutes,i,i+1)}>{drop(lane.studentId,undefined,true)}{trailing.minutes>=8&&gap(trailing)}</div>);
  // Blank trailing clock slots are real destinations, not artificial lessons.
  // Explicit trailing openings retain their original fill/drag semantics.
  const freeStart=end+trailing.minutes,offsets=ticks.map(t=>t-clock.start);
  for(const {start:t,end:slotEnd} of trailing.minutes>0?[]:timetableFreeSlots(freeStart,height-offset,offsets)){
   gaps.push(<div key={"free:"+lane.studentId+":"+t} className={"sc-timetable-free-slot"+(t===freeStart?" is-first":"")} style={position(t,slotEnd,i,i+1)}>{drop(lane.studentId)}<button type="button" className="sc-timetable-free-add" title={"Add activity at "+clockLabel(clock.start+t)} aria-label={"Add activity for "+students[i].displayName+" at "+clockLabel(clock.start+t)} onClick={()=>onAddAt(lane.studentId,clock.start+t)}><Plus size={14} aria-hidden="true"/></button></div>);
  }
  return gaps;
 })}
 {visible.flatMap(n=>{
  if(n.start===null||n.end===null)return [];const runs=contiguousRuns(ids,n.studentIds);
  const names=n.shared?(allStudents??students).filter(s=>n.studentIds.includes(s.id)).map(s=>s.displayName):undefined;
  const cards=runs.map(run=>{const lane=lanes[run.start],pid=lane?.activities.find(a=>a.nodeId===n.id)?.placementId,p=pid?byId.get(pid):undefined;if(!p)return null;return <div key={n.id+":"+ids[run.start]} className={"sc-timetable-cell sc-daily-cell"+(n.shared?" is-shared":"")+(n.minutes<15?" is-short":"")+(n.minutes<8?" is-tiny":"")} style={position(n.start!,n.end!,run.start,run.end)} aria-label={clockLabel(clock.start+n.start!)+" to "+clockLabel(clock.start+n.end!)}><div className="sc-timetable-drop">{drop(ids[run.start],p.id)}</div>{card(p,ids[run.start],names)}</div>;});
  if(runs.length>1){const p=byId.get(n.placementIds[0]);cards.push(<div key={"link:"+n.id} className="sc-timetable-connection" aria-hidden="true" style={{...position(n.start,n.end,runs[0].start,runs[runs.length-1].end),...(p?tint(p.key):{})}}/>);}
  return cards;
 })}
 </div></div>}
 {clock&&(dragging||lanes.some(l=>l?.unresolvedSpacing.length))&&<div className="sc-timetable-end-controls" style={style}>{students.map((s,i)=><div key={s.id}>{dragging&&drop(s.id)}{lanes[i]&&spacing(s.id,lanes[i]!)}</div>)}</div>}
 {weeklyLane&&review}
 </section>;
}
