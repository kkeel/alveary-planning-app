import type {CSSProperties,ReactNode} from "react";
import type {DailyAlignment} from "./daily-alignment.mjs";
import type {WeekdayPlacement} from "./organization.mjs";
import {contiguousRuns} from "./daily-layout.mjs";
import {openSpaceBlock,type OpenSpaceSource} from "./daily-spacing.mjs";
import {CLOCK_SCALE,clockLabel,type ClockPeriod} from "./timetable.mjs";
type Student={id:string;displayName:string};
type Props={day:string;students:Student[];rows:WeekdayPlacement[];section:"Morning"|"Afternoon";alignment:DailyAlignment;clock:ClockPeriod|null;review:ReactNode;fallback:(sid:string)=>ReactNode;card:(p:WeekdayPlacement,sid:string,names?:string[])=>ReactNode;add:(sid:string)=>ReactNode;drop:(sid:string,before?:string,gap?:boolean)=>ReactNode;gap:(source:OpenSpaceSource)=>ReactNode;spacing:(sid:string,lane:DailyAlignment["lanes"][number])=>ReactNode;tint:(key:string)=>CSSProperties;};
export default function TimetableBoard({day,students,rows,section,alignment,clock,review,fallback,card,add,drop,gap,spacing,tint}:Props){
 const ids=students.map(s=>s.id),lanes=ids.map(id=>alignment.lanes.find(l=>l.studentId===id));
 const columns="repeat("+Math.max(1,ids.length)+",minmax(0,1fr))";
 const byId=new Map(rows.map(p=>[p.id,p]));
 const visible=alignment.nodes.filter(n=>n.studentIds.some(id=>ids.includes(id)));
 const style={gridTemplateColumns:columns};
 const height=clock?Math.min(1440-clock.start,Math.max(60,Math.ceil(clock.elapsed/10)*10)):0;
 const ticks=clock?Array.from({length:Math.floor((clock.start+height)/10)-Math.ceil(clock.start/10)+1},(_,i)=>Math.ceil(clock.start/10)*10+i*10):[];
 const position=(start:number,end:number,first:number,last:number):CSSProperties=>({gridColumn:(first+1)+" / "+(last+1),gridRow:1,alignSelf:"start",marginTop:start*CLOCK_SCALE,height:(end-start)*CLOCK_SCALE});
 return <section className="sc-timetable-period" aria-label={day+" "+section}>
 <div className="sc-timetable-period-heading"><span>{section==="Morning"?"Morning":"Afternoon Work"}</span>{clock&&<span>{clockLabel(clock.start)}{clock.elapsed>0?" – "+clockLabel(clock.end):""}</span>}</div>
 {review}
 <div className="sc-board-scroll"><div className="sc-timetable-board" style={{minWidth:"calc(64px + "+Math.max(1,ids.length)+" * var(--sc-column-min,235px))"}}>
 <div className="sc-timetable-headers" style={style}>{students.map(s=><h3 key={s.id}>{s.displayName}</h3>)}</div>
 {!clock?<><p className="sc-daily-layout-note">Clock times are unavailable until lesson order, durations and the day’s time range are resolved.</p><div className="sc-timetable-fallback" style={style}>{students.map(s=><div key={s.id}>{fallback(s.id)}</div>)}</div></>:<div className="sc-timetable-body">
 <div className="sc-timetable-rail" style={{height:height*CLOCK_SCALE}}>{ticks.map(t=><span key={t} className={t%60===0?"is-hour":undefined} style={{top:(t-clock.start)*CLOCK_SCALE}}>{clockLabel(t)}</span>)}</div>
 <div className="sc-timetable-track" style={{...style,height:height*CLOCK_SCALE}}>
 {ticks.map(t=><div key={t} aria-hidden="true" className={"sc-timetable-line"+(t%60===0?" is-hour":"")} style={{top:(t-clock.start)*CLOCK_SCALE}}/>)}
 {lanes.map((lane,i)=><div className="sc-timetable-lane" key={ids[i]} style={{gridColumn:i+1,gridRow:1}}/>)}
 {lanes.flatMap((lane,i)=>{
  if(!lane)return [];let end=0;const gaps:ReactNode[]=[];
  for(const a of lane.activities){if(a.start===null||a.end===null)continue;if(a.start>end){const g=openSpaceBlock(lane,day,section,a.placementId);gaps.push(<div key={"gap:"+a.placementId} className="sc-daily-gap sc-timetable-gap" style={position(end,a.start,i,i+1)}>{drop(lane.studentId,a.placementId,true)}{a.start-end>=8&&gap(g)}</div>);}end=a.end;}
  const trailing=openSpaceBlock(lane,day,section,null);if(trailing.minutes>0)gaps.push(<div key={"gap:end:"+lane.studentId} className="sc-daily-gap sc-timetable-gap" style={position(end,end+trailing.minutes,i,i+1)}>{drop(lane.studentId,undefined,true)}{trailing.minutes>=8&&gap(trailing)}</div>);
  return gaps;
 })}
 {visible.flatMap(n=>{
  if(n.start===null||n.end===null)return [];const runs=contiguousRuns(ids,n.studentIds);
  const names=n.shared?students.filter(s=>n.studentIds.includes(s.id)).map(s=>s.displayName):undefined;
  const cards=runs.map(run=>{const lane=lanes[run.start],pid=lane?.activities.find(a=>a.nodeId===n.id)?.placementId,p=pid?byId.get(pid):undefined;if(!p)return null;return <div key={n.id+":"+ids[run.start]} className={"sc-timetable-cell sc-daily-cell"+(n.shared?" is-shared":"")+(n.minutes<15?" is-short":"")+(n.minutes<8?" is-tiny":"")} style={position(n.start!,n.end!,run.start,run.end)} aria-label={clockLabel(clock.start+n.start!)+" to "+clockLabel(clock.start+n.end!)}><div className="sc-timetable-drop">{drop(ids[run.start],p.id)}</div>{card(p,ids[run.start],names)}</div>;});
  if(runs.length>1){const p=byId.get(n.placementIds[0]);cards.push(<div key={"link:"+n.id} className="sc-timetable-connection" aria-hidden="true" style={{...position(n.start,n.end,runs[0].start,runs[runs.length-1].end),...(p?tint(p.key):{})}}/>);}
  return cards;
 })}
 </div></div>}
 <div className="sc-timetable-add" style={style}>{students.map((s,i)=><div key={s.id}>{drop(s.id)}{add(s.id)}{lanes[i]&&spacing(s.id,lanes[i]!)}</div>)}</div>
 </div></div></section>;
}
