export function normalizeBookTerm(value){
 return ["all","1","2","3","new1","new2","new3"].includes(value)?value:"all";
}
export function bookTermLabel(value){
 return value==="all"?"All terms":value.startsWith("new")?"New for Term "+value.slice(-1):"Used in Term "+value;
}
export function firstBookTerm(book){
 return [1,2,3].find(n=>book.uses.some(use=>Boolean(use["term"+n])))??null;
}
// Compute before search/grade/subject filters; household acquisition must not
// restart when a later curricular use becomes the only visible appearance.
export function firstBookTerms(grouped,eligible=()=>true){
 const first=new Map();
 for(const section of grouped.sections)for(const group of section.courses){
  const contexts=[{topicId:null,books:group.directBooks},
    ...group.topics.map(topic=>({topicId:topic.topic.id,books:topic.books}))];
  for(const context of contexts)for(const book of context.books){
   if(!eligible(book,group.course.id,context.topicId))continue;
   const term=firstBookTerm(book);
   if(term!==null)first.set(book.id,Math.min(first.get(book.id)??term,term));
  }
 }
 return first;
}
