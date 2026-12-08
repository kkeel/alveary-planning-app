import {formatStatus} from "./book-preparation.mjs";
import {bookDecision} from "./book-decisions.mjs";
import {isTopicAssigned} from "../components/topic-assignment.mjs";
export const decisionOptions=["unreviewed","use","have","need","borrow","not_using"];
export const formatOptions=["physical","ebook","audio","pdf","unspecified"];
export const methodOptions=["purchase","borrow","have","save","print","free"];
export const readinessOptions=["unset","not-ready","in-cart","ordered","backordered","requested","received","saved","printed","unavailable","ready"];
export const emptyBookFilters=()=>({studentIds:[],decisions:[],formats:[],methods:[],readiness:[]});
export function personalFilterCount(value){return Object.values(normalizeBookFilters(value)).reduce((n,items)=>n+items.length,0);}
export function preparationFilterCount(value){const f=normalizeBookFilters(value);return f.formats.length+f.methods.length+f.readiness.length;}
export function preparationMatches(record,filters){
 const f=normalizeBookFilters(filters);
 if(!preparationFilterCount(f))return true;
 // No format record means no invented format or method; quick Ready is
 // distinguishable from unspecified preparation.
 if(!record?.formats.length)return !f.formats.length&&!f.methods.length&&f.readiness.includes(record?.quickReady?"ready":"unset");
 return record.formats.some(line=>{
  const task=line.tasks[0]?.action;
  const method=task==="request"?"borrow":task??line.method;
  return (!f.formats.length||f.formats.includes(line.format))&&
   (!f.methods.length||f.methods.includes(method))&&
   (!f.readiness.length||f.readiness.includes(formatStatus(line)));
 });
}
export function normalizeBookFilters(value){
 const arr=v=>Array.isArray(v)?[...new Set(v.filter(x=>typeof x==="string"&&x.length>0))]:[];
 return {studentIds:arr(value?.studentIds),decisions:arr(value?.decisions).filter(x=>decisionOptions.includes(x)),formats:arr(value?.formats).filter(x=>formatOptions.includes(x)),methods:arr(value?.methods).filter(x=>methodOptions.includes(x)),readiness:arr(value?.readiness).filter(x=>readinessOptions.includes(x))};
}
export function effectiveBookFilters(value,students,confirmed=false,preparationAvailable=true){
 const normalized=normalizeBookFilters(value);
 return {...normalized,...(!preparationAvailable?{formats:[],methods:[],readiness:[]}:{}),studentIds:normalized.studentIds.filter(id=>students.some(s=>s.id===id)),decisions:normalized.decisions.filter(x=>!confirmed||!["unreviewed","not_using"].includes(x))};
}
export function filterPersonalBookGroups(grouped,filters,courses,snapshot,preparation){
 filters=normalizeBookFilters(filters);
 if(!personalFilterCount(filters))return grouped;
 const prepActive=preparationFilterCount(filters)>0;
 const prepById=new Map((preparation??[]).map(record=>[record.resourceId,record]));
 const planned=new Map(courses.filter(c=>c.stage==="planned").map(c=>[c.courseId,c]));
 const ids=new Set();
 const sections=grouped.sections.map(section=>{
  const groups=section.courses.map(group=>{
   const course=planned.get(group.course.id);
   const matches=(book,topicId=null)=>{
    if(filters.studentIds.length&&(!course||!filters.studentIds.some(id=>topicId?isTopicAssigned(course,topicId,id):course.studentIds.includes(id))))return false;
    if(filters.decisions.length&&(!snapshot||!filters.decisions.includes(bookDecision(snapshot,book,group.course.id,topicId))))return false;
    if(prepActive){
     // Shared preparation applies only to confirmed uses, not excluded or
     // unreviewed appearances of the same resource.
     const status=snapshot?bookDecision(snapshot,book,group.course.id,topicId):"unreviewed";
     if(!preparation||status==="unreviewed"||status==="not_using"||!preparationMatches(prepById.get(book.id),filters))return false;
    }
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
