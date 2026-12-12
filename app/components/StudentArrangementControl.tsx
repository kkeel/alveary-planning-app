"use client";

import { UserRound, UsersRound } from "lucide-react";
import { useDemoPlan } from "./DemoPlanContext";
import { effectiveArrangement } from "./arrangement-inheritance.mjs";

type Arrangement = "Combined" | "Separate" | "Later";

/** Unset uses the same individual-student icon, with existing muted styling. */
export function ArrangementPlaceholderSymbol({size=19}:{size?:number}) {
  return <UserRound size={size} strokeWidth={1.7} aria-hidden="true"/>;
}
export function ArrangementSymbol({value,size=19}:{value:Arrangement|"Both";size?:number}) {
  if (value==="Later") return <ArrangementPlaceholderSymbol size={size}/>;
  return value==="Separate"?<UserRound size={size} strokeWidth={1.8} aria-hidden="true"/>:<UsersRound size={size} strokeWidth={1.8} aria-hidden="true"/>;
}

export default function StudentArrangementControl({
  courseId,studentId,studentName,topicId=null,onChanged,
}:{
  courseId:string; studentId:string; studentName:string; topicId?:string|null;
  onChanged?:()=>void;
}){
  const plan=useDemoPlan();
  const effective=effectiveArrangement(plan.assignmentArrangements,courseId,studentId,topicId,plan.sharedArrangements);
  const combined=effective==="Combined"||effective==="Both";
  const value=combined?"Combined":"Separate";
  const next=combined?"Separate":"Combined";
  function toggle(){
    const withoutThis=plan.assignmentArrangements.filter(item=>!(item.courseId===courseId&&item.studentId===studentId&&item.topicId===topicId));
    const inherited=effectiveArrangement(withoutThis,courseId,studentId,topicId,plan.sharedArrangements);
    const inheritedValue=inherited==="Combined"||inherited==="Both"?"Combined":"Separate";
    plan.setAssignmentArrangement(courseId,studentId,topicId,topicId!==null?next:next===inheritedValue?null:next);
    onChanged?.();
  }
  return <div className="student-arrangement-control" onClick={event=>event.stopPropagation()}>
    <button type="button" className="planning-icon-control student-arrangement-trigger" disabled={!plan.ready}
      aria-label={studentName+": "+value+". Change to "+next} title={studentName+" · "+value+" · Click for "+next}
      aria-pressed={combined} onClick={toggle}><ArrangementSymbol value={value} size={19}/></button>
  </div>;
}
