"use client";

import { useId, useRef, useState } from "react";
import { Layers3 } from "lucide-react";
import { useDemoPlan } from "./DemoPlanContext";
import { effectiveArrangement, effectiveArrangementSummary, sharedCourseArrangement,
  sharedTopicArrangement, sharedTopicArrangementOverride, sharedArrangementTargets } from "./arrangement-inheritance.mjs";
import { isTopicAssigned } from "./topic-assignment.mjs";
import { ArrangementSymbol } from "./StudentArrangementControl";
import FloatingChoiceMenu from "./FloatingChoiceMenu";

const options:("Combined"|"Separate")[]=["Combined","Separate"];

/** Uniform scopes toggle immediately. Mixed scopes require an explicit set-all choice. */
export default function SharedArrangementEditor({
  courseId,topicId=null,selectedTopicIds=[],compact=false,disabled=false,
}:{
  courseId:string;topicId?:string|null;selectedTopicIds?:string[];
  compact?:boolean;disabled?:boolean;
}){
  const plan=useDemoPlan();
  const [open,setOpen]=useState(false);
  const id=useId();
  const triggerRef=useRef<HTMLButtonElement>(null);
  const shared=plan.sharedArrangements;
  const choice=plan.courses.find(course=>course.courseId===courseId);
  const topics=topicId!==null?[topicId]:choice?.topics.length
    ?choice.topics.filter(t=>t.included).map(t=>t.topicId):selectedTopicIds;
  const localValues=topics.length?topics.flatMap(t=>{
    const assigned=choice?plan.students.filter(student=>isTopicAssigned(choice,t,student.id)):[];
    return assigned.length?assigned.map(student=>effectiveArrangement(plan.assignmentArrangements,courseId,student.id,t,shared))
      :[sharedTopicArrangement(shared,courseId,t)];
  }):choice?.studentIds.length
    ?plan.students.filter(student=>choice.studentIds.includes(student.id)).map(student=>effectiveArrangement(plan.assignmentArrangements,courseId,student.id,null,shared))
    :[sharedCourseArrangement(shared,courseId)];
  const peerValues=topicId===null?[]:sharedArrangementTargets(plan.courses,courseId,topicId).slice(1).flatMap(target=>{
    const peer=plan.courses.find(c=>c.courseId===target.courseId);
    const assigned=peer&&target.topicId!==null?plan.students.filter(student=>isTopicAssigned(peer,target.topicId!,student.id)):[];
    return assigned.length?assigned.map(student=>effectiveArrangement(plan.assignmentArrangements,target.courseId,student.id,target.topicId,shared))
      :[];
  });
  const values=[...localValues,...peerValues];
  const shown=effectiveArrangementSummary(values);
  const inherited=topicId!==null&&sharedTopicArrangementOverride(shared,courseId,topicId)==="inherit";
  const label=shown==="Varied"?"Mixed":shown;
  function choose(value:"Combined"|"Separate"){
    if(!choice){
      if(topicId===null)plan.addChoice(courseId);
      else plan.toggleListIdea(courseId,topicId);
    }
    void plan.setArrangementScope(courseId,topicId,value);
    setOpen(false);
    triggerRef.current?.focus();
  }
  return <div className={"priority-control shared-arrangement-control has-priority"+
    (compact?" is-compact":"")+(inherited?" is-inherited":"")}
    onClick={event=>event.stopPropagation()}>
    <button ref={triggerRef} type="button" className="planning-icon-control priority-control-trigger"
      disabled={disabled||!plan.ready} aria-expanded={shown==="Varied"?open:undefined} aria-controls={shown==="Varied"?id:undefined}
      aria-label={"Arrangement: "+label+". "+(shown==="Varied"?"Choose arrangement":"Set all to "+(shown==="Combined"?"Separate":"Combined"))}
      title={"Arrangement: "+label+" · "+(shown==="Varied"?"Choose arrangement":"Set all to "+(shown==="Combined"?"Separate":"Combined"))}
      onClick={()=>shown==="Varied"?setOpen(v=>!v):choose(shown==="Combined"?"Separate":"Combined")}>
      {shown==="Varied"?<Layers3 size={compact?17:19} aria-hidden="true"/>:
        <ArrangementSymbol value={shown} size={compact?18:20}/>}
    </button>
    <FloatingChoiceMenu open={open&&shown==="Varied"} triggerRef={triggerRef}
      onDismiss={()=>setOpen(false)} id={id}
      label={topicId===null?"Course arrangement":"Topic arrangement"}>
      <div className="priority-control-heading">Arrangement</div>
      <button type="button" className="priority-option" onClick={()=>{setOpen(false);triggerRef.current?.focus();}}>
        <Layers3 size={19} aria-hidden="true"/><span>Leave as is (Mixed)</span>
      </button>
      {options.map(value=><button type="button" key={value}
        className="priority-option" onClick={()=>choose(value)}>
        <ArrangementSymbol value={value} size={20}/>
        <span>Set all to {value}</span>
      </button>)}
    </FloatingChoiceMenu>
  </div>;
}
