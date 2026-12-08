/** Resource acquisition is annual and shared; exclusions and explicit
 * optional/choice selections are contextual, never inferred from ownership. */
export function bookDecision(snapshot,book,courseId,topicId=null) {
 if(book.replacedBy?.length)return "not_using";
 const local=snapshot.contexts.find(x=>x.courseId===courseId&&x.topicId===topicId&&x.resourceId===book.id);
 if(local?.decision==="not_using"||local?.decision==="unreviewed")return local.decision;
 const shared=snapshot.resources.find(x=>x.resourceId===book.id)?.status;
 if(!shared)return "unreviewed";
 return local?.decision==="include"||book.uses.some(use=>!use.optional&&!use.chooseOne)?shared:"unreviewed";
}
export function confirmedBookGroups(grouped,snapshot) {
 const included=(books,courseId,topicId=null)=>books.filter(book=>!["unreviewed","not_using"].includes(bookDecision(snapshot,book,courseId,topicId)));
 const sections=grouped.sections.map(section=>{
  const courses=section.courses.map(group=>{
   const directBooks=included(group.directBooks,group.course.id);
   const topics=group.topics.map(topic=>({...topic,books:included(topic.books,group.course.id,topic.topic.id)})).filter(topic=>topic.books.length);
   return {...group,directBooks,topics,count:directBooks.length+topics.reduce((n,t)=>n+t.books.length,0)};
  }).filter(group=>group.count);
  return {...section,courses,count:courses.reduce((n,c)=>n+c.count,0)};
 }).filter(section=>section.count);
 const unique=new Set(sections.flatMap(s=>s.courses.flatMap(c=>[...c.directBooks,...c.topics.flatMap(t=>t.books)].map(b=>b.id))));
 return {sections,appearances:sections.reduce((n,s)=>n+s.count,0),distinctResources:unique.size};
}
