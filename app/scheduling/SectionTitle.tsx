"use client";
import {useEffect,useId,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {ChevronDown} from "lucide-react";
import type {DailyTotalPreference} from "./DailyTotal";

export function SectionTitle({title,sectionId,preference,onEdit,startControl}:{title:string;sectionId:string;preference:DailyTotalPreference;onEdit?:(anchor:HTMLButtonElement)=>void;startControl?:ReactNode}){
 const [position,setPosition]=useState<{left:number;top:number}|null>(null);
 const trigger=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null),panelId=useId();
 const visible=!preference.excluded.includes(sectionId);
 function close(restore=false){setPosition(null);if(restore)trigger.current?.focus({preventScroll:true});}
 useEffect(()=>{
  if(!position)return;
  panel.current?.querySelector<HTMLInputElement>("input")?.focus({preventScroll:true});
  const outside=(e:PointerEvent)=>{if(!panel.current?.contains(e.target as Node)&&!trigger.current?.contains(e.target as Node))close();};
  const escape=(e:KeyboardEvent)=>{if(e.key==="Escape"){e.stopPropagation();close(true);}};
  const moved=(e:Event)=>{if(!panel.current?.contains(e.target as Node))close();};
  document.addEventListener("pointerdown",outside);document.addEventListener("keydown",escape,true);window.addEventListener("resize",moved);window.addEventListener("scroll",moved,true);
  return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape,true);window.removeEventListener("resize",moved);window.removeEventListener("scroll",moved,true);};
 },[position]);
 return <><button ref={trigger} type="button" className="sc-section-title-trigger" title={title+" section options"} aria-label={title+" section options"} aria-expanded={!!position} aria-controls={position?panelId:undefined} onClick={()=>{if(position){close();return;}const r=trigger.current!.getBoundingClientRect();setPosition({left:Math.max(8,Math.min(r.left,window.innerWidth-268)),top:Math.min(r.bottom+5,Math.max(8,window.innerHeight-180))});}}><span>{title}</span><ChevronDown size={12} aria-hidden="true"/></button>
 {position&&createPortal(<div ref={panel} id={panelId} role="dialog" aria-label={title+" section options"} className="sc-daily-total-popover sc-section-options" style={position}><strong>{title}</strong><label><input type="checkbox" checked={visible} onChange={e=>preference.change(sectionId,e.target.checked)}/><span>Show section totals</span></label>{startControl&&<div className="sc-section-start-option"><span>Start time target</span>{startControl}</div>}{onEdit&&<button type="button" className="sc-section-rename" onClick={()=>{const anchor=trigger.current;close();if(anchor)onEdit(anchor);}}>Edit section title</button>}<button type="button" onClick={()=>close(true)}>Done</button></div>,document.body)}</>;
}
