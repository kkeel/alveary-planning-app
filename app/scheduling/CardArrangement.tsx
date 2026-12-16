import {useId,useRef,useState} from "react";
import {useCurriculum} from "../components/CurriculumProvider";
import {useDemoPlan} from "../components/DemoPlanContext";
import {ArrangementSymbol} from "../components/StudentArrangementControl";
import SharedArrangementEditor from "../components/SharedArrangementEditor";
import FloatingChoiceMenu from "../components/FloatingChoiceMenu";
import type {Activity} from "./activity-resolver.mjs";

export default function CardArrangement({activity}:{activity:Activity}){
 const plan=useDemoPlan();
 const {courses:catalog}=useCurriculum();
 const contexts=[...new Map(activity.contexts.map(c=>[JSON.stringify([c.courseId,c.topicId]),c])).values()];
 const [selected,setSelected]=useState("");
 const [open,setOpen]=useState(false);
 const anchor=useRef<HTMLButtonElement>(null);
 const id=useId();
 const context=contexts.find(c=>JSON.stringify([c.courseId,c.topicId])===selected)??contexts[0];
 if(!context)return null;
 const course=plan.courses.find(c=>c.courseId===context.courseId);
 if(!course)return null;
 const topicId=context.topicId===context.courseId?null:context.topicId;
 const editor=<SharedArrangementEditor key={JSON.stringify([context.courseId,topicId])} compact courseId={context.courseId} topicId={topicId}
  selectedTopicIds={topicId?[]:course.topics.filter(t=>t.included).map(t=>t.topicId)} studentTitle={activity.title}/>;
 if(contexts.length===1)return <span className="sc-card-arrangement">{editor}</span>;
 return <span className="sc-card-arrangement">
  <button type="button" ref={anchor} className="sc-more sc-inline-pref" aria-label="Choose parent course to edit arrangement" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
   <ArrangementSymbol value={activity.arrangement==="Combined"?"Combined":"Separate"} size={13}/>
  </button>
  <FloatingChoiceMenu open={open} triggerRef={anchor} onDismiss={()=>setOpen(false)} id={id} label="Edit arrangement" allowNestedMenus align="start" className="sc-card-arrangement-menu sc-page">
   <div className="sc-inline-menu"><strong>Edit arrangement</strong><label>Parent course<select value={JSON.stringify([context.courseId,context.topicId])} onChange={e=>setSelected(e.target.value)}>
    {contexts.map(c=><option key={JSON.stringify([c.courseId,c.topicId])} value={JSON.stringify([c.courseId,c.topicId])}>{catalog.courses.find(x=>x.id===c.courseId)?.title??activity.title}</option>)}
   </select></label><div className="sc-card-arrangement-choice">{editor}<small>Choose the teaching arrangement for this course or topic.</small></div><button type="button" onClick={()=>setOpen(false)}>Done</button></div>
  </FloatingChoiceMenu>
 </span>;
}
