"use client";

import { useId, useRef, useState } from "react";
import {useCurriculum} from "./CurriculumProvider";
import { Check, Layers3, UserRoundPen } from "lucide-react";
import { useDemoPlan } from "./DemoPlanContext";
import { effectiveArrangement, effectiveArrangementSummary, sharedCourseArrangement,
  sharedTopicArrangement, sharedTopicArrangementOverride, sharedArrangementTargets, protectedSharedTopics, arrangementRollupTargets, isExplicitSharedGroup } from "./arrangement-inheritance.mjs";
import { isTopicAssigned } from "./topic-assignment.mjs";
import { ArrangementSymbol } from "./StudentArrangementControl";
import TeachingGroupSummary from "./TeachingGroupSummary";
import {topicTeachingGroups,courseCombiningEligibility,courseTeachingGroups} from "./arrangement-inheritance.mjs";
import FloatingChoiceMenu from "./FloatingChoiceMenu";

const options:("Combined"|"Separate")[]=["Combined","Separate"];

/** Uniform scopes toggle immediately. Mixed scopes require an explicit set-all choice. */
export default function SharedArrangementEditor({
  courseId,topicId=null,selectedTopicIds=[],compact=false,disabled=false,onEditStudents,
}:{
  courseId:string;topicId?:string|null;selectedTopicIds?:string[];
  compact?:boolean;disabled?:boolean;onEditStudents?:(anchor:HTMLButtonElement)=>void;
}){
  const plan=useDemoPlan();
  const {courses:catalog}=useCurriculum();
  const [open,setOpen]=useState(false);
  const [pending,setPending]=useState<"Combined"|"Separate"|null>(null);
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
  const peerValues=topicId===null?[]:arrangementRollupTargets(plan.courses,shared,courseId,topicId).slice(1).flatMap(target=>{
    const peer=plan.courses.find(c=>c.courseId===target.courseId);
    const assigned=peer&&target.topicId!==null?plan.students.filter(student=>isTopicAssigned(peer,target.topicId!,student.id)):[];
    return assigned.length?assigned.map(student=>effectiveArrangement(plan.assignmentArrangements,target.courseId,student.id,target.topicId,shared))
      :[];
  });
  const values=[...localValues,...peerValues];
  const rawShown=effectiveArrangementSummary(values);
  const explicitGroup=isExplicitSharedGroup(shared,courseId,topicId);
  const localStudents=choice&&topicId!==null?plan.students.filter(student=>isTopicAssigned(choice,topicId,student.id)):[];
  const peerIds=new Set(sharedArrangementTargets(plan.courses,courseId,topicId).slice(1).flatMap(target=>{
    const peer=plan.courses.find(c=>c.courseId===target.courseId);
    return peer&&target.topicId!==null?plan.students.filter(student=>isTopicAssigned(peer,target.topicId!,student.id)).map(student=>student.id):[];
  }));
  const localIds=new Set(localStudents.map(student=>student.id));
  const allStudents=plan.students.filter(student=>localIds.has(student.id)||peerIds.has(student.id));
  const groupIds=new Set(arrangementRollupTargets(plan.courses,shared,courseId,topicId).flatMap(target=>{
    const context=plan.courses.find(c=>c.courseId===target.courseId);
    return context&&target.topicId!==null?plan.students.filter(student=>isTopicAssigned(context,target.topicId!,student.id)).map(student=>student.id):[];
  }));
  const groupStudents=plan.students.filter(student=>groupIds.has(student.id));
  const hasPeers=allStudents.some(student=>!localIds.has(student.id));
  const groups=topicId===null?courseTeachingGroups(plan.courses,shared,plan.assignmentArrangements,plan.students,courseId):topicTeachingGroups(plan.courses,shared,plan.assignmentArrangements,plan.students,courseId,topicId);
  const eligibility=courseCombiningEligibility(plan.courses,plan.students,courseId);
  const canCombine=topicId===null?eligibility.canCombineCourse:localStudents.length>1||(localStudents.length>0&&allStudents.length>1);
  const noCombine=!canCombine;
  const scopedGroups=topicTeachingGroups(plan.courses,shared,plan.assignmentArrangements,plan.students,courseId,topicId,explicitGroup);
  const shown=topicId!==null?(scopedGroups.some(g=>g.combined)?(scopedGroups.length===1?"Combined":"Varied"):"Separate"):!canCombine&&rawShown==="Combined"?"Separate":rawShown;
  const topicMenu=topicId!==null&&(hasPeers||explicitGroup);
  const eligibilityMenu=noCombine&&!topicMenu;
  const opportunities=topicId===null ? eligibility.opportunities : [];
  const courseMenu=opportunities.some(item=>item.students.length>item.localCount);
  const showMenu=shown==="Varied"||topicMenu||eligibilityMenu||courseMenu;
  const names=(students:typeof plan.students)=>students.map(student=>student.displayName).join(" / ");
  const localNames=names(localStudents)||"Students assigned here";
  const allNames=names(allStudents)||"Students studying this topic";
  const canCombineLocal=localStudents.length>1;
  const localCombined=effectiveArrangementSummary(localValues)==="Combined";
  const localSeparate=!topicTeachingGroups(plan.courses,shared,plan.assignmentArrangements,plan.students,courseId,topicId,false).some(g=>g.combined);
  const allInGroup=allStudents.every(student=>groupIds.has(student.id));
  const currentShared=explicitGroup&&shown==="Combined"&&allInGroup;
  const inherited=topicId!==null&&sharedTopicArrangementOverride(shared,courseId,topicId)==="inherit";
  const label=shown==="Varied"?"Mixed":shown;
  const protectedIds=topicId===null?protectedSharedTopics(shared,courseId):[];
  const needsChoice=protectedIds.length>0;
  function dismiss(){setOpen(false);setPending(null);}
  function save(value:"Combined"|"Separate",keepShared=true,crossCourse=true){
    if(!choice){
      if(topicId===null)plan.addChoice(courseId);
      else plan.toggleListIdea(courseId,topicId);
    }
    void plan.setArrangementScope(courseId,topicId,value,keepShared,crossCourse);
    dismiss();
    triggerRef.current?.focus();
  }
  function choose(value:"Combined"|"Separate"){
    if(value==="Combined"&&noCombine){setOpen(true);return;}
    if(needsChoice){setPending(value);setOpen(true);}else save(value,true,false);
  }
  return <div className={"priority-control shared-arrangement-control has-priority"+
    (compact?" is-compact":"")+(inherited?" is-inherited":"")}
    onClick={event=>event.stopPropagation()}>
    <button ref={triggerRef} type="button" className="planning-icon-control priority-control-trigger"
      disabled={disabled||!plan.ready} aria-expanded={showMenu||needsChoice?open:undefined} aria-controls={showMenu||needsChoice?id:undefined}
      aria-label={"Arrangement: "+label+". "+(showMenu?"Choose arrangement":"Set all to "+(shown==="Combined"?"Separate":"Combined"))}
      title={"Arrangement: "+label+" · "+(showMenu?"Choose arrangement":"Set all to "+(shown==="Combined"?"Separate":"Combined"))}
      onClick={()=>open?dismiss():showMenu?setOpen(true):choose(shown==="Combined"?"Separate":"Combined")}>
      {shown==="Varied"?<Layers3 size={compact?17:19} aria-hidden="true"/>:
        <ArrangementSymbol value={shown} size={compact?18:20}/>}
    </button>
    <FloatingChoiceMenu open={open&&(showMenu||needsChoice)} triggerRef={triggerRef}
      onDismiss={dismiss} id={id}
      className={showMenu?"student-centered-arrangement-menu":""}
      label={topicId===null?"Course arrangement":"Topic arrangement"}>
      {eligibilityMenu&&!pending?<>
      <div className="priority-control-heading">How will you teach this {topicId===null?"course":"topic"}?</div>
      <p className="arrangement-eligibility-note">{groups.length?"Add another student to teach together.":"Assign students to get started."}</p>

      {rawShown!=="Separate"&&<button type="button" className="priority-option" onClick={()=>choose("Separate")}><ArrangementSymbol value="Separate" size={20}/><span>Teach separately</span></button>}
      <button type="button" className="priority-option" onClick={dismiss}><span className="arrangement-option-copy"><strong>Keep current arrangement</strong><TeachingGroupSummary groups={groups}/></span></button>
      </>:topicMenu?<>
      <div className="priority-control-heading">How will you teach this topic?</div>
      {canCombineLocal&&<button type="button" className="priority-option" aria-pressed={!explicitGroup&&localCombined} onClick={()=>save("Combined",true,false)}>
        <ArrangementSymbol value="Combined" size={20}/><span className="arrangement-option-copy"><strong>Teach together</strong><small>{localNames}</small></span>
        {!explicitGroup&&localCombined&&<Check size={14} aria-hidden="true"/>}
      </button>}
      {allStudents.length>1&&<button type="button" className="priority-option" aria-pressed={currentShared} onClick={()=>save("Combined",true,true)}>
        <ArrangementSymbol value="Combined" size={20}/><span className="arrangement-option-copy"><strong>Teach together</strong><small>{allNames}</small></span>
        {currentShared&&<Check size={14} aria-hidden="true"/>}
      </button>}
      <button type="button" className="priority-option" aria-pressed={!explicitGroup&&localSeparate} onClick={()=>save("Separate",true,false)}>
        <ArrangementSymbol value="Separate" size={20}/><span className="arrangement-option-copy"><strong>Teach separately</strong><small>{localNames}</small></span>
        {!explicitGroup&&localSeparate&&<Check size={14} aria-hidden="true"/>}
      </button>
      {explicitGroup&&groupStudents.length>1&&<button type="button" className="priority-option" onClick={()=>save("Separate",true,true)}>
        <ArrangementSymbol value="Separate" size={20}/><span className="arrangement-option-copy"><strong>Teach everyone separately</strong><small>{allNames}</small></span>
      </button>}
      <button type="button" className="priority-option arrangement-leave" onClick={()=>{dismiss();triggerRef.current?.focus();}}><span className="arrangement-option-copy"><strong>Keep current arrangement</strong><TeachingGroupSummary groups={groups}/></span><Check size={14} aria-hidden="true"/></button>
      </>:pending?<><div className="priority-control-heading">Set course to {pending}</div>
      <p className="priority-control-note">{protectedIds.length===1?"One topic is":"Some topics are"} combined with another course.</p>
      <button type="button" className="priority-option" onClick={()=>save(pending,true)}><span>Keep shared arrangements</span></button>
      <button type="button" className="priority-option" onClick={()=>save(pending,false)}><span>Change all topics in this course</span></button>
      <button type="button" className="priority-option" onClick={dismiss}><span>Cancel</span></button></>:<>
      <div className="priority-control-heading">Arrangement</div>
      <button type="button" className="priority-option" onClick={()=>{setOpen(false);triggerRef.current?.focus();}}>
        <Layers3 size={19} aria-hidden="true"/><span className="arrangement-option-copy"><strong>{shown==="Varied"?"Leave as is (Mixed)":"Keep current arrangement"}</strong><TeachingGroupSummary groups={groups}/></span>
      </button>
      {options.map(value=><button type="button" key={value}
        className="priority-option" onClick={()=>choose(value)}>
        <ArrangementSymbol value={value} size={20}/>
        <span>Set all to {value}</span>
      </button>)}
      </>}
      {!pending && opportunities.length>0 && <>
        <div className="priority-control-heading">Teach a topic together</div>
        {opportunities.map(item=>{
          const title=catalog.courses.find(entry=>entry.id===item.topicId)?.title;
          if(!title) return null;
          const across=item.students.length>item.localCount;
          const current=topicTeachingGroups(plan.courses,shared,plan.assignmentArrangements,
            plan.students,courseId,item.topicId,across);
          const together=current.length===1 && current[0].combined;
          return <button type="button" key={item.topicId} className="priority-option"
            aria-pressed={together} onClick={()=>{
              void plan.setArrangementScope(courseId,item.topicId,together?"Separate":"Combined",true,across);
              dismiss();
              triggerRef.current?.focus({preventScroll:true});
            }}>
            <ArrangementSymbol value={together?"Separate":"Combined"} size={20}/>
            <span className="arrangement-option-copy"><strong>{title}</strong>
              <small>{names(item.students)}</small>
              <small>{together?"Teach separately":"Teach together"}{across?" across courses":""}</small>
            </span>
          </button>;
        })}
      </>}
      {!pending && onEditStudents && <button type="button" className="priority-option arrangement-leave"
        onClick={()=>{
          dismiss();
          if(triggerRef.current) onEditStudents(triggerRef.current);
        }}>
        <UserRoundPen size={17} aria-hidden="true"/>Add / edit students
      </button>}
    </FloatingChoiceMenu>
  </div>;
}
