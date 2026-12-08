// Private saved-plan boundary. Catalog IDs remain unchanged.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function customId(courseId) {
  if(typeof courseId!=="string"||!courseId.startsWith("custom:"))return null;
  const id=courseId.slice(7);
  return uuid.test(id)?id:null;
}
export function isCustomChoice(course) {return customId(course?.courseId)!==null;}
export function customHasStudents(course,students) {
  return isCustomChoice(course)&&students.some(s=>course.studentIds.includes(s.id));
}
export function validCustomSnapshot(snapshot) {
  const definitions=snapshot.customCourses;
  const choices=snapshot.courses;
  if(!Array.isArray(choices))return false;
  if(definitions===undefined)return !choices.some(c=>typeof c?.courseId==="string"&&c.courseId.startsWith("custom:"));
  if(!Array.isArray(definitions))return false;
  const ids=new Set();
  for(const d of definitions){
    if(!d||typeof d.id!=="string"||!uuid.test(d.id)||ids.has(d.id)||
      typeof d.title!=="string"||!d.title.trim()||typeof d.subject!=="string"||!d.subject.trim()||
      !Array.isArray(d.grades)||!d.grades.every(g=>Number.isInteger(g)&&g>=0&&g<=12)||
      !Array.isArray(d.schedules))return false;
    ids.add(d.id);
    for(const s of d.schedules){
      if(!s||typeof s.id!=="string"||!uuid.test(s.id)||
        ![s.weekly,s.minutes].every(v=>v===null||(Number.isInteger(v)&&v>0))||
        typeof s.weeklyPlus!=="boolean"||typeof s.minutesPlus!=="boolean"||
        (s.weeklyPlus&&s.weekly===null)||(s.minutesPlus&&s.minutes===null)||
        ![null,"*","_","*or_"].includes(s.period)||![null,"🅃","⬔","☐"].includes(s.teacher)||
        ![s.gradeBand,s.note].every(v=>v===null||typeof v==="string"))return false;
    }
    if(![d.description,d.tips].every(v=>v===null||typeof v==="string"))return false;
  }
  const seen=new Set();
  for(const c of choices){
    if(typeof c?.courseId!=="string"||!c.courseId.startsWith("custom:"))continue;
    const id=customId(c.courseId);
    if(!ids.has(id)||seen.has(id)||!Array.isArray(c.topics)||c.topics.length||
       !Array.isArray(c.overrides)||c.overrides.length||!Array.isArray(c.studentIds))return false;
    seen.add(id);
  }
  return seen.size===ids.size;
}
