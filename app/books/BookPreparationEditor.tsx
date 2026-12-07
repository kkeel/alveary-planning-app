"use client";
import {useId,useRef,useState} from "react";
import {BookOpen,Tablet,Headphones,FileText,Book,Plus,Check,X} from "lucide-react";
import FloatingChoiceMenu from "../components/FloatingChoiceMenu";
import {formatLabels,taskLabels,taskProgress,progressLabels,preparationSummary,isPreparationReady,type BookPreparation,type BookFormat,type PreparationAction,type PreparationCommand,type PreparationProgress} from "./book-preparation.mjs";
const formatIcons={physical:BookOpen,ebook:Tablet,audio:Headphones,pdf:FileText,unspecified:Book};
const formats=Object.keys(formatLabels) as BookFormat[];
const actions=Object.keys(taskLabels) as PreparationAction[];
const readinessLabels={ready:"Ready","not-ready":"Not Ready",ordered:"Ordered",requested:"Requested",received:"Received"};
const shortFormat={...formatLabels,physical:"Physical"};
const label=(p:string)=>p==="pending"?"Needed":p==="ready"?"Ready":progressLabels[p as PreparationProgress];
type Props={record:BookPreparation|undefined;title:string;onChange:(command:PreparationCommand)=>void;onAdd:()=>void};
export function BookPreparationLines({record,title,onChange,onAdd}:Props){
 if(!record?.formats.length)return null;
 return <div className="bk-prep-lines" aria-label={"Preparation for "+title}>
 {record.formats.map(f=>{
 const Icon=formatIcons[f.format];
 const tasks=f.tasks.length?f.tasks:[{action:null,progress:"pending" as const}];
 return <div className="bk-prep-inline-format" key={f.id}>
 {tasks.map((t,i)=>{
 const method=t.action==="request"&&f.method==="borrow"?"borrow":t.action??f.method;
 const status=f.ready?"ready":t.progress;
 const choices=t.action?taskProgress[t.action]:["pending"] as PreparationProgress[];
 return <div className="bk-prep-inline-row" key={t.action??"method"}>
 <span className="bk-prep-inline-field"><Icon size={12} aria-hidden="true"/><select aria-label={title+": format"} value={f.format} onChange={e=>onChange({action:"set_format",formatId:f.id,format:e.target.value as BookFormat})}>{formats.map(v=><option key={v} value={v}>{shortFormat[v]}</option>)}</select></span>
 <span className="bk-prep-inline-field"><select aria-label={title+": preparation"} value={method} onChange={e=>onChange({action:"replace_task",formatId:f.id,previousTask:t.action,method:e.target.value as "purchase"|"borrow"|"request"|"save"|"print"|"have"|"free"|"undecided"})}>{["purchase","borrow","request","save","print","have","free","undecided"].map(v=><option key={v} value={v}>{({borrow:"Borrow",have:"Have",free:"Free access",undecided:"Undecided"} as Record<string,string>)[v]??taskLabels[v as PreparationAction]}</option>)}</select></span>
 <select className="bk-prep-inline-status" data-prep-progress={status} aria-label={title+": readiness"} value={status} onChange={e=>{const v=e.target.value;if(v==="ready"||!t.action)onChange({action:"format_ready",formatId:f.id,ready:v==="ready"});else onChange({action:"set_task",formatId:f.id,task:t.action,progress:v as PreparationProgress});}}>{[...choices,"ready"].map(v=><option key={v} value={v}>{label(v)}</option>)}</select>
 <button type="button" className="bk-prep-inline-small" aria-label="Remove preparation line" title="Remove preparation line" onClick={()=>{if(window.confirm("Remove this preparation line?"))onChange(t.action&&f.tasks.length>1?{action:"remove_task",formatId:f.id,task:t.action}:{action:"remove_format",formatId:f.id});}}><X size={11}/></button>
 </div>;
 })}
 {f.tasks.length>0&&f.tasks.length<actions.length&&<button type="button" className="bk-prep-inline-small bk-prep-extra-task" title="Add preparation to this format" aria-label="Add preparation to this format" onClick={()=>{const task=actions.find(a=>!f.tasks.some(t=>t.action===a));if(task)onChange({action:"set_task",formatId:f.id,task,progress:"pending"});}}><Plus size={11}/></button>}
 </div>;
 })}
 <button type="button" className="bk-prep-inline-small bk-prep-inline-add" title="Add format" aria-label="Add another preparation format" onClick={onAdd}><Plus size={12}/></button>
 </div>;
}
export default function BookPreparationEditor({record,title,onChange,onAdd}:Props){
 const [open,setOpen]=useState(false);
 const id=useId(),triggerRef=useRef<HTMLButtonElement>(null);
 const state=preparationSummary(record),ready=isPreparationReady(record);
 return <div className="bk-prep-control" onClick={e=>e.stopPropagation()}>
 <button type="button" ref={triggerRef} className="planning-icon-control bk-prep-trigger" data-prep-progress={state} aria-expanded={open} aria-controls={id} aria-label={title+": "+readinessLabels[state]+". Prepare resource"} title={readinessLabels[state]} onClick={()=>setOpen(v=>!v)}>
 <img src={"/status-icons/status-"+state+".svg"} alt="" aria-hidden="true"/>
 </button>
 <FloatingChoiceMenu open={open} triggerRef={triggerRef} onDismiss={()=>setOpen(false)} id={id} label={"Preparation for "+title} className="bk-prep-popover">
 <button type="button" className="priority-option" onClick={()=>{onChange({action:"resource_ready",ready:!ready});setOpen(false);}}><Check size={15}/><span>{ready?"Not Ready":"Ready"}</span></button>
 <button type="button" className="priority-option" onClick={()=>{onAdd();setOpen(false);}}><Plus size={15}/><span>Prep</span></button>
 </FloatingChoiceMenu>
 </div>;
}
