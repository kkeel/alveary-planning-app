import {bookDecision} from "./book-decisions.mjs";
import {isTopicAssigned} from "../components/topic-assignment.mjs";
export const decisionOptions=["unreviewed","use","have","need","borrow","not_using"];
export const emptyBookFilters=()=>({studentIds:[],decisions:[]});
export function normalizeBookFilters(value){
 const arr=v=>Array.isArray(v)?[...new Set(v.filter(x=>typeof x==="string"&&x.length>0))]:[];
 return {studentIds:arr(value?.studentIds),decisions:arr(value?.decisions).filter(x=>decisionOptions.includes(x))};
}
export function effectiveBookFilters(value,students,confirmed=false){
 const normalized=normalizeBookFilters(value);
 return {studentIds:normalized.studentIds.filter(id=>students.some(s=>s.id===id)),decisions:normalized.decisions.filter(x=>!confirmed||!["unreviewed","not_using"].includes(x))};
}
export function filterPersonalBookGroups(grouped,filters,courses,snapshot){
 if(!filters.studentIds.length&&!filters.decisions.length)return grouped;
 const planned=new Map(courses.filter(c=>c.stage==="planned").map(c=>[c.courseId,c]));
 const ids=new Set();
 const sections=grouped.sections.map(section=>{
  const groups=section.courses.map(group=>{
   const course=planned.get(group.course.id);
   const matches=(book,topicId=null)=>{
    if(filters.studentIds.length&&(!course||!filters.studentIds.some(id=>topicId?isTopicAssigned(course,topicId,id):course.studentIds.includes(id))))return false;
    if(filters.decisions.length&&(!snapshot||!filters.decisions.includes(bookDecision(snapshot,book,group.course.id,topicId))))return false;
    ids.add(book.id);return true;
   };
   const directBooks=group.directBooks.filter(book=>matches(book));
   const topics=group.topics.map(t=>({...t,books:t.books.filter(book=>matches(book,t.topic.id))})).filter(t=>t.books.length);
   return {...group,directBooks,topics,count:directBooks.length+topics.reduce((n,t)=>n+t.books.length,0)};
  }).filter(g=>g.count);
  return {...section,courses:groups,count:groups.reduce((n,g)=>n+g.count,0)};
 }).filter(s=>s.count);
 return {sections,appearances:sections.reduce((n,s)=>n+s.count,0),distinctResources:ids.size};
}
