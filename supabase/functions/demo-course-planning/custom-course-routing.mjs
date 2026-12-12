// Routing only; callers must first verify JWT, live entitlement and identity.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const validId=x=>typeof x==="string"&&uuid.test(x);
const obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const text=(x,n)=>typeof x==="string"&&x.length<=n;
const optionalText=(x,n)=>x==null||text(x,n);
const subjects=["Literature","Math","Architecture","Modern Language","Music","Physical Education","Science","Art","Bible","Citizenship","English","Geography","History","Latin","Life Skills","Other"];
export function validDefinition(d){
  if(!obj(d)||!text(d.title,300)||!d.title.trim()||!subjects.includes(d.subject)||
    !optionalText(d.description,20000)||!optionalText(d.tips,20000))return false;
  const grades=d.grades??[], schedules=d.schedules??[];
  return Array.isArray(grades)&&grades.length<=13&&grades.every(g=>Number.isInteger(g)&&g>=0&&g<=12)&&
    Array.isArray(schedules)&&schedules.length<=30&&schedules.every(s=>obj(s)&&
      (s.id==null||validId(s.id))&&
      [s.weekly,s.minutes].every(v=>Number.isInteger(v)&&v>0&&v<=2147483647)&&
      [s.weeklyPlus,s.minutesPlus].every(v=>v==null||typeof v==="boolean")&&
      (!s.weeklyPlus||s.weekly!=null)&&(!s.minutesPlus||s.minutes!=null)&&
      [undefined,null,"*","_","*or_"].includes(s.period)&&[undefined,null,"🅃","⬔","☐"].includes(s.teacher)&&
      optionalText(s.gradeBand,100)&&optionalText(s.note,2000));
}
export function customRoute(p){
  if(!obj(p))return null;
  const explicit=["create_custom_course","edit_custom_course","delete_custom_course"].includes(p.action);
  const custom=typeof p.courseId==="string"&&p.courseId.startsWith("custom:");
  if(!explicit&&!custom)return null;
  const invalid=()=>({error:"invalid_custom_course_request"});
  const id=custom?p.courseId.slice(7):null;
  if((p.action!=="create_custom_course"&&!validId(id))||(p.action==="create_custom_course"&&p.courseId!=null)||p.topicId!=null)return invalid();
  const base={p_custom_id:id,p_definition:null,p_student_ids:null,p_assign:null};
  if(p.action==="create_custom_course"||p.action==="edit_custom_course"){
    if(!validDefinition(p.definition))return invalid();
    const scheduleIds=(p.definition.schedules??[]).map(s=>s.id).filter(id=>id!=null);
    if(new Set(scheduleIds).size!==scheduleIds.length||(p.action==="create_custom_course"&&scheduleIds.length))return invalid();
    const ids=p.studentIds??[];
    if(!Array.isArray(ids)||ids.length>30||!ids.every(validId)||(p.action==="edit_custom_course"&&ids.length))return invalid();
    return {...base,p_action:p.action==="create_custom_course"?"create":"edit",p_definition:{...p.definition,schedules:(p.definition.schedules??[]).map(s=>({...s,gradeBand:null,note:null}))},p_student_ids:ids};
  }
  if(p.action==="set_course_student"||p.action==="batch_assign"){
    const ids=p.action==="set_course_student"?[p.studentId]:p.studentIds;
    if(!Array.isArray(ids)||!ids.length||ids.length>30||!ids.every(validId)||typeof p.assign!=="boolean")return invalid();
    return {...base,p_action:"assign",p_student_ids:ids,p_assign:p.assign};
  }
  if(["set_assignment_priority","set_assignment_arrangement","set_shared_priority","set_shared_arrangement","set_arrangement_scope"].includes(p.action))return {preference:true};
  if(p.action==="clear_plan")return {...base,p_action:p.action};
  if(p.action==="delete_custom_course")return {...base,p_action:"delete"};
  // Fail closed for unsupported custom actions (including catalog book/topic actions).
  return invalid();
}
