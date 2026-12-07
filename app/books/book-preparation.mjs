export const formatLabels=Object.freeze({physical:"Physical Book",ebook:"Ebook",audio:"Audiobook",pdf:"PDF",unspecified:"Unspecified"});
export const methodLabels=Object.freeze({undecided:"Undecided",have:"Have",purchase:"Purchase",borrow:"Borrow",free:"Free access"});
export const taskProgress=Object.freeze({purchase:["pending","ordered","received"],request:["pending","requested","received"],save:["pending","saved"],print:["pending","printed"]});
export const progressLabels=Object.freeze({pending:"Not Ready",ordered:"Ordered",requested:"Requested",received:"Received",saved:"Saved",printed:"Printed"});
export const taskLabels=Object.freeze({purchase:"Purchase",request:"Request",save:"Save",print:"Print"});
export function isPreparationReady(record){
 return Boolean(record&&(record.quickReady||(record.formats.length>0&&record.formats.every(f=>f.ready))));
}
export function taskComplete(task){return taskProgress[task.action]?.at(-1)===task.progress;}
export function preparationSummary(record){
 if(isPreparationReady(record))return "ready";
 if(!record)return "not-ready";
 const open=record.formats.filter(f=>!f.ready);
 const pending=open.flatMap(f=>f.tasks.filter(t=>!taskComplete(t)));
 if(pending.length===1&&open.length===1&&["ordered","requested"].includes(pending[0].progress))return pending[0].progress;
 if(!pending.length&&open.length===1&&open[0].tasks.some(t=>t.progress==="received"))return "received";
 return "not-ready";
}
// Server owns persistence; this projection only provides immediate feedback.
export function applyPreparation(records,resourceId,command){
 const previous=records.find(r=>r.resourceId===resourceId)??{resourceId,quickReady:false,revision:0,formats:[]};
 let formats=previous.formats;
 if(command.action==="add_format"||command.action==="add_default"){
  if(formats.some(f=>f.id===command.formatId))return records;
  formats=[...formats,{id:command.formatId,format:command.action==="add_default"?"physical":command.format,method:command.action==="add_default"?"purchase":"undecided",ready:false,quantity:null,tasks:command.action==="add_default"?[{action:"purchase",progress:"pending"}]:[]}];
 }else if(command.action==="resource_ready"){
  formats=formats.map(f=>({...f,ready:command.ready}));
 }else{
  if(!formats.some(f=>f.id===command.formatId))return records;
  if(command.action==="remove_format")formats=formats.filter(f=>f.id!==command.formatId);
  else formats=formats.map(f=>{
   if(f.id!==command.formatId)return f;
   if(command.action==="set_format")return {...f,format:command.format,ready:false};
   if(command.action==="replace_task"){
    const task=command.method==="borrow"?"request":Object.hasOwn(taskProgress,command.method)?command.method:null;
    const method=command.method==="borrow"?"borrow":command.method==="purchase"?"purchase":command.method==="request"?"undecided":command.method==="save"||command.method==="print"?(command.previousTask==="purchase"||(command.previousTask==="request"&&f.method==="borrow")?"undecided":f.method):command.method;
    const tasks=f.tasks.filter(t=>t.action!==command.previousTask||t.action===task);
    if(task&&!tasks.some(t=>t.action===task))tasks.push({action:task,progress:"pending"});
    return {...f,method,tasks,ready:false};
   }
   if(command.action==="set_method")return {...f,method:command.method,ready:false};
   if(command.action==="format_ready")return {...f,ready:command.ready};
   if(command.action==="set_task")return {...f,ready:false,tasks:[...f.tasks.filter(t=>t.action!==command.task),{action:command.task,progress:command.progress}]};
   if(command.action==="remove_task")return {...f,ready:false,tasks:f.tasks.filter(t=>t.action!==command.task)};
   return f;
  });
 }
 return [...records.filter(r=>r.resourceId!==resourceId),{...previous,formats,quickReady:command.action==="resource_ready"&&command.ready===true,revision:previous.revision+1}];
}
export function validPreparationSnapshot(value){
 const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
 const own=(obj,key)=>typeof key==="string"&&Object.hasOwn(obj,key);
 return Array.isArray(value)&&value.every(r=>object(r)&&typeof r.resourceId==="string"&&typeof r.quickReady==="boolean"&&Number.isSafeInteger(r.revision)&&r.revision>=0&&Array.isArray(r.formats)&&r.formats.every(f=>object(f)&&typeof f.id==="string"&&own(formatLabels,f.format)&&own(methodLabels,f.method)&&typeof f.ready==="boolean"&&(f.quantity===null||(Number.isInteger(f.quantity)&&f.quantity>=1&&f.quantity<=999))&&Array.isArray(f.tasks)&&f.tasks.every(t=>object(t)&&own(taskProgress,t.action)&&taskProgress[t.action].includes(t.progress))));
}
