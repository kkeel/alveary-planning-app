import {isTopicAssigned} from "../components/topic-assignment.mjs";
import {bookContextsFromGroups,booksFromCourseGroups} from "./book-course-groups.mjs";
import {filterPersonalBookGroups} from "./book-personal-filters.mjs";
export function sharedBookConnections(grouped,courses,students){
 const planned=new Map(courses.filter(c=>c.stage==="planned").map(c=>[c.courseId,c]));
 const result=new Map();
 for(const [id,contexts] of bookContextsFromGroups(grouped)){
  const uses=contexts.map(c=>{
   const course=planned.get(c.courseId);
   return {...c,students:students.filter(s=>course&&(c.topicId?isTopicAssigned(course,c.topicId,s.id):course.studentIds.includes(s.id)))};
  }).filter(c=>c.students.length);
  const studentIds=new Set(uses.flatMap(c=>c.students.map(s=>s.id)));
  result.set(id,{paths:uses.map(c=>c.path),students:students.filter(s=>studentIds.has(s.id))});
 }
 return result;
}
export function studentBookGroups(grouped,courses,students,selectedIds=[]){
 return students.filter(s=>!selectedIds.length||selectedIds.includes(s.id)).map(student=>{
  const own=filterPersonalBookGroups(grouped,{studentIds:[student.id]},courses);
  return {student,books:booksFromCourseGroups(own),contexts:bookContextsFromGroups(own)};
 }).filter(g=>g.books.length);
}
