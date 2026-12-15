import {useRef,useState} from "react";
import {Pencil,UserRoundPen,X} from "lucide-react";
import {useDemoPlan} from "../components/DemoPlanContext";
import {useCurriculum} from "../components/CurriculumProvider";
import {coursePriorityRollup,topicPriorityRollup} from "../components/shared-priority.mjs";
import StudentEditorPopup from "../components/StudentEditorPopup";
import StudentAssignmentEditor from "../components/StudentAssignmentEditor";
import SharedTopicStudentEditor from "../components/SharedTopicStudentEditor";
import SharedPriorityEditor from "../components/SharedPriorityEditor";
import SharedArrangementEditor from "../components/SharedArrangementEditor";
import type {Activity} from "./activity-resolver.mjs";
import "../components/planning-desk.css";

export default function DeskPlanTools({activities,pin}:{activities:Activity[];pin:(active:boolean)=>void}){
 const plan=useDemoPlan();
 const {courses:catalog}=useCurriculum();
 const [selected,setSelected]=useState("");
 const [expanded,setExpanded]=useState(false);
 const [editing,setEditing]=useState(false);
 const anchor=useRef<HTMLButtonElement>(null);
 const contexts=new Map(activities.flatMap(a=>a.contexts.map(c=>[c.courseId,c] as const)));
 const context=contexts.get(selected)??activities[0].contexts[0];
 const {courseId}=context;
 const course=plan.courses.find(c=>c.courseId===courseId);
 if(!course)return null;
 const topicId=context.topicId===courseId?null:context.topicId;
 const topic=course.topics.find(t=>t.topicId===topicId);
 const title=activities[0].title;
 const parentName=(id:string)=>catalog.courses.find(c=>c.id===id)?.title??title;
 const included=course.topics.filter(t=>t.included).map(t=>t.topicId);
 const priority=topicId
  ?topicPriorityRollup(plan.sharedPriorities,plan.assignmentPriorities,course,plan.students,topicId)
  :coursePriorityRollup(plan.sharedPriorities,plan.assignmentPriorities,course,plan.students,included);
 function close(){setEditing(false);pin(false);anchor.current?.focus({preventScroll:true});}
 return <div className="sc-plan-tools" role="group" aria-label={"My Plan for "+title}>
  <button type="button" className="planning-icon-control sc-plan-disclosure"
    aria-expanded={expanded} aria-label={(expanded?"Close planning options for ":"Edit planning options for ")+title}
    title={expanded?"Close planning options":"Edit priority, arrangement and students"}
    onClick={()=>setExpanded(!expanded)}>
    {expanded?<X size={14}/>:<Pencil size={10} style={{width:10,height:10}}/>}
  </button>
  {expanded&&<>
  {contexts.size>1?<select aria-label={"Parent course for "+title} value={courseId} onChange={e=>setSelected(e.target.value)}>
    {[...contexts.keys()].map(id=><option key={id} value={id}>{parentName(id)}</option>)}
  </select>:null}
  <SharedPriorityEditor key={"priority"+courseId} compact courseId={courseId} topicId={topicId}
    selectedTopicIds={topicId?[]:included} displayPriority={priority}/>
  <SharedArrangementEditor key={"arrange"+courseId} compact courseId={courseId} topicId={topicId}
    selectedTopicIds={topicId?[]:included} studentTitle={title} onStudentSession={pin}/>
  <button type="button" className="planning-icon-control" ref={anchor} disabled={!plan.ready}
    aria-expanded={editing} title="Add / edit students" aria-label={"Add / edit students for "+title}
    onClick={()=>{if(editing)close();else{pin(true);setEditing(true);}}}>
    <UserRoundPen size={14} aria-hidden="true"/>
  </button>
  {editing&&<StudentEditorPopup anchor={anchor.current} title={title} onDismiss={close}>
    {topic?<SharedTopicStudentEditor topicEditionId={topic.topicEditionId} currentCourseId={courseId} onClose={close} onCancel={close}/>
      :<StudentAssignmentEditor course={course} onClose={close} onCancel={close}/>}
  </StudentEditorPopup>}
  </>}
 </div>;
}
