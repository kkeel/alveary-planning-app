"use client";
import {useEffect,useRef,useState,type CSSProperties,type FormEvent,type ReactNode,type RefObject} from "react";
import {createPortal} from "react-dom";
import {ChevronDown} from "lucide-react";
import type {DailyTotalPreference,SectionTimeDisplay,SectionTimeDisplayPreference} from "./DailyTotal";

export function SectionsDialog({dialogRef,onClose,onSubmit,children,footer,displayOnly=false}:{dialogRef?:RefObject<HTMLFormElement|null>;onClose:()=>void;onSubmit:(e:FormEvent<HTMLFormElement>)=>void;children:ReactNode;footer:ReactNode;displayOnly?:boolean}){
 return createPortal(<div className="sc-modal-shade sc-page sc-block-editor-shade" onClick={e=>{e.stopPropagation();onClose();}}><form ref={dialogRef} role="dialog" aria-modal="true" aria-label="Sections" className={"sc-picker sc-block-plan-editor"+(displayOnly?" sc-display-sections-editor":"")} onClick={e=>e.stopPropagation()} onSubmit={onSubmit} onKeyDown={e=>{
  if(e.key==="Escape"){e.preventDefault();e.stopPropagation();onClose();}
  if(e.key==="Tab"){const controls=e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled),input:not(:disabled),select:not(:disabled)");const first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
 }}>
  <div className="sc-view-heading"><h2>Sections</h2><button type="button" aria-label="Close sections" onClick={onClose}>×</button></div>
  <div className="sc-block-plan-content">{children}</div><div className="sc-block-plan-footer">{footer}</div>
 </form></div>,document.body);
}
export function SectionTotalsField({visible,onChange}:{visible:boolean;onChange:(visible:boolean)=>void}){
 return <fieldset className="sc-section-display-field"><legend>Time display</legend><label><input type="checkbox" checked={visible} onChange={e=>onChange(e.target.checked)}/> Show section totals</label></fieldset>;
}
export function SectionTimeDisplayField({value,onChange,allowBoth=false}:{value:SectionTimeDisplay;onChange:(value:SectionTimeDisplay)=>void;allowBoth?:boolean}){
 return <label className="sc-section-time-display">Time display<select value={value==="both"&&!allowBoth?"totals":value} title={value==="both"&&!allowBoth?"Both in Blocks; section totals in Timetable":undefined} onChange={e=>onChange(e.target.value as SectionTimeDisplay)}><option value="totals">Section totals</option><option value="start">Target start</option>{allowBoth&&<option value="both">Both</option>}<option value="none">None</option></select></label>;
}
export type DisplaySection={id:string;title:string;color?:string;startControl?:ReactNode};
export function SectionTitle({title,sectionId,preference,onEdit,startControl,options,notice}:{title:string;sectionId:string;preference:DailyTotalPreference|SectionTimeDisplayPreference;onEdit?:(anchor:HTMLButtonElement)=>void;startControl?:ReactNode;options?:readonly DisplaySection[];notice?:string}){
 const [expanded,setExpanded]=useState<string|null>(null),[open,setOpen]=useState(false);
 const trigger=useRef<HTMLButtonElement>(null),dialog=useRef<HTMLFormElement>(null);
 const entries=options??[{id:sectionId,title,startControl}];
 useEffect(()=>{if(open)dialog.current?.querySelector<HTMLInputElement>("input")?.focus({preventScroll:true});},[open]);
 function close(){setOpen(false);requestAnimationFrame(()=>trigger.current?.focus({preventScroll:true}));}
 return <><button ref={trigger} type="button" className="sc-section-title-trigger" title={title+" section options"} aria-label={"Edit "+title+" section options"} aria-haspopup="dialog" onClick={()=>{if(onEdit&&trigger.current){onEdit(trigger.current);return;}setExpanded(sectionId);setOpen(true);}}><span>{title}</span><ChevronDown size={12} aria-hidden="true"/></button>
 {open&&<SectionsDialog displayOnly dialogRef={dialog} onClose={close} onSubmit={e=>{e.preventDefault();close();}} footer={<>{notice&&<p role="alert" className="sc-block-plan-error">{notice}</p>}<div className="sc-block-editor-actions"><button type="submit">Done</button></div></>}>
  <div className="sc-block-plan-rows">{entries.map(entry=><div key={entry.id} className={"sc-block-plan-row"+(expanded===entry.id?" is-expanded":"")} style={{"--sc-block-color":entry.color??"var(--sage)"} as CSSProperties}>
   <button type="button" className="sc-block-plan-summary sc-display-section-summary" aria-expanded={expanded===entry.id} onClick={()=>setExpanded(expanded===entry.id?null:entry.id)}><span className="sc-block-plan-summary-name"><strong>{entry.title}</strong></span><ChevronDown size={16} aria-hidden="true"/></button>
   {expanded===entry.id&&<div className="sc-block-plan-fields"><div className="sc-block-plan-details">{entry.startControl&&<fieldset><legend>Target start</legend>{entry.startControl}</fieldset>}{entry.startControl&&"setDisplay" in preference?<SectionTimeDisplayField value={preference.display(entry.id)} onChange={value=>preference.setDisplay(entry.id,value)}/>:<SectionTotalsField visible={!preference.excluded.includes(entry.id)} onChange={visible=>preference.change(entry.id,visible)}/>}</div></div>}
  </div>)}</div>
 </SectionsDialog>}</>;
}
