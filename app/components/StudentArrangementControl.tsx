"use client";

import { UserRound, UsersRound } from "lucide-react";
import { useDemoPlan } from "./DemoPlanContext";
import { effectiveArrangement, normalizedArrangement, studentArrangementToggle } from "./arrangement-inheritance.mjs";

type Arrangement = "Combined" | "Separate" | "Later";

/** Shared student arrangement symbols. */
export function ArrangementPlaceholderSymbol({size=19}:{size?:number}) {
  return <UserRound size={size} strokeWidth={1.7} aria-hidden="true"/>;
}
export function ArrangementSymbol({value,size=19}:{value:Arrangement|"Both";size?:number}) {
  return value==="Separate"||value==="Later"?<UserRound size={size} strokeWidth={1.8} aria-hidden="true"/>:<UsersRound size={size} strokeWidth={1.8} aria-hidden="true"/>;
}

export default function StudentArrangementControl({
  courseId,studentId,studentName,topicId=null,onChanged,
}:{
  courseId:string; studentId:string; studentName:string; topicId?:string|null;
  onChanged?:()=>void;
}){
  const plan=useDemoPlan();
  const effective=normalizedArrangement(effectiveArrangement(
    plan.assignmentArrangements,courseId,studentId,topicId,plan.sharedArrangements));
  const specific=plan.assignmentArrangements.find(item=>
    item.courseId===courseId && item.studentId===studentId && item.topicId===topicId);
  const inherited=!specific||specific.arrangement==="Later";
  const caption=effective==="Both"?"Both (previous setting)":effective;
  const next=effective==="Combined"?"Separate":"Combined";
  function toggle(){
    plan.setAssignmentArrangement(courseId,studentId,topicId,
      studentArrangementToggle(plan.assignmentArrangements,plan.sharedArrangements,courseId,studentId,topicId));
    onChanged?.();
  }
  return <div className={"student-arrangement-control"+(inherited?" is-inherited":"")}
      onClick={event=>event.stopPropagation()}>
    <button type="button" className="planning-icon-control student-arrangement-trigger"
      disabled={!plan.ready}
      aria-label={studentName+": "+caption+" arrangement. Change to "+next}
      title={studentName+" · "+caption+" arrangement · Change to "+next}
      onClick={toggle}>
      <ArrangementSymbol value={effective} size={19}/>
    </button>
  </div>;
}
