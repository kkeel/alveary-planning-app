"use client";
import {useState} from "react";
import {dayRows,dailyWorkId,studentForKey,type ScheduleState,type WeekdayPlacement,type Guidance} from "./organization.mjs";
import type {Day} from "./sample-catalog-client";
import type {PaperSchedule} from "./schedule-paper";
import type {SchedulePeriodFilter} from "./DailyBoard";
import type {DailyTotalPreference} from "./DailyTotal";
import SampleTimePrintPreview from "./samples/SampleTimePrintPreview";
import SampleChecklistPrintPreview from "./samples/SampleChecklistPrintPreview";
import SampleLoopPrintPreview from "./samples/SampleLoopPrintPreview";
import type {SampleLoopGroup} from "./sample-loops.mjs";
type Props={
 view:"Weekly"|"Weekly Planner"|"Timetable"|"Blocks"|"Loop";loopAppearance?:(id:string,sid:string)=>{title?:string;color?:string;style?:"full"|"header"};clockFor?:(p:WeekdayPlacement)=>{clockStart?:number;clockEnd?:number};students:{id:string;displayName:string}[];days:Day[];schedule:ScheduleState;period:SchedulePeriodFilter;
 duration:(key:string)=>number;titleFor:(key:string)=>string;subjectFor:(key:string)=>string|null;minutesPlusFor:(key:string)=>boolean;
 guidanceFor:(key:string)=>Guidance|null;sharedFor:(p:WeekdayPlacement)=>boolean;groupFor:(p:WeekdayPlacement)=>string;totalGroups:{id:string;title:string;color?:string}[];dayColor:(day:string)=>string;
 preference:DailyTotalPreference;sectionPreference:DailyTotalPreference;details:{guidance:boolean;arrangement:boolean};onClose:()=>void;
};
// A read-only paper projection of the actual builder lanes. Never use sample
// grade placements or modify the working draft.
export default function BuilderWeeklyPrint(props:Props){
 const [selected,setSelected]=useState(props.students[0]?.id??"");
 const timeView=props.view==="Timetable"||props.view==="Blocks";
 const [layout,setLayout]=useState<"day"|"student">(timeView&&props.students.length>1?"day":"student");
 const [selectedDay,setSelectedDay]=useState<Day>(props.days[0]??"Monday");
 const byDay=timeView&&layout==="day";
 const student=props.students.find(s=>s.id===selected)??props.students[0];
 const shown=(["Morning","Afternoon"] as const).filter(p=>props.period==="Both"||props.period===p);
 const rosterColumns=props.students.map(s=>s.id as Day);
 const sample:PaperSchedule={
  id:student?.id??"empty",name:student?.displayName??"Schedule",days:props.days,
  dayColors:Object.fromEntries(props.days.map(d=>[d,props.dayColor(d)])),totalGroups:props.totalGroups,
  builderTime:props.view==="Timetable"||props.view==="Blocks",rows:student?props.days.flatMap(day=>shown.flatMap(period=>dayRows(props.schedule,day,period,student.id).map((p,position)=>({
   ...props.clockFor?.(p),id:p.id,day,period,position,title:props.titleFor(p.key),minutes:props.duration(p.key),
   minutesPlus:props.minutesPlusFor(p.key),guidance:props.guidanceFor(p.key),shared:props.sharedFor(p),
   subject:props.subjectFor(p.key),note:null,totalGroupId:props.groupFor(p)
  })))):[]
 };
 if(byDay){
  sample.id="roster:"+selectedDay;
  sample.name=selectedDay;
  sample.days=rosterColumns;
  sample.columnLabels=Object.fromEntries(props.students.map(s=>[s.id,s.displayName]));
  sample.rows=props.students.flatMap(s=>shown.flatMap(period=>dayRows(props.schedule,selectedDay,period,s.id).map((p,position)=>({...props.clockFor?.(p),id:p.id,day:s.id as Day,period,position,title:props.titleFor(p.key),minutes:props.duration(p.key),minutesPlus:props.minutesPlusFor(p.key),guidance:props.guidanceFor(p.key),shared:props.sharedFor(p),subject:props.subjectFor(p.key),note:null,totalGroupId:props.groupFor(p)}))));
 }
 const studentPicker=props.students.length>1?<label className="sc-time-editor-select">Student<select value={student?.id??""} onChange={e=>setSelected(e.target.value)}>{props.students.map(s=><option key={s.id} value={s.id}>{s.displayName}</option>)}</select></label>:null;
 const studentControl=timeView?<><label className="sc-time-editor-select">Print layout<select value={layout} onChange={e=>setLayout(e.target.value as "day"|"student")}><option value="day">By Day · All students</option><option value="student">By Student · Full week</option></select></label>{byDay?<label className="sc-time-editor-select">Day<select value={selectedDay} onChange={e=>setSelectedDay(e.target.value as Day)}>{props.days.map(d=><option key={d} value={d}>{d}</option>)}</select></label>:studentPicker}</>:studentPicker;
 if(props.view==="Loop"){
  const groups:SampleLoopGroup[]=[{id:dailyWorkId,title:"Daily work",color:"#596e5e"},...props.schedule.loops].flatMap(loop=>{
   const appearance=props.loopAppearance?.(loop.id,student?.id??"");
   const entries=props.schedule.entries.filter(e=>e.loopId===loop.id&&studentForKey(e.key)===student?.id);
   const activities=Array.from(new Set(entries.map(e=>e.key))).map(key=>{
    const rows=entries.filter(e=>e.key===key).map((e,position)=>({id:e.id,day:props.days[0]??"Monday",period:"Morning" as const,position,title:props.titleFor(key),minutes:props.duration(key),minutesPlus:props.minutesPlusFor(key),guidance:props.guidanceFor(key),shared:props.schedule.loops.find(l=>l.id===loop.id)?.arrangement==="Combined",subject:props.subjectFor(key),note:null}));
    return {id:key,row:rows[0],entries:rows};
   });
   return activities.length?[{id:loop.id===dailyWorkId?"daily":loop.id,title:appearance?.title??loop.title,color:appearance?.color??loop.color??"#596e5e",colorMode:appearance?.style??(loop.id===dailyWorkId?"full":"header"),activities}]:[];
  });
  return <SampleLoopPrintPreview sample={sample} groups={groups} studentControl={studentControl} onClose={props.onClose}/>;
 }
 const sectionPreference={...props.sectionPreference,excluded:props.sectionPreference.excluded.map(id=>id==="period:Morning"?"morning":id==="period:Afternoon"?"afternoon":id)};
 const common={sample,shown,preference:props.preference,sectionPreference,onClose:props.onClose,studentControl,initialDetails:props.details};
 return props.view!=="Weekly Planner"?<SampleTimePrintPreview {...common} view={props.view} morning={0} afternoon={0}/>:<SampleChecklistPrintPreview {...common} view="Weekly Planner" initialOrientation="portrait"/>;
}
