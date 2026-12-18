import {buildCourseDefinitionIndex} from "../components/course-definitions.mjs";
import {isTopicAssigned} from "../components/topic-assignment.mjs";
import {effectiveArrangement} from "../components/arrangement-inheritance.mjs";
import {curriculumSubjects,compareText} from "../courses/curriculum-order.mjs";

// Match the Course List, regardless of the order in which students planned
// their courses. Keep schedule-only activities first and unknown subjects last.
export function schedulingSubjectComparator(courses){
 const ranks=new Map(curriculumSubjects(courses).map((subject,index)=>[subject,index]));
 const rank=subject=>subject==="Custom activities"?-1:(ranks.get(subject)??ranks.size);
 return (a,b)=>(rank(a)-rank(b))||compareText(a,b);
}

// Inclusive authored grade bands; unknown or malformed bands require review.
export function gradeMatch(band,grade){
 if(!band)return true;
 const m=/^(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?$/.exec(band.trim());
 if(!m||!Number.isInteger(grade))return null;
 const lo=Number(m[1]),hi=Number(m[2]??m[1]);
 return lo<=hi&&hi<=12?grade>=lo&&grade<=hi:null;
}

// Pure read model: one student/activity identity with all parent contexts.
// Never mutate plan, pick a recommendation, or create placements.
export function resolveActivities(catalog,plan){
 const index=buildCourseDefinitionIndex(catalog.courses,plan.customCourses??[]);
 const byEdition=new Map(catalog.courses.map(c=>[c.editionId,c]));
 const result=new Map(),issues=[];
 function add(def,choice,student,topicId,topicEditionId){
  const identity=def?.editionId??(def?.source==="custom"?def.key:topicEditionId??choice.courseId);
  const key=JSON.stringify([identity,student.id]);
  const context={courseId:choice.courseId,topicId,arrangement:effectiveArrangement(plan.assignmentArrangements??[],choice.courseId,student.id,topicId,plan.sharedArrangements??[])};
  if(result.has(key)){result.get(key).contexts.push(context);return;}
  const method=def?.source==="custom"?"Use all":def?.schedulingMethod;
  const rows=def?.schedules??[];
  const applicable=rows.filter(row=>gradeMatch(row.gradeBand,student.gradeLevel)===true);
  // Resources with no authored scheduling rows do not belong in scheduling.
  // A missing edition or a grade/method issue on authored rows still needs review.
  if(def&&!rows.length)return;
  const recommendations=method==="Choose one"?rows:applicable;
  const recommendedIds=applicable.map(row=>row.id);
  const unknown=rows.some(row=>gradeMatch(row.gradeBand,student.gradeLevel)===null);
  const status=!def?"Missing edition":!["Use all","Choose one"].includes(method)?"Review scheduling method":method==="Choose one"&&rows.length?"Choose recommendation":unknown?"Review grade band":!recommendations.length?"No applicable recommendation":"Ready";
  result.set(key,{key,identity,title:def?.title??"Unavailable course or topic",subject:def?.subject??"Review",studentId:student.id,studentName:student.displayName,method:method??null,recommendations,recommendedIds,status,contexts:[context]});
 }
 for(const choice of plan.courses){
  if(choice.stage!=="planned")continue;
  const def=index.get(choice.courseId.startsWith("custom:")?choice.courseId:"catalog:"+choice.courseId);
  const included=choice.topics.filter(t=>t.included);
  for(const student of plan.students){
   const assigned=included.filter(t=>isTopicAssigned(choice,t.topicId,student.id));
   const whole=choice.studentIds.includes(student.id);
   if(!whole&&!assigned.length)continue;
   if(def?.schedulingMethod==="From topics"){
    for(const t of assigned){
     const child=byEdition.get(t.topicEditionId);
     add(child,choice,student,t.topicId,t.topicEditionId);
    }
    if(whole&&!assigned.length)issues.push({courseId:choice.courseId,studentId:student.id,message:"No assigned included topics"});
   }else if(whole){
    // Parent methods use parent rows. Partial assignments need review rather
    // than implying that excluded children are being taught.
    if(included.length&&assigned.length!==included.length){
     issues.push({courseId:choice.courseId,studentId:student.id,message:"Partial topic assignment under parent scheduling method"});
     continue;
    }
    const self=assigned.find(t=>t.topicEditionId===def?.editionId);
    add(def,choice,student,self?.topicId??null,def?.editionId);
   }else{
    for(const t of assigned)add(byEdition.get(t.topicEditionId),choice,student,t.topicId,t.topicEditionId);
   }
  }
 }
 const activities=[...result.values()].map(a=>{
  const arrangements=[...new Set(a.contexts.map(c=>c.arrangement==="Later"?"Separate":c.arrangement))];
  return {...a,arrangement:arrangements.length===1?arrangements[0]:"Review",arrangementUnset:a.contexts.some(c=>c.arrangement==="Later")};
 });
 return {activities,issues};
}

// Schedule-only definitions have no curriculum or My Plan assignment context.
export function resolveCustomActivities(definitions,students){
 const byStudent=new Map(students.map(s=>[s.id,s]));
 const teachers={"Guided":"🅃","Partly Guided":"⬔","Independent":"☐"};
 return definitions.flatMap(d=>{
  if(!d.id||!d.title?.trim()||!Number.isInteger(d.minutes)||d.minutes<1||d.minutes>1440||!Object.hasOwn(teachers,d.guidance))return [];
  const identity="schedule-custom:"+d.id;
  const participants=[...new Set(d.studentIds??[d.studentId])].map(id=>byStudent.get(id)).filter(Boolean);
  return participants.map(student=>({key:JSON.stringify([identity,student.id]),identity,title:d.title.trim(),subject:"Custom activities",studentId:student.id,studentName:student.displayName,method:"Use all",recommendations:[{id:"custom",text:"",weekly:null,minutes:d.minutes,weeklyPlus:false,minutesPlus:false,period:d.section==="Afternoon"?"_":"*",teacher:teachers[d.guidance],gradeBand:null,note:null}],recommendedIds:["custom"],status:"Ready",contexts:[],arrangement:participants.length>1&&d.arrangement!=="Separate"?"Combined":"Separate",arrangementUnset:false,scheduleOnly:true}));
 });
}
