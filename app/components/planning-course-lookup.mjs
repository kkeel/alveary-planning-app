import {customCourseDefinition} from "./course-definitions.mjs";

// Private planning-only lookup. Keep catalog rows and their original IDs
// intact. Custom definitions never participate in published edition maps.
export function buildPlanningCourseLookup(catalogCourses,customCourses=[]){
  const lookup=new Map(catalogCourses.map(c=>[c.id,c]));
  const subjectOrder=new Map();
  for(const c of catalogCourses){
    if(typeof c.subjectSort==="number"&&Number.isFinite(c.subjectSort))
      subjectOrder.set(c.subject,Math.min(subjectOrder.get(c.subject)??Infinity,c.subjectSort));
  }
  for(const raw of customCourses){
    const d=customCourseDefinition(raw);
    if(lookup.has(d.key))throw new Error("Duplicate planning course identity");
    lookup.set(d.key,{...d,id:d.key,subjectSort:subjectOrder.get(d.subject)??9999,
      presentationSort:"~custom:"+d.title.toLowerCase(),sort:d.title.toLowerCase()});
  }
  return lookup;
}
