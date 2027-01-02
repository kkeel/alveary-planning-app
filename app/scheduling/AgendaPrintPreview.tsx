"use client";
import {useState} from "react";
import {dayRows,type ScheduleState,type WeekdayPlacement} from "./organization.mjs";
import type {SchedulePeriodFilter} from "./DailyBoard";
import type {Day,Row} from "./sample-catalog-client";
import type {PaperSchedule,PrintPlanningRow} from "./schedule-paper";
import type {DailyTotalPreference} from "./DailyTotal";
import SampleChecklistPrintPreview from "./samples/SampleChecklistPrintPreview";
type Props={
 days:Day[];students:{id:string;displayName:string}[];schedule:ScheduleState;
 initialPeriod:SchedulePeriodFilter;duration:(key:string)=>number;titleFor:(key:string)=>string;
 guidanceFor:(key:string)=>string|null;minutesPlusFor:(key:string)=>boolean;
 combinedFor:(p:WeekdayPlacement)=>boolean;colorForDay:(day:string)=>string;planningFor:(studentId:string,day?:string)=>PrintPlanningRow[];
 preference:DailyTotalPreference;sectionPreference:DailyTotalPreference;details:{guidance:boolean;arrangement:boolean};onClose:()=>void;
};
export default function AgendaPrintPreview({days,students,schedule,initialPeriod,duration,titleFor,guidanceFor,minutesPlusFor,combinedFor,planningFor,colorForDay,preference,sectionPreference,details,onClose}:Props){
 const [student,setStudent]=useState("all"),[day,setDay]=useState("all"),[period,setPeriod]=useState<SchedulePeriodFilter>(initialPeriod);
 const [includePlanning,setIncludePlanning]=useState(true);
 const selectedStudents=student==="all"?students:students.filter(s=>s.id===student);
 const selectedDays=day==="all"?days:days.filter(d=>d===day);
 const shown=(["Morning","Afternoon"] as const).filter(p=>period==="Both"||period===p);
 const hasPlanning=selectedStudents.some(s=>planningFor(s.id).length>0||selectedDays.some(d=>planningFor(s.id,d).length>0));
 const papers:PaperSchedule[]=selectedStudents.map(s=>({id:s.id,name:s.displayName,days:selectedDays,dayColors:Object.fromEntries(selectedDays.map(d=>[d,colorForDay(d)])),
 rows:selectedDays.flatMap(d=>shown.flatMap(section=>dayRows(schedule,d,section,s.id).map((p,position)=>{
  const guidance=guidanceFor(p.key);
  return {id:p.id,day:d,period:section,position,title:titleFor(p.key),minutes:duration(p.key),minutesPlus:minutesPlusFor(p.key),guidance: (guidance==="Guided"||guidance==="Partly Guided"||guidance==="Independent"?guidance:null) as Row["guidance"],shared:combinedFor(p),subject:null,note:null};
 }))),
 planning:includePlanning?[...selectedDays.map(d=>({label:d,rows:planningFor(s.id,d)})),{label:"Student planning",rows:planningFor(s.id)}].filter(group=>group.rows.length):[]
 }));
 const studentControl=<><label className="sc-time-editor-select">Student<select value={student} onChange={e=>setStudent(e.target.value)}><option value="all">All visible students</option>{students.map(s=><option key={s.id} value={s.id}>{s.displayName}</option>)}</select></label>
 <label className="sc-time-editor-select">Days<select value={day} onChange={e=>setDay(e.target.value)}><option value="all">All visible days</option>{days.map(d=><option key={d}>{d}</option>)}</select></label>
 <label className="sc-time-editor-select">Include<select value={period} onChange={e=>setPeriod(e.target.value as SchedulePeriodFilter)}><option value="Both">Morning and afternoon</option><option value="Morning">Morning only</option><option value="Afternoon">Afternoon only</option></select></label>
 {hasPlanning&&<label><input type="checkbox" checked={includePlanning} onChange={e=>setIncludePlanning(e.target.checked)}/>Saved planning sections</label>}</>;
 const sections={...sectionPreference,excluded:sectionPreference.excluded.map(id=>id==="period:Morning"?"morning":id==="period:Afternoon"?"afternoon":id)};
 return <SampleChecklistPrintPreview sample={papers[0]??{id:"empty",name:"Schedule",days:selectedDays,rows:[]}} additionalSchedules={papers.slice(1)} view="Term Agenda" shown={shown} preference={preference} sectionPreference={sections} initialOrientation="portrait" initialDetails={details} studentControl={studentControl} onClose={onClose}/>;
}
