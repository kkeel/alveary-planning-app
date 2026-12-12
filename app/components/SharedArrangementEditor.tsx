"use client";

import { Layers3 } from "lucide-react";
import { useDemoPlan } from "./DemoPlanContext";
import { effectiveArrangement, arrangementRollup, sharedCourseArrangement,
  sharedTopicArrangement,
  sharedArrangementSummary } from "./arrangement-inheritance.mjs";
import { isTopicAssigned } from "./topic-assignment.mjs";
import { ArrangementSymbol } from "./StudentArrangementControl";

type Arrangement="Combined"|"Separate"|"Later";

/** One shared arrangement choice for every member of a course or topic,
 * automatically inherited unless the student has an explicit override. */
export default function SharedArrangementEditor({
  courseId,topicId=null,selectedTopicIds=[],compact=false,disabled=false,
}:{
  courseId:string;topicId?:string|null;selectedTopicIds?:string[];
  compact?:boolean;disabled?:boolean;
}){
  const plan=useDemoPlan();
  const shared=plan.sharedArrangements;
  const choice=plan.courses.find(course=>course.courseId===courseId);
  const courseDefault=sharedCourseArrangement(shared,courseId);
  const defaults=topicId===null
    ? sharedArrangementSummary(shared,courseId,selectedTopicIds)
    : sharedTopicArrangement(shared,courseId,topicId);
  let shown:Arrangement|"Both"|"Varied"|null=defaults;
  if(choice){
    const topics=topicId===null?choice.topics.filter(t=>t.included):
      choice.topics.filter(t=>t.included&&t.topicId===topicId);
    const effective=topics.flatMap(t=>plan.students.filter(student=>
      isTopicAssigned(choice,t.topicId,student.id)).map(student=>
      effectiveArrangement(plan.assignmentArrangements,courseId,student.id,
        t.topicId,shared)).map(v=>v==="Later"?"Separate":v));
    if(effective.length) shown=arrangementRollup(effective);
  }
  const combined=shown==="Combined"||shown==="Both";
  const label=shown==="Varied"?"Varied":combined?"Combined":"Separate";
  const currentDefault=topicId===null?courseDefault:sharedTopicArrangement(shared,courseId,topicId);
  const next=(shown==="Varied"?currentDefault==="Combined":combined)?"Separate":"Combined";
  function toggle(){
    if(!choice){
      if(topicId===null)plan.addChoice(courseId);
      else plan.toggleListIdea(courseId,topicId);
    }
    plan.setSharedArrangement(courseId,topicId,next);
  }
  return <div className={"priority-control shared-arrangement-control has-priority"+(compact?" is-compact":"")} onClick={event=>event.stopPropagation()}>
    <button type="button" className="planning-icon-control priority-control-trigger" disabled={disabled||!plan.ready}
      aria-label={"Arrangement: "+label+". Change default to "+next} title={label+" · Click for "+next+" (topic and individual overrides retained)"}
      aria-pressed={shown==="Varied"?"mixed":combined} onClick={toggle}>
      {shown==="Varied"?<Layers3 size={compact?17:19} aria-hidden="true"/>:<ArrangementSymbol value={combined?"Combined":"Separate"} size={compact?18:20}/>}
    </button>
  </div>;
}
