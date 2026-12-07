import {formatStatus} from "./book-preparation.mjs";
import {normalizeBookFilters,preparationMatches} from "./book-personal-filters.mjs";
const sections=[["purchase","Purchase"],["borrow","Borrow"],["save","Save"],["print","Print"],["have","Already Have"],["free","Free Access"],["unset","Preparation Not Specified"],["ready","Ready"]];
export function preparationBookGroups(books,records,filters={}){
 const f=normalizeBookFilters(filters);
 const byId=new Map(records.map(record=>[record.resourceId,record]));
 const groups=new Map(sections.map(([id,label])=>[id,{id,label,books:[]}]));
 for(const book of books){
  const record=byId.get(book.id);
  const keys=new Set();
  if(!record?.formats.length){
   if(preparationMatches(record,f))keys.add(record?.quickReady?"ready":"unset");
  }else for(const line of record.formats){
   const action=line.tasks[0]?.action;
   const method=action==="request"?"borrow":action??line.method;
   if(f.formats.length&&!f.formats.includes(line.format)||f.methods.length&&!f.methods.includes(method)||f.readiness.length&&!f.readiness.includes(formatStatus(line)))continue;
   keys.add(line.ready||record.quickReady?"ready":groups.has(method)?method:"unset");
  }
  for(const key of keys)groups.get(key).books.push(book);
 }
 return [...groups.values()].filter(group=>group.books.length);
}
