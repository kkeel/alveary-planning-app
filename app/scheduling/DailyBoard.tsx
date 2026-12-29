import type {ReactNode,CSSProperties} from "react";
import {resolveDailyAlignment,type DailyAlignment} from "./daily-alignment.mjs";
import {dailyLayout,contiguousRuns} from "./daily-layout.mjs";
import {openSpaceBlock,type DailySpacing,type OpenSpaceSource} from "./daily-spacing.mjs";
import type {WeekdayPlacement} from "./organization.mjs";
import type {Batch} from "./desk-groups.mjs";

type Student={id:string;displayName:string};
export type SchedulePeriodFilter="Both"|"Morning"|"Afternoon";
type Props={
 groupMode?:boolean;alignmentOverride?:DailyAlignment;forceFallback?:boolean;hideHeadings?:boolean;periodFilter?:SchedulePeriodFilter;mode?:"compact"|"expanded";previewSection?:string;day:string;students:Student[];rows:WeekdayPlacement[];batches:Batch[];spacing?:DailySpacing[];
 duration:(key:string)=>number;timeLabel:(minutes:number)=>string;
 heading:(student:Student)=>ReactNode;
 card:(placement:WeekdayPlacement,studentId:string,sharedNames?:string[])=>ReactNode;
 fallback:(section:string,studentId:string)=>ReactNode;
 reviewOrder:(section:string)=>ReactNode;
 teacherReview?:(section:string)=>ReactNode;
 hasHiddenOrderConflict:(section:string)=>boolean;
 add:(section:string,studentId:string)=>ReactNode;
 dropSlot:(section:string,studentId:string,beforeId?:string)=>ReactNode;
 gapDrop:(section:string,studentId:string,beforeId?:string)=>ReactNode;
 gapControl:(source:OpenSpaceSource)=>ReactNode;
 spacingControls:(section:string,studentId:string,unresolved:DailySpacing[])=>ReactNode;
 tint:(key:string)=>CSSProperties;
};
export default function DailyBoard(props:Props){
 const {day,students,rows,batches,spacing,duration,timeLabel,heading,card,fallback,add,dropSlot,gapDrop,tint}=props;
 const studentIds=students.map(s=>s.id);
 const isPreview=!!props.previewSection&&!props.groupMode;
 const byId=new Map(rows.map(p=>[p.id,p]));
 const names=(ids:string[])=>students.filter(s=>ids.includes(s.id)).map(s=>s.displayName);
 function period(section:string){
  const aligned=props.alignmentOverride?{...props.alignmentOverride,lanes:studentIds.flatMap(id=>props.alignmentOverride!.lanes.filter(l=>l.studentId===id))}:resolveDailyAlignment({rows,studentIds,batches,day,section,duration,spacing});
  const layout=props.forceFallback?null:dailyLayout(aligned,props.mode);
  const hiddenConflict=!isPreview&&props.hasHiddenOrderConflict(section);
  if(!layout)return <>
   {!isPreview&&<>
    {(aligned.conflict||hiddenConflict)&&props.reviewOrder(section)}
    {!aligned.conflict&&!props.forceFallback&&<div className="sc-daily-layout-note" role="status">Some lesson times are unknown. Individual sequences are shown until timing is available.</div>}
   </>}
   {students.map(s=>fallback(section,s.id))}
  </>;
  const {boundaries,tracks}=layout;
  const line=(time:number)=>boundaries.indexOf(time)+2;
  const finalRow=tracks.length+2;
  const gridStyle=(col:number,endCol:number,start:number,end:number):CSSProperties=>({gridColumn:(col+1)+" / "+(endCol+1),gridRow:line(start)+" / "+line(end)});
  return <>{hiddenConflict&&props.reviewOrder(section)}{!isPreview&&props.teacherReview?.(section)}<div className="sc-daily-period" style={{gridTemplateColumns:"repeat("+Math.max(1,students.length)+",minmax(0,1fr))",gridTemplateRows:["auto",...tracks.map(h=>"minmax("+h+"px,auto)"),"auto"].join(" ")}}>
   {aligned.lanes.map((lane,i)=><div key={"lane:"+lane.studentId} className="sc-daily-lane-bg" style={{gridColumn:i+1,gridRow:"1 / "+(finalRow+1)}}/>)}
   {!props.groupMode&&aligned.lanes.map((lane,i)=><div key={"total:"+lane.studentId} className="sc-section-total sc-daily-total" style={{gridColumn:i+1,gridRow:1}}><span className="sr-only">{section}</span><strong>{timeLabel(lane.scheduledMinutes)}</strong></div>)}
   {!isPreview&&aligned.lanes.flatMap((lane,i)=>{
    let end=0;
    const blocks:ReactNode[]=[];
    for(const a of lane.activities){
     if(a.start===null||a.end===null)continue;
     const g=openSpaceBlock(lane,day,section,a.placementId);
     if(a.start>end)blocks.push(<div key={"gap:"+a.placementId} className="sc-daily-gap" style={gridStyle(i,i+1,end,a.start)}>{gapDrop(section,lane.studentId,a.placementId)}{props.gapControl(g)}</div>);
     end=a.end;
    }
    const trailing=openSpaceBlock(lane,day,section,null);
    if(trailing.minutes>0)blocks.push(<div key={"gap:end:"+lane.studentId} className="sc-daily-gap" style={gridStyle(i,i+1,end,end+trailing.minutes)}>{gapDrop(section,lane.studentId)}{props.gapControl(trailing)}</div>);
    return blocks;
   })}
   {aligned.nodes.flatMap(node=>{
    if(node.start===null||node.end===null)return [];
    const runs=contiguousRuns(studentIds,node.studentIds),sharedNames=node.shared?names(node.studentIds):undefined;
    const cards=runs.map(run=>{
     const sid=studentIds[run.start];
     const pid=aligned.lanes[run.start].activities.find(a=>a.nodeId===node.id)?.placementId;
     const p=pid?byId.get(pid):undefined;
     if(!p)return null;
     return <div key={node.id+":"+sid} className={"sc-daily-cell"+(node.shared?" is-shared":"")} style={gridStyle(run.start,run.end,node.start!,node.end!)}>
      {!isPreview&&<div className="sc-daily-run-slots" style={{gridTemplateColumns:"repeat("+(run.end-run.start)+",minmax(0,1fr))"}}>{studentIds.slice(run.start,run.end).map((studentId,i)=>{const beforeId=aligned.lanes[run.start+i].activities.find(a=>a.nodeId===node.id)?.placementId;return <div key={studentId}>{dropSlot(section,studentId,beforeId)}</div>;})}</div>}
      {card(p,sid,sharedNames)}
     </div>;
    });
    if(runs.length>1){
     const p=byId.get(node.placementIds[0]);
     cards.push(<div key={"link:"+node.id} aria-hidden="true" className="sc-daily-connection" style={{...gridStyle(runs[0].start,runs[runs.length-1].end,node.start,node.end),...(p?tint(p.key):{})}}/>);
    }
    return cards;
   })}
   {!isPreview&&aligned.lanes.map((lane,i)=><div key={"add:"+lane.studentId} className="sc-daily-add" style={{gridColumn:i+1,gridRow:finalRow}}>
    {dropSlot(section,lane.studentId)}<div className="sc-daily-add-actions">{add(section,lane.studentId)}{props.spacingControls(section,lane.studentId,lane.unresolvedSpacing)}</div>
   </div>)}
  </div></>;
 }
 return <div className="sc-board-scroll"><div className={"sc-board sc-family-day sc-smart-day sc-density-"+(props.mode??"compact")} style={{gridTemplateColumns:"repeat("+Math.max(1,students.length)+",minmax(var(--sc-column-min),1fr))",minWidth:"calc("+Math.max(1,students.length)+" * var(--sc-column-min) + "+Math.max(0,students.length-1)*6+"px)"}}>
  {!props.hideHeadings&&students.map(heading)}
  {props.previewSection?period(props.previewSection):<>{props.periodFilter!=="Afternoon"&&period("Morning")}
  {props.periodFilter!=="Morning"&&<>{props.periodFilter!=="Afternoon"&&<div className="sc-section-divider" role="heading" aria-level={3}><span>Afternoon Work</span></div>}{period("Afternoon")}</>}</>}
 </div></div>;
}
