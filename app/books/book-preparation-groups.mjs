import {formatStatus} from "./book-preparation.mjs";
import {normalizeBookFilters,preparationMatches} from "./book-personal-filters.mjs";
const methods=[["purchase","Purchase"],["borrow","Borrow"],["save","Save"],["print","Print"],["have","Already Have"],["free","Free Access"],["unset","Still Planning"]];
const statuses=[["unset","Still Planning"],["not-ready","Needed"],["in-cart","In Cart"],["ordered","Ordered"],["backordered","Backordered"],["requested","Requested"],["received","Received"],["saved","Saved"],["printed","Printed"],["unavailable","Unavailable"],["ready","Ready"]];
export function preparationBookGroups(books,records,filters={},mode="preparation"){
 const f=normalizeBookFilters(filters);
 const byId=new Map(records.map(record=>[record.resourceId,record]));
 const groups=new Map((mode==="status"?statuses:methods).map(([id,label])=>[id,{id,label,books:[],formatIds:new Map()}]));
 for(const book of books){
  const record=byId.get(book.id);
  const keys=new Map();
  if(!record?.formats.length){
   if(preparationMatches(record,f))keys.set(mode==="status"&&record?.quickReady?"ready":"unset",[]);
  }else for(const line of record.formats){
   const action=line.tasks[0]?.action;
   const method=action==="request"?"borrow":action??line.method;
   const status=formatStatus(line);
   if(f.formats.length&&!f.formats.includes(line.format)||f.methods.length&&!f.methods.includes(method)||f.readiness.length&&!f.readiness.includes(status))continue;
   const key=mode==="status"?status:groups.has(method)?method:"unset";
   if(!keys.has(key))keys.set(key,[]);
   keys.get(key).push(line.id);
  }
  for(const [key,ids] of keys){const group=groups.get(key);group.books.push(book);group.formatIds.set(book.id,ids);}
 }
 return [...groups.values()].filter(group=>group.books.length);
}
