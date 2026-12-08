import {formatStatus} from "./book-preparation.mjs";
import {preparationMatches} from "./book-personal-filters.mjs";
export function ledgerOverviewItems(books,records,filters,firstTerms=new Map()){
 const byId=new Map(records.map(r=>[r.resourceId,r]));
 return [...new Map(books.map(b=>[b.id,b])).values()].flatMap(book=>{
  const r=byId.get(book.id);
  if(!r?.formats.length)return preparationMatches(r,filters)?[{resourceId:book.id,formatId:null,status:r?.quickReady?"ready":"unset",method:null,estimate:null,term:firstTerms.get(book.id)??null,financial:null}]:[];
  return r.formats.filter(f=>preparationMatches({...r,formats:[f]},filters)).map(f=>({resourceId:book.id,formatId:f.id,status:formatStatus(f),method:f.tasks[0]?.action==="request"?"borrow":f.tasks[0]?.action??f.method,estimate:f.unitPriceCents==null?null:(f.quantity??1)*f.unitPriceCents,progress:f.tasks[0]?.progress??"pending",term:firstTerms.get(book.id)??null,financial:(f.tasks[0]?.action==="purchase"||(!f.tasks[0]&&f.method==="purchase"))?((f.paid??["ordered","received"].includes(f.tasks[0]?.progress))?"spent":f.tasks[0]?.progress==="in-cart"?"cart":"remaining"):null}));
 });
}
export function ledgerQuickMatch(item,key){
 switch(key){
 case "all":return true;
 case "ready":return item.status==="ready";
 case "progress":return ["ordered","backordered","requested","received","saved","printed","in-cart"].includes(item.status);
 case "attention":return ["unset","not-ready","unavailable"].includes(item.status);
 case "planning":return item.status==="unset";
 case "purchase":case "print":case "save":case "borrow":return item.method===key&&item.status==="not-ready";
 case "ordered":return item.progress==="ordered"||item.progress==="backordered"||item.progress==="received";
 case "requested":case "received":case "backordered":case "saved":case "printed":case "unavailable":return item.status===key;
 case "order-pending":return item.status==="ordered";
 case "spent":case "cart":case "remaining":return item.financial===key;
 case "in-cart":return item.status==="in-cart";
 case "priced":return item.estimate!==null;
 case "unpriced":return item.financial!=null&&item.estimate===null;
 default:return false;
 }
}
export function filterLedgerGroups(grouped,ids){
 const sections=grouped.sections.map(s=>{const courses=s.courses.map(c=>{const directBooks=c.directBooks.filter(b=>ids.has(b.id));const topics=c.topics.map(t=>({...t,books:t.books.filter(b=>ids.has(b.id))})).filter(t=>t.books.length);return {...c,directBooks,topics,count:directBooks.length+topics.reduce((n,t)=>n+t.books.length,0)};}).filter(c=>c.count);return {...s,courses,count:courses.reduce((n,c)=>n+c.count,0)};}).filter(s=>s.count);
 return {sections,appearances:sections.reduce((n,s)=>n+s.count,0),distinctResources:ids.size};
}

export function budgetTotals(items){const totals={spent:0,cart:0,remaining:0,unpriced:0,total:0};for(const item of items){if(!item.financial)continue;if(item.estimate===null){totals.unpriced++;continue;}totals[item.financial]+=item.estimate;totals.total+=item.estimate;}return totals;}

/** Server purchase projection classifies active and historical acquisition lines.
 * Keep existing personal filters on active rows. Historical rows without a
 * visible context are included only in the unfiltered annual budget.
 * Never use this projection for readiness or preparation counts. */
export function schoolBudgetItems(items, purchaseLines, includeHistorical=false){
 if(!purchaseLines)return items;
 const key=i=>i.resourceId+":"+i.formatId;
 const byKey=new Map(purchaseLines.map(p=>[key(p),p]));
 const visible=new Set(items.map(key));
 const result=items.flatMap(i=>{
  if(!i.financial)return [i];
  const p=byKey.get(key(i));
  if(!p||p.purpose!=="school")return [];
  // Use current optimistic price/status for visible lines. Purpose is server-confirmed.
  return [{...i,term:p.term}];
 });
 if(includeHistorical)for(const p of purchaseLines){
  if(p.purpose!=="school"||p.financial!=="spent"||visible.has(key(p)))continue;
  result.push({resourceId:p.resourceId,formatId:p.formatId,status:"received",method:"purchase",estimate:p.estimate,term:p.term,financial:"spent"});
 }
 return result;
}
