import {firstBookTerms} from "./book-term-filter.mjs";
import {bookDecision} from "./book-decisions.mjs";
import { topicHasAssignedStudent } from "../components/topic-assignment.mjs";
import { comparePlan, compareText, curriculumSubjects, sortTopicsForCourse } from "../courses/curriculum-order.mjs";
import { matchesCountry } from "../courses/country-filter.mjs";
import { buildBookSharedContexts,buildBookSharedGroups } from "./book-shared-contexts.mjs";

/**
 * A curriculum-first PRESENTATION of existing book assignments.
 * The canonical resource record is never duplicated in storage; its row may
 * appear more than once, under the course/topic where a family expects it.
 *
 * In contrast to the alphabetical book view, term, country, grade, search,
 * and saved-topic filtering happen on the exact assignment/context FIRST.
 */
export function buildBookCourseGroups(bookCatalog,courseCatalog,options={}) {
  const {
    scope="all",savedCourses=[],students=[],subject="",grades=[],country="all",
    query="",term="all",focusCourseId=null,focusTopicId=null,bookDecisions=null,confirmedOnly=false,
    privateBooks=null,customCourses=[],
  }=options;
  // Private overlay is never applied to public/catalog browsing.
  const privateScope=scope==="school"&&privateBooks;
  const newTerm=term.startsWith("new")?Number(term.slice(3)):null;
  // Derive eligible uses from the complete unfiltered household plan.
  // Explicit contextual exclusions must be removed before taking the minimum.
  const firstTerms=newTerm!==null&&scope==="school"&&!focusCourseId?firstBookTerms(
    buildBookCourseGroups(bookCatalog,courseCatalog,{scope:"school",savedCourses,students,term:"all",privateBooks,customCourses,bookDecisions}),
    (book,courseId,topicId)=>{
      if(book.replacedBy?.length)return false;
      if(!bookDecisions)return true;
      const local=bookDecisions.contexts.find(entry=>entry.courseId===courseId&&
        (entry.topicId??null)===(topicId??null)&&entry.resourceId===book.id);
      if(local?.decision==="not_using")return false;
      const status=bookDecision(bookDecisions,book,courseId,topicId);
      if(confirmedOnly)return status!=="unreviewed"&&status!=="not_using";
      return status!=="unreviewed"||book.uses.some(use=>!use.optional&&!use.chooseOne);
    }):null;
  const search=query.trim().toLocaleLowerCase();
  const byEdition=new Map(courseCatalog.courses.map(course=>[course.editionId,course]));
  const byId=new Map(courseCatalog.courses.map(course=>[course.id,course]));
  const resources=new Map(bookCatalog.resources.map(book=>[book.id,book]));
  if(privateScope){
    for(const d of privateBooks.definitions){
      if(!resources.has(d.id))resources.set(d.id,{id:d.id,title:d.title,author:d.author,isbn:d.isbn,type:"📕 Book",rationale:d.notes,memberOnly:false,links:d.links??[]});
    }
    for(const c of customCourses){
      const id=c.id.startsWith("custom:")?c.id:"custom:"+c.id;
      if(!byId.has(id))byId.set(id,{...c,id,editionId:"private-course:"+id,type:"Single-Topic Course",country:"Both",grades:c.grades??[]});
    }
  }
  const sharedLocations=buildBookSharedContexts(bookCatalog,courseCatalog);
  const sharedGroups=buildBookSharedGroups(bookCatalog,courseCatalog);
  const byEditionAssignment=new Map();
  for(const assignment of bookCatalog.assignments) {
    const existing=byEditionAssignment.get(assignment.editionId)??[];
    existing.push(assignment);
    byEditionAssignment.set(assignment.editionId,existing);
  }
  const linked=new Map();
  const childEditionIds=new Set();
  for(const link of courseCatalog.topicLinks) {
    const child=byEdition.get(link.childEditionId);
    if(!child)continue;
    childEditionIds.add(child.editionId);
    const entries=linked.get(link.parentEditionId)??[];
    if(!entries.some(item=>item.editionId===child.editionId))entries.push(child);
    linked.set(link.parentEditionId,entries);
  }

  const plannedById=new Map(savedCourses
    .filter(course=>course.stage==="planned")
    .map(course=>[course.courseId,course]));
  let roots;
  if(focusCourseId) {
    const found=byId.get(focusCourseId);
    roots=found?[found]:[];
  } else if(scope==="school") {
    roots=[...plannedById.keys()].map(id=>byId.get(id)).filter(Boolean);
  } else {
    roots=courseCatalog.courses.filter(course=>
      course.type!=="Topic" ||
      (!childEditionIds.has(course.editionId)&&
        byEditionAssignment.has(course.editionId)));
  }

  const subjectOrder=curriculumSubjects([...byId.values()].filter(course=>course.type!=="Topic"));
  const remainingSubjects=curriculumSubjects([...byId.values()]).filter(name=>!subjectOrder.includes(name));
  subjectOrder.push(...remainingSubjects);
  const sections=new Map();
  // Resource category is contextual to its assignment, never the global book.
  // Explicit Display Order overrides term order within its category.
  const resourceOrder = (assignment) => [
    assignment.role==="Reference"?2:assignment.optional?1:0,
    assignment.sort!=null?0:1,
    assignment.sort??assignment.termSort??(assignment.term1?1:assignment.term2?2:assignment.term3?3:4),
  ];
  const compareOrder=(a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2];
  const assignmentTitle=assignment=>resources.get(assignment.resourceIds[0])?.title??"";
  const compareAssignmentOrder=(a,b)=>compareOrder(resourceOrder(a),resourceOrder(b)) ||
    assignmentTitle(a).localeCompare(assignmentTitle(b),undefined,{numeric:true}) ||
    compareText(a.id,b.id);
  const directFor=(editionId,contextMatches,courseId,topicId=null)=>{
    const bookRows=new Map();
    const candidates=(byEditionAssignment.get(editionId)??[])
      .filter(a=>term==="all"||newTerm!==null||Boolean(a["term"+term]))
      .sort(compareAssignmentOrder);
    for(const assignment of candidates) {
      for(const resourceId of assignment.resourceIds) {
        const resource=resources.get(resourceId);
        if(!resource)continue;
        const resourceMatches=[resource.title,resource.author,resource.isbn]
          .some(text=>String(text??"").toLocaleLowerCase().includes(search));
        if(search&&!contextMatches&&!resourceMatches)continue;
        let entry=bookRows.get(resourceId);
        if(!entry) {
          entry={...resource,uses:[],
            sharedIn:sharedLocations.get(resourceId)??[],
            sharedGroups:sharedGroups.get(resourceId)??[],
            _order:resourceOrder(assignment),
            _position:bookRows.size};
          bookRows.set(resourceId,entry);
        }
        entry.uses.push({
          assignmentId:assignment.id,editionId:assignment.editionId,
          role:assignment.role,optional:assignment.optional,
          chooseOne:assignment.chooseOne,choiceCount:assignment.resourceIds.length,
          term1:assignment.term1,term2:assignment.term2,term3:assignment.term3,
          alternativeTitles:assignment.chooseOne ? assignment.resourceIds
            .filter(otherId=>otherId!==resourceId)
            .map(otherId=>resources.get(otherId)?.title).filter(Boolean):[],
          gradeLevelTag:assignment.gradeLevelTag??null,
          additionalRationale:assignment.additionalRationale??null,
          displayOrder:assignment.sort??null,termSort:assignment.termSort??null,
        });
      }
    }
    if(privateScope){
      const planned=plannedById.get(courseId);
      const active=planned&&(topicId?topicHasAssignedStudent(planned,topicId,students):students.some(student=>planned.studentIds.includes(student.id)));
      if(active){
        const links=privateBooks.uses.filter(u=>u.courseId===courseId&&(u.topicId??null)===topicId);
        // Keep original rows for decisions; confirmed desks exclude replaced
        // rows. Never mutate the shared catalog resource or edition.
        for(const link of links){
          const resource=resources.get(link.resourceId);
          if(!resource)continue;
          const decision=bookDecisions?.contexts.find(d=>d.courseId===courseId&&(d.topicId??null)===topicId&&d.resourceId===link.resourceId)?.decision;
          if(link.replacesResourceId&&decision!=="not_using"&&decision!=="unreviewed"){
            const original=bookRows.get(link.replacesResourceId);
            if(original)original.replacedBy=[...new Set([...(original.replacedBy??[]),link.resourceId])];
          }
          if(term!=="all"&&newTerm===null&&!link.terms.includes(Number(term)))continue;
          if(search&&!contextMatches&&![resource.title,resource.author,resource.isbn].some(v=>String(v??"").toLocaleLowerCase().includes(search)))continue;
          let entry=bookRows.get(link.resourceId);
          if(!entry){entry={...resource,uses:[],sharedIn:sharedLocations.get(resource.id)??[],sharedGroups:sharedGroups.get(resource.id)??[],_order:[0,1,link.terms[0]??4],_position:bookRows.size};bookRows.set(resource.id,entry);}
          entry.uses.push({assignmentId:"private:"+link.id,editionId,role:null,optional:false,chooseOne:false,choiceCount:1,term1:link.terms.includes(1)?"Planned":null,term2:link.terms.includes(2)?"Planned":null,term3:link.terms.includes(3)?"Planned":null,privateUse:true,replacesResourceId:link.replacesResourceId});
        }
      }
    }
    return [...bookRows.values()].sort((a,b)=>
      compareOrder(a._order,b._order) || a._position-b._position)
      .map(({_order,_position,...book})=>book)
      .filter(book=>{
        if(newTerm===null)return true;
        const localFirst=[1,2,3].find(n=>book.uses.some(use=>Boolean(use["term"+n])));
        const status=bookDecisions&&scope==="school"?bookDecision(bookDecisions,book,courseId,topicId):null;
        if(status==="not_using"||book.replacedBy?.length)return false;
        if(confirmedOnly&&status==="unreviewed")return false;
        // Unreviewed optional/alternative uses are still discoverable at their
        // local first term, but never push household timing earlier.
        return (firstTerms?.get(book.id)??localFirst)===newTerm&&localFirst===newTerm;
      });
  };

  let appearances=0;
  const seenIds=new Set();
  for(const root of roots.sort(comparePlan)) {
    // An explicit View Books deep link wins over remembered country/grade
    // browsing filters, but never alters them.
    if(!focusCourseId) {
      if(subject&&root.subject!==subject)continue;
      if(grades.length&&!root.grades.some(g=>grades.includes(g)))continue;
      if(!matchesCountry(root.country,country))continue;
    }

    const planned=plannedById.get(root.id);
    const rootMatch=[root.title,root.subject].some(value=>
      String(value??"").toLocaleLowerCase().includes(search));
    const allChildren=sortTopicsForCourse(root,linked.get(root.editionId)??[]);
    const children=allChildren.filter(child=>{
      if(focusTopicId&&child.id!==focusTopicId)return false;
      if(scope!=="school"||focusCourseId)return true;
      return Boolean(planned?.topics?.some(topic=>
        topic.topicId===child.id && topic.included &&
        topicHasAssignedStudent(planned,topic.topicId,students)));
    });
    const focusedTopic=children.find(child=>child.id===focusTopicId);
    const directBooks=directFor(root.editionId,
      rootMatch||Boolean(focusedTopic?.title.toLocaleLowerCase().includes(search)),root.id);
    const topics=children.map(child=>({
      topic:child,
      books:directFor(child.editionId,
        rootMatch||child.title.toLocaleLowerCase().includes(search),root.id,child.id),
    })).filter(group=>group.books.length);

    const count=directBooks.length+
      topics.reduce((total,group)=>total+group.books.length,0);
    if(!count)continue;
    appearances+=count;
    const allBooks=[...directBooks,...topics.flatMap(topic=>topic.books)];
    for(const book of allBooks)seenIds.add(book.id);
    const subjectName=root.subject||"Other";
    const list=sections.get(subjectName)??{
      subject:subjectName,subjectSort:root.subjectSort??99,courses:[],count:0,
    };
    list.courses.push({course:root,directBooks,topics,count});
    list.count+=count;
    sections.set(subjectName,list);
  }
  return {
    sections:[...sections.values()].sort((a,b)=>subjectOrder.indexOf(a.subject)-subjectOrder.indexOf(b.subject) ||
      compareText(a.subject,b.subject)),
    appearances,distinctResources:seenIds.size,
  };
}

/** By Book is a distinct resource perspective on the SAME filtered contexts.
 * Deduplicate the resource and its repeated source assignment IDs, never
 * silently merging the underlying curriculum use/term semantics. */
export function booksFromCourseGroups(grouped) {
  const resources=new Map();
  for(const section of grouped.sections)for(const course of section.courses) {
    const contexts=[
      ...course.directBooks.map(book=>({book,path:course.course.title})),
      ...course.topics.flatMap(topic=>topic.books.map(book=>({
        book,path:course.course.title+" › "+topic.topic.title,
      }))),
    ];
    for(const {book,path} of contexts) {
      let item=resources.get(book.id);
      if(!item) {
        item={...book,uses:[],coursePaths:[]};
        resources.set(book.id,item);
      }
      if(!item.coursePaths.includes(path))item.coursePaths.push(path);
      const ids=new Set(item.uses.map(use=>use.assignmentId));
      for(const use of book.uses)if(!ids.has(use.assignmentId)) {
        item.uses.push(use);ids.add(use.assignmentId);
      }
    }
  }
  return [...resources.values()].sort((a,b)=>
    a.title.localeCompare(b.title,undefined,{numeric:true}));
}

/** Preserve every exact parent/topic use for consolidated editing. */
export function bookContextsFromGroups(grouped){
 const byResource=new Map();
 for(const section of grouped.sections)for(const group of section.courses){
  const add=(book,topic=null)=>{
   const contexts=byResource.get(book.id)??[];
   if(!contexts.some(c=>c.courseId===group.course.id&&c.topicId===(topic?.id??null))){
    contexts.push({courseId:group.course.id,topicId:topic?.id??null,path:group.course.title+(topic?" › "+topic.title:""),book});
   }
   byResource.set(book.id,contexts);
  };
  group.directBooks.forEach(book=>add(book));
  group.topics.forEach(t=>t.books.forEach(book=>add(book,t.topic)));
 }
 return byResource;
}
