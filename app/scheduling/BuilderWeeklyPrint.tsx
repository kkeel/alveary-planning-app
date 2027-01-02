"use client";
import {useState} from "react";
import {dayRows,type ScheduleState,type WeekdayPlacement,type Guidance} from "./organization.mjs";
import type {Day} from "./sample-catalog-client";
import type {PaperSchedule} from "./schedule-paper";
import type {SchedulePeriodFilter} from "./DailyBoard";
import type {DailyTotalPreference} from "./DailyTotal";
import SampleTimePrintPreview from "./samples/SampleTimePrintPreview";
import SampleChecklistPrintPreview from "./samples/SampleChecklistPrintPreview";
type Props={
 view:"Weekly"|"Weekly Planner"|"Timetable"|"Blocks";clockFor?:(p:WeekdayPlacement)=>{clockStart?:number;clockEnd?:number};students:{id:string;displayName:string}[];days:Day[];schedule:ScheduleState;period:SchedulePeriodFilter;
 duration:(key:string)=>number;titleFor:(key:string)=>string;subjectFor:(key:string)=>string|null;minutesPlusFor:(key:string)=>boolean;
 guidanceFor:(key:string)=>Guidance|null;sharedFor:(p:WeekdayPlacement)=>boolean;groupFor:(p:WeekdayPlacement)=>string;totalGroups:{id:string;title:string}[];dayColor:(day:string)=>string;
 preference:DailyTotalPreference;sectionPreference:DailyTotalPreference;details:{guidance:boolean;arrangement:boolean};onClose:()=>void;
};
// A read-only paper projection of the actual builder lanes. Never use sample
// grade placements or modify the working draft.
export default function BuilderWeeklyPrint(props:Props){
 const [selected,setSelected]=useState(props.students[0]?.id??"");
 const student=props.students.find(s=>s.id===selected)??props.students[0];
 const shown=(["Morning","Afternoon"] as const).filter(p=>props.period==="Both"||props.period===p);
 const sample:PaperSchedule={
  id:student?.id??"empty",name:student?.displayName??"Schedule",days:props.days,
  dayColors:Object.fromEntries(props.days.map(d=>[d,props.dayColor(d)])),totalGroups:props.totalGroups,
  builderTime:props.view==="Timetable"||props.view==="Blocks",rows:student?props.days.flatMap(day=>shown.flatMap(period=>dayRows(props.schedule,day,period,student.id).map((p,position)=>({
   ...props.clockFor?.(p),id:p.id,day,period,position,title:props.titleFor(p.key),minutes:props.duration(p.key),
   minutesPlus:props.minutesPlusFor(p.key),guidance:props.guidanceFor(p.key),shared:props.sharedFor(p),
   subject:props.subjectFor(p.key),note:null,totalGroupId:props.groupFor(p)
  })))):[]
 };
 const studentControl=props.students.length>1?<label className="sc-time-editor-select">Student<select value={student?.id??""} onChange={e=>setSelected(e.target.value)}>{props.students.map(s=><option key={s.id} value={s.id}>{s.displayName}</option>)}</select></label>:null;
 const sectionPreference={...props.sectionPreference,excluded:props.sectionPreference.excluded.map(id=>id==="period:Morning"?"morning":id==="period:Afternoon"?"afternoon":id)};
 const common={sample,shown,preference:props.preference,sectionPreference,onClose:props.onClose,studentControl,initialDetails:props.details};
 return props.view!=="Weekly Planner"?<SampleTimePrintPreview {...common} view={props.view} morning={0} afternoon={0}/>:<SampleChecklistPrintPreview {...common} view="Weekly Planner" initialOrientation="portrait"/>;
}
