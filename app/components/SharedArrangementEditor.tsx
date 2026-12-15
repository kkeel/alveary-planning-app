"use client";

import StudentAssignmentEditor from "./StudentAssignmentEditor";
import SharedTopicStudentEditor from "./SharedTopicStudentEditor";
import { useLayoutEffect, useId, useRef, useState } from "react";
import {useCurriculum} from "./CurriculumProvider";
import { Check, ChevronRight, Layers3, UserRoundPen, UserRoundPlus, X } from "lucide-react";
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
  courseId,topicId=null,selectedTopicIds=[],compact=false,disabled=false,studentTitle,onStudentSession,onStudentAssigned,
}:{
  courseId:string;topicId?:string|null;selectedTopicIds?:string[];
  compact?:boolean;disabled?:boolean;studentTitle?:string;
  onStudentSession?:(active:boolean)=>void;
  onStudentAssigned?:(sourceCourseId:string)=>void;
}){
  const plan=useDemoPlan();
  const {courses:catalog}=useCurriculum();
  const [open,setOpen]=useState(false);
  const [roster,setRoster]=useState(false);
  const [session,setSession]=useState(false);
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
  const opportunities=topicId===null ? eligibility.opportunities.filter(item=>
    item.topicId!==courseId || item.students.length>item.localCount) : [];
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
  const edition=choice?.topics.find(t=>t.topicId===topicId && t.included)?.topicEditionId;
  const readyForRoster=!!choice && (!topicId || !!edition);
  // Keep the arrangement mounted even if saving a second assignment
  // turns its normal trigger back into a one-click toggle.
  const menuVisible=showMenu||needsChoice||session;
  useLayoutEffect(()=>{
    if(!open || !session) return;
    const popup=document.getElementById(id);
    if(!popup) return;
    popup.scrollTop=0;
    popup.querySelector<HTMLElement>(pending?"button":roster?"select, button":".arrangement-students")?.focus({preventScroll:true});
  },[open,session,id,roster,readyForRoster,pending]);
  function back(){setRoster(false);}
  function backFromConfirmation(){setPending(null);}
  function dismiss(){
    if(session) onStudentSession?.(false);
    setSession(false);
    setRoster(false);
    setOpen(false);
    setPending(null);
  }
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
      disabled={disabled||!plan.ready} aria-expanded={menuVisible?open:undefined} aria-controls={menuVisible?id:undefined}
      aria-label={"Arrangement: "+label+". "+(showMenu?"Choose arrangement":"Set all to "+(shown==="Combined"?"Separate":"Combined"))}
      title={"Arrangement: "+label+" · "+(showMenu?"Choose arrangement":"Set all to "+(shown==="Combined"?"Separate":"Combined"))}
      onClick={()=>open?dismiss():showMenu?setOpen(true):choose(shown==="Combined"?"Separate":"Combined")}>
      {shown==="Varied"?<Layers3 size={compact?17:19} aria-hidden="true"/>:
        <ArrangementSymbol value={shown} size={compact?18:20}/>}
    </button>
    <FloatingChoiceMenu open={open&&menuVisible} triggerRef={triggerRef}
      onDismiss={dismiss} onBack={roster?back:pending&&session?backFromConfirmation:undefined} id={id}
      allowNestedMenus={!!studentTitle}
      className={studentTitle?"student-editor-popup student-centered-arrangement-menu":"student-centered-arrangement-menu"}
      label={roster?"Students: "+studentTitle:topicId===null?"Course arrangement":"Topic arrangement"}>
      {roster ? <>
        <div className="student-editor-popup-title">{studentTitle}</div>
        {!choice || (topicId && !edition) ? <>
          <p role="status">{plan.error || "Preparing student choices…"}</p>
          <button type="button" className="priority-option" onClick={back}>Back</button>
        </> : topicId && edition ?
          <SharedTopicStudentEditor nestedScreen topicEditionId={edition} currentCourseId={courseId}
            onAssigned={onStudentAssigned} onClose={back} onCancel={back}/> :
          <StudentAssignmentEditor nestedScreen course={choice}
            onAssigned={()=>onStudentAssigned?.(courseId)} onClose={back} onCancel={back}/>}
      </> : <>
      {!pending && <>
        <div className="priority-control-heading">
          Current {topicId===null?"course":"topic"} arrangement
          <button type="button" className="arrangement-close" aria-label="Keep current arrangement and close"
            onClick={()=>{dismiss();triggerRef.current?.focus({preventScroll:true});}}>
            <X size={15} aria-hidden="true"/>
          </button>
        </div>
        <div className="arrangement-current">
          {groups.length>0 ? <>
            {groups.some(g=>g.combined) && groups.length>1
              ? <Layers3 size={18} aria-label="Mixed" role="img"/>
              : <ArrangementSymbol value={groups[0].combined?"Combined":"Separate"} size={18}/>}
            {groups.length===1 && groups[0].combined
              ? groups[0].students.map(student=>student.displayName).join(", ")
              : <TeachingGroupSummary groups={groups}/>}
          </> : "No students assigned"}
        </div>
        {studentTitle ? <button type="button" className="priority-option arrangement-students"
          onClick={()=>{
            if(!session) onStudentSession?.(true);
            if(!choice) plan.prepareListPlan(courseId,topicId);
            setSession(true);
            setRoster(true);
          }}>
          {eligibilityMenu ? <UserRoundPlus size={18} aria-hidden="true"/> : <UserRoundPen size={18} aria-hidden="true"/>}
          <span>{!groups.length?"Assign students":eligibilityMenu?"Add another student":"Add / edit students"}</span>
          <ChevronRight size={15} aria-hidden="true"/>
        </button> : eligibilityMenu && <p className="arrangement-eligibility-note">Select {groups.length?"another student":"students"} in the roster.</p>}
      </>}
      {eligibilityMenu&&!pending?<>
      {rawShown!=="Separate"&&<button type="button" className="priority-option" onClick={()=>choose("Separate")}><ArrangementSymbol value="Separate" size={20}/><span>Teach separately</span></button>}
      </>:topicMenu?<>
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
      </>:pending?<><div className="priority-control-heading">Set course to {pending}</div>
      <p className="priority-control-note">{protectedIds.length===1?"One topic is":"Some topics are"} combined with another course.</p>
      <button type="button" className="priority-option" onClick={()=>save(pending,true)}><span>Keep shared arrangements</span></button>
      <button type="button" className="priority-option" onClick={()=>save(pending,false)}><span>Change all topics in this course</span></button>
      <button type="button" className="priority-option" onClick={session?backFromConfirmation:dismiss}><span>Cancel</span></button></>:<>
      {options.map(value=><button type="button" key={value}
        className="priority-option" onClick={()=>choose(value)}>
        <ArrangementSymbol value={value} size={20}/>
        <span>Set all to {value}</span>
      </button>)}
      </>}
      {open && !pending && opportunities.length>0 && <>
        <div className="priority-control-heading">Topic options</div>
        {opportunities.map(item=>{
          const title=catalog.courses.find(entry=>entry.id===item.topicId)?.title;
          if(!title) return null;
          const across=item.students.length>item.localCount;
          const current=topicTeachingGroups(plan.courses,shared,plan.assignmentArrangements,
            plan.students,courseId,item.topicId,across);
          const together=current.length===1 && current[0].combined;
          return <button type="button" key={item.topicId} className="priority-option arrangement-topic"
            onClick={()=>{
              void plan.setArrangementScope(courseId,item.topicId,together?"Separate":"Combined",true,across);
              dismiss();
              triggerRef.current?.focus({preventScroll:true});
            }}>
            <span className="arrangement-option-copy">
              <strong>{title}</strong>
              <small>{names(item.students)}</small>
              <span className="arrangement-proposal">
                <ArrangementSymbol value={together?"Separate":"Combined"} size={17}/>
                {together?"Teach separately":"Teach together"}{across?" across courses":""}
              </span>
            </span>
          </button>;
        })}
      </>}
      </>}
    </FloatingChoiceMenu>
  </div>;
}
