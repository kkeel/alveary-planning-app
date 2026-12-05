/** Authoritative member-facing curriculum order. Preserve source sort keys. */
export const compareText = (a,b) => a < b ? -1 : a > b ? 1 : 0;
export function comparePlan(a,b) {
  return compareText(a.presentationSort??a.sort??"",b.presentationSort??b.sort??"") ||
    compareText(a.sort??"",b.sort??"") || compareText(a.id,b.id);
}
export function curriculumSubjects(courses) {
  const unique=new Map();
  for(const course of courses) {
    const name=course.subject||"Other";
    unique.set(name,Math.min(unique.get(name)??9999,course.subjectSort??9999));
  }
  return [...unique].sort((a,b)=>a[1]-b[1]||compareText(a[0],b[0])).map(x=>x[0]);
}
export {sortTopicsForCourse} from "./topic-order.mjs";
