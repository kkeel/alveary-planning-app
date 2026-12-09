export const formatLabels=Object.freeze({physical:"Physical Book",ebook:"Ebook",audio:"Audiobook",pdf:"PDF",unspecified:"Unspecified"});
export const methodLabels=Object.freeze({undecided:"Undecided",have:"Have",purchase:"Purchase",borrow:"Borrow",free:"Free access"});
export const taskProgress=Object.freeze({purchase:["pending","in-cart","ordered","backordered","received","unavailable"],request:["pending","requested","received","unavailable"],save:["pending","saved","unavailable"],print:["pending","printed"],free:["pending","unavailable"]});
export const progressLabels=Object.freeze({pending:"Not Ready","in-cart":"In Cart",ordered:"Ordered",requested:"Requested",received:"Received",saved:"Saved",printed:"Printed",backordered:"Backordered",unavailable:"Unavailable"});
export const taskLabels=Object.freeze({purchase:"Purchase",request:"Request",save:"Save",print:"Print",free:"Free access"});
export function isPreparationReady(record){
 return Boolean(record&&(record.quickReady||(record.formats.length>0&&record.formats.every(f=>f.ready))));
}
export const statusColors=Object.freeze({"not-ready":"#a0a6be","in-cart":"#adb58f",ordered:"#d1b358",backordered:"#d1b358",requested:"#c07669",received:"#7F3A82",saved:"#7F3A82",printed:"#7F3A82",complete:"#7F3A82",ready:"#6db4b2",unavailable:"#b75d55",waiting:"#d1b358"});
export const statusLabels=Object.freeze({unset:"Preparation not specified","not-ready":"Not Ready","in-cart":"In Cart",ordered:"Ordered",backordered:"Backordered",requested:"Requested",received:"Received",saved:"Saved",printed:"Printed",complete:"Preparation Complete",ready:"Ready",unavailable:"Unavailable",waiting:"Waiting for purchase",mixed:"Mixed Preparation"});
const order=["not-ready","in-cart","ordered","backordered","requested","received","saved","printed","ready","unavailable"];
export function taskComplete(task){return ["received","saved","printed"].includes(task.progress)&&taskProgress[task.action]?.includes(task.progress);}
export function formatStatus(f){return f.ready?"ready":!f.tasks[0]||f.tasks[0].progress==="pending"?"not-ready":f.tasks[0].progress;}
export function preparationDetails(record){
 const formats=record?.formats??[];
 const counts=order.map(status=>({status,count:formats.filter(f=>formatStatus(f)===status).length})).filter(x=>x.count);
 const colors=[...new Set(counts.map(x=>statusColors[x.status]))];
 const readyCount=formats.filter(f=>f.ready).length;
 const state=isPreparationReady(record)?"ready":!formats.length?"unset":counts.length===1?counts[0].status:colors.length===1?(colors[0]===statusColors.received?"complete":"waiting"):"mixed";
 return {state,counts,colors,readyCount,total:formats.length};
}
export function preparationSummary(record){return preparationDetails(record).state;}
// Server owns persistence; this projection only provides immediate feedback.
export function applyPreparation(records,resourceId,command){
 const previous=records.find(r=>r.resourceId===resourceId)??{resourceId,quickReady:false,revision:0,formats:[]};
 let formats=previous.formats;
 if(command.action==="ensure_smart"||command.action==="add_smart"){
  if(command.action==="ensure_smart"&&(formats.length||previous.quickReady))return records;
  if(formats.some(f=>f.id===command.formatId))return records;
  const task=command.method==="borrow"?"request":command.method==="have"?null:command.method;
  const method=command.method==="save"||command.method==="print"?"undecided":command.method;
  formats=[...formats,{id:command.formatId,format:command.format,method,ready:false,quantity:null,tasks:task?[{action:task,progress:"pending"}]:[]}];
 }else if(command.action==="add_format"||command.action==="add_default"){
  if(formats.some(f=>f.id===command.formatId))return records;
  formats=[...formats,{id:command.formatId,format:command.action==="add_default"?"physical":command.format,method:command.action==="add_default"?"purchase":"undecided",ready:false,quantity:null,tasks:command.action==="add_default"?[{action:"purchase",progress:"pending"}]:[]}];
 }else if(command.action==="resource_ready"){
  formats=formats.map(f=>({...f,ready:command.ready}));
 }else{
  if(!formats.some(f=>f.id===command.formatId))return records;
  if(command.action==="remove_format")formats=formats.filter(f=>f.id!==command.formatId);
  else formats=formats.map(f=>{
   if(f.id!==command.formatId)return f;
   if(command.action==="set_paid")return {...f,paid:command.paid};
   if(command.action==="set_cost")return {...f,quantity:command.quantity,unitPriceCents:command.unitPriceCents};
   if(command.action==="set_format")return {...f,format:command.format,ready:false};
   if(command.action==="replace_task"){
    const task=command.method==="borrow"?"request":Object.hasOwn(taskProgress,command.method)?command.method:null;
    const method=command.method==="borrow"?"borrow":command.method==="purchase"?"purchase":command.method==="request"?"undecided":command.method==="save"||command.method==="print"?(command.previousTask==="purchase"||(command.previousTask==="request"&&f.method==="borrow")?"undecided":f.method):command.method;
    const tasks=f.tasks.filter(t=>t.action!==command.previousTask||t.action===task);
    if(task&&!tasks.some(t=>t.action===task))tasks.push({action:task,progress:"pending"});
    return {...f,method,tasks,ready:false,paid:task==="purchase"&&command.previousTask==="purchase"?f.paid:false};
   }
   if(command.action==="set_method")return {...f,method:command.method,ready:false,paid:command.method==="purchase"?f.paid:false};
   if(command.action==="format_ready")return {...f,ready:command.ready};
   if(command.action==="set_task")return f.tasks.some(t=>t.action!==command.task)?f:{...f,ready:false,tasks:[{action:command.task,progress:command.progress}],paid:command.task==="purchase"?(["ordered","received"].includes(command.progress)?true:["pending","in-cart"].includes(command.progress)?false:f.paid??false):false};
   if(command.action==="remove_task")return {...f,ready:false,paid:command.task==="purchase"?false:f.paid,tasks:f.tasks.filter(t=>t.action!==command.task)};
   return f;
  });
 }
 return [...records.filter(r=>r.resourceId!==resourceId),{...previous,formats,quickReady:command.action==="set_cost"||command.action==="set_paid"?previous.quickReady:command.action==="resource_ready"&&command.ready===true,revision:previous.revision+1}];
}
export function validPreparationSnapshot(value){
 const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
 const own=(obj,key)=>typeof key==="string"&&Object.hasOwn(obj,key);
 return Array.isArray(value)&&value.every(r=>object(r)&&typeof r.resourceId==="string"&&typeof r.quickReady==="boolean"&&Number.isSafeInteger(r.revision)&&r.revision>=0&&Array.isArray(r.formats)&&r.formats.every(f=>object(f)&&typeof f.id==="string"&&own(formatLabels,f.format)&&own(methodLabels,f.method)&&typeof f.ready==="boolean"&&(f.quantity===null||(Number.isInteger(f.quantity)&&f.quantity>=1&&f.quantity<=999))&&(f.unitPriceCents===undefined||f.unitPriceCents===null||(Number.isSafeInteger(f.unitPriceCents)&&f.unitPriceCents>=0&&f.unitPriceCents<=99999999))&&(f.paid===undefined||typeof f.paid==="boolean")&&Array.isArray(f.tasks)&&f.tasks.every(t=>object(t)&&own(taskProgress,t.action)&&taskProgress[t.action].includes(t.progress))));
}

/** A single unfinished acquisition can follow an explicit status change.
 * Paid/received purchases keep their acquisition history. */
export function syncPreparationStatus(records,resourceId,previous,status,defaultMethod="purchase"){
 if(previous===status||!["need","have","borrow"].includes(status))return records;
 const r=records.find(x=>x.resourceId===resourceId);
 if(!r||r.formats.length>1)return records;
 if(!r.formats.length)return r.quickReady?records.map(x=>x===r?{...x,quickReady:false,revision:x.revision+1}:x):records;
 const f=r.formats[0],t=f.tasks[0];
 if(f.paid||(t?.action==="purchase"&&["ordered","received","backordered"].includes(t.progress)))return records;
 const method=status==="have"?"have":status==="borrow"?"borrow":defaultMethod;
 const task=method==="borrow"?"request":method==="have"?null:method;
 return records.map(x=>x===r?{...x,quickReady:false,revision:x.revision+1,formats:[{...f,method:method==="save"||method==="print"?"undecided":method,ready:false,tasks:task?[{action:task,progress:"pending"}]:[]}]}:x);
}
export function acquiredBookStatus(record,status){
 if(!record||!["use","need","have","borrow"].includes(status)||!record.formats.length&&!record.quickReady)return status;
 if(!record.quickReady&&!record.formats.every(f=>f.ready||f.tasks.some(taskComplete)))return status;
 return status==="borrow"||record.formats.some(f=>f.method==="borrow"||f.tasks.some(t=>t.action==="request"))?"borrow":"have";
}
