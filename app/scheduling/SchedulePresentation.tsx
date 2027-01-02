"use client";
// Shared, presentational schedule primitives. No persistence or family state.
import {useEffect,useRef,useState,type ReactNode,type RefObject,type MouseEventHandler} from "react";
import {Sun,Sunset,ArrowLeftRight,PaintBucket} from "lucide-react";
import Link from "next/link";
import {scheduleCounterpartHref,scheduleAppearances,readScheduleAppearance,writeScheduleAppearance,type ScheduleAppearance,type DigitalScheduleAppearance} from "./view-preferences.mjs";
import type {Guidance} from "./organization.mjs";
import type {SchedulePeriodFilter} from "./DailyBoard";
/** Link the matching read-only and editable views without transferring schedule data. */
export function ScheduleCounterpartLink({view,destination,beforeNavigate}:{view:View;destination:"samples"|"builder";beforeNavigate?:()=>boolean}){
 const label=destination==="samples"?"View Samples":"Schedule Builder";
 return <Link className="sc-counterpart-link" href={scheduleCounterpartHref(view,destination)} onClick={e=>{if(beforeNavigate&&!beforeNavigate())e.preventDefault();}}><ArrowLeftRight size={15} aria-hidden="true"/>{label}</Link>;
}
const appearanceLabels:Record<ScheduleAppearance,string>={full:"Color Fill",accent:"Color Accent",mono:"Black & White"};
export function ScheduleAppearanceSelect({value,onChange}:{value:ScheduleAppearance;onChange:(value:ScheduleAppearance)=>void}){
 return <select className="sc-appearance-select" aria-label="Schedule appearance" title="Schedule appearance" value={value} onChange={e=>onChange(e.target.value as ScheduleAppearance)}>{scheduleAppearances.map(mode=><option key={mode} value={mode}>{appearanceLabels[mode]}</option>)}</select>;
}
/** Show the current treatment and switch to the other in one click. */
export function ScheduleAppearanceToggle({value,onChange}:{value:DigitalScheduleAppearance;onChange:(value:DigitalScheduleAppearance)=>void}){
 const filled=value==="full";
 return <button type="button" className="sc-appearance-toggle" aria-label="Color Fill" aria-pressed={filled}
  title={filled?"Color Fill · Switch to Color Accent":"Color Accent · Switch to Color Fill"}
  onClick={()=>onChange(filled?"accent":"full")}>
  {filled?<PaintBucket size={18} strokeWidth={1.7} aria-hidden="true" focusable="false"/>:<svg width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">
   <rect x="2.75" y="3.75" width="14.5" height="12.5" rx="1.25" stroke="currentColor" strokeWidth="1.2"/>
   <path d="M4 5v10" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/>
   <path d="M7.5 8h6M7.5 11.5h4" stroke="currentColor" strokeWidth="1" strokeLinecap="round"/>
  </svg>}
 </button>;
}
function appearanceStorage(){try{return window.localStorage;}catch{return null;}}
/** A display-only preference shared across navigation; no changes to the working draft. */
export function useScheduleAppearance(key:string|null){
 const [saved,setSaved]=useState<{key:string|null;value:DigitalScheduleAppearance}>({key,value:"full"});
 useEffect(()=>{setSaved({key,value:readScheduleAppearance(appearanceStorage(),key)});},[key]);
 const value=saved.key===key?saved.value:"full";
 const setValue=(next:DigitalScheduleAppearance)=>{setSaved({key,value:next});writeScheduleAppearance(appearanceStorage(),key,next);};
 return [value,setValue] as const;
}
/** Try the largest readable toolbar first, then compact only as much as its actual width requires. */
export function fitSchedulingToolbar(toolbar:HTMLDivElement){
 const available=toolbar.clientWidth;
 if(!available)return;
 const style=getComputedStyle(toolbar),gap=parseFloat(style.columnGap)||0;
 const width=available-(parseFloat(style.paddingLeft)||0)-(parseFloat(style.paddingRight)||0);
 const children=Array.from(toolbar.children).filter((child):child is HTMLElement=>child instanceof HTMLElement&&getComputedStyle(child).display!=="none");
 for(const fit of ["full","actions","compact"] as const){
  toolbar.dataset.fit=fit;
  const needed=children.reduce((sum,child)=>sum+child.getBoundingClientRect().width,0)+Math.max(0,children.length-1)*gap;
  if(needed<=width)break;
 }
}

/** Keep the checkboxes beside their lesson even when its title wraps. */
export function LoopActivityLine({children}:{children:ReactNode}){
 return <div className="sc-tile-top sc-loop-line">{children}</div>;
}

/** Collapse only the affected activity row; never rewrite the member's saved columns. */
export function ResponsiveActivityRow({children,className,enabled,wrapInsteadOfStack=false}:{children:ReactNode;className:string;enabled:boolean;wrapInsteadOfStack?:boolean}){
 const ref=useRef<HTMLDivElement>(null);
 const [stacked,setStacked]=useState(false);
 useEffect(()=>{
  const row=ref.current;if(!row||!enabled){setStacked(false);return;}
  let active=true;
  const measure=()=>{
   if(!active||!row.clientWidth)return;
   const columns=Array.from(row.children).filter((node):node is HTMLElement=>node instanceof HTMLElement&&node.classList.contains("sc-layout-column"));
   const gap=parseFloat(getComputedStyle(row).columnGap)||0;
   const track=Math.max(0,(row.clientWidth-5*gap)/6);
   const completionWidth=(column:HTMLElement)=>{
    let widest=0;
    for(const checks of column.querySelectorAll<HTMLElement>(".sc-loop-completion-activity .sc-loop-checks")){
     checks.classList.add("sc-loop-checks-measuring");
     widest=Math.max(widest,checks.getBoundingClientRect().width);
     checks.classList.remove("sc-loop-checks-measuring");
    }
    return Math.ceil(widest);
   };
   const setCompletionWidth=(column:HTMLElement,width:number)=>{
    if(width)column.style.setProperty("--sc-loop-check-width",width+"px");
    else column.style.removeProperty("--sc-loop-check-width");
   };
   const durationWidth=(column:HTMLElement)=>{
    let widest=0;
    for(const minutes of column.querySelectorAll<HTMLElement>(".sc-loop-line .sc-loop-minutes")){
     minutes.classList.add("sc-loop-minutes-measuring");
     widest=Math.max(widest,minutes.getBoundingClientRect().width);
     minutes.classList.remove("sc-loop-minutes-measuring");
    }
    return Math.ceil(widest);
   };
   const setDurationWidth=(column:HTMLElement,width:number)=>{
    if(width)column.style.setProperty("--sc-loop-minute-width",width+"px");
    else column.style.removeProperty("--sc-loop-minute-width");
   };
   const completionWidths=columns.map(completionWidth);
   const durationWidths=columns.map(durationWidth);
   columns.forEach((column,index)=>{
    setCompletionWidth(column,completionWidths[index]);
    setDurationWidth(column,durationWidths[index]);
   });
   const measureColumn=(column:HTMLElement)=>{
    const span=Number(column.style.getPropertyValue("--sc-layout-span"))||6;
    const available=track*span+gap*(span-1);
    let widest=0,needsStack=false;
    for(const line of column.querySelectorAll<HTMLElement>(".sc-loop-line")){
     // Measure natural content, not the previously aligned width or current stack state.
     const article=line.parentElement!;
     const style=getComputedStyle(article);
     const inset=Math.max(0,column.getBoundingClientRect().width-article.clientWidth)+(parseFloat(style.paddingLeft)||0)+(parseFloat(style.paddingRight)||0);
     line.classList.add("sc-loop-line-measuring");
     const natural=line.getBoundingClientRect().width;
     line.classList.remove("sc-loop-line-measuring");
     widest=Math.max(widest,natural);
     needsStack ||= natural+inset>available+0.5;
    }
    return {widest,needsStack};
   };
   // Test the original columns independently so shared metadata cannot prevent expansion.
   row.dataset.activityAlignment="column";
   const columnNeeds=columns.map(measureColumn);
   const forcedStack=getComputedStyle(row).getPropertyValue("--sc-activity-force-stack").trim()==="1";
   const needsStack=columns.length>1&&(forcedStack||(!wrapInsteadOfStack&&columnNeeds.some(result=>result.needsStack)));
   // Once stacked, the former columns are a single visual list, including metadata slots.
   row.dataset.activityAlignment=needsStack?"stack":"column";
   if(needsStack){
    const sharedCompletionWidth=Math.max(0,...completionWidths);
    const sharedDurationWidth=Math.max(0,...durationWidths);
    columns.forEach(column=>{
     setCompletionWidth(column,sharedCompletionWidth);
     setDurationWidth(column,sharedDurationWidth);
    });
   }
   const sharedWidth=needsStack?Math.max(0,...columns.map(column=>measureColumn(column).widest)):0;
   columns.forEach((column,index)=>{
    const widest=needsStack?sharedWidth:columnNeeds[index].widest;
    if(widest)column.style.setProperty("--sc-activity-line-width",Math.ceil(widest)+"px");
    else column.style.removeProperty("--sc-activity-line-width");
   });
   setStacked(needsStack);
  };
  measure();
  const observer=new ResizeObserver(measure);observer.observe(row);
  document.fonts?.ready.then(measure);
  return ()=>{active=false;observer.disconnect();};
 },[children,enabled,wrapInsteadOfStack]);
 return <div ref={ref} className={className+(enabled&&stacked?" sc-layout-content-stacked":"")}>{children}</div>;
}

export const checklistDayPalette=["#596e5e","#bdc5bf","#adb58f","#dee1d2","#babbac","#7b8b7f","#cecfbd"];
// Deliberately chosen weekday pairs, rather than a fixed white dilution.
// Keep the original weekly palette. The term header for Thursday is exactly
// Friday's light tint; lighter washes remain muted yet distinguish the grid.
const checklistDayTintPairs=[
 ["#8e9c91","#e5eae6"],
 ["#d2d8d3","#edf0ee"],
 ["#c7cdb3","#eef0e7"],
 ["#e9e9e1","#f0f0eb"],
 ["#d0d0c5","#e9e9e1"],
 ["#a5afa6","#e5e9e5"],
 ["#c8c6b4","#eeece3"],
] as const;
export function checklistDayTones(color:string){
 const pair=checklistDayTintPairs[checklistDayPalette.indexOf(color.toLowerCase())];
 return {"--sc-checklist-day-heading":pair?.[0]??"color-mix(in srgb,"+color+" 68%,#efeee9)","--sc-checklist-day-light":pair?.[1]??"color-mix(in srgb,"+color+" 16%,#efeee9)"};
}
export function checklistDayInk(color:string){
 const luminance=(hex:string)=>{
  const channels=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
  return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
 };
 const bg=luminance(color),dark=luminance("#262b26"),light=luminance("#fbfbf9");
 return (bg+.05)/(dark+.05)> (light+.05)/(bg+.05)?"#262b26":"#fbfbf9";
}

export type View="Weekly"|"Daily"|"Loop"|"Weekly Planner"|"Term Agenda"|"Timetable"|"Blocks";
export type ScheduleStyle="Grid"|"Checklist"|"Loops"|"Time";
export const formats:{value:ScheduleStyle;label:string;description:string}[]=[
 {value:"Grid",label:"Rhythm",description:"Weekly or daily flow"},
 {value:"Checklist",label:"Checklist",description:"Weekly lists or term tracking"},
 {value:"Loops",label:"Loops",description:"Daily work and rotations"},
 {value:"Time",label:"Time",description:"Clock-based timetable"}
];
export const styleForView=(view:View):ScheduleStyle=>(view==="Timetable"||view==="Blocks")?"Time":view==="Loop"?"Loops":view==="Weekly Planner"||view==="Term Agenda"?"Checklist":"Grid";
export const styleViews:Record<"Grid"|"Checklist"|"Time",{value:View;label:string;description:string}[]>={
 Grid:[{value:"Weekly",label:"Weekly",description:"Week by student"},{value:"Daily",label:"Daily",description:"Students by day"}],
 Checklist:[{value:"Weekly Planner",label:"Weekly",description:"Weekly checklist"},{value:"Term Agenda",label:"Term",description:"Term agenda"}],
 Time:[{value:"Timetable",label:"Timetable",description:"Clock-based scheduling"},{value:"Blocks",label:"Blocks",description:"Flexible shared time blocks"}]
};
export function FormatIcon({value}:{value:ScheduleStyle}){
 return <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 {value==="Grid"?<><rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M9 4v16M15 4v16M3 9h18M3 14h18"/></>:value==="Checklist"?<path d="m5 12 4 4 10-10"/>:value==="Time"?<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>:<path d="M20 7a9 9 0 1 0 1 8M20 2v5h-5"/>}
 </svg>;
}

export function guidanceGlyph(value:Guidance|null){return <span className={"sc-guidance-glyph"+(value==="Guided"?" is-guided":value==="Partly Guided"?" is-partly":value==="Independent"?"":" is-unspecified")}>{value==="Guided"?"T":value===null?"·":""}</span>;}

export function agendaWeekGroups(labels=false,lessonTitle=""){
  return <div className="sc-agenda-week-groups" aria-hidden="true">{Array.from({length:3},(_,group)=><div className="sc-agenda-week-group" key={group}>{Array.from({length:4},(_,i)=>labels?<span className="sc-agenda-week-label" key={i} title={"Week "+(group*4+i+1)}><span>{group*4+i+1}</span></span>:<span className="sc-agenda-week-cell" key={i} title={(lessonTitle?lessonTitle+" · ":"")+"Week "+(group*4+i+1)}><span className="sc-print-check"/></span>)}</div>)}</div>;
 }

export function PeriodFilterControls({value:periodFilter,onChange}:{value:SchedulePeriodFilter;onChange:(value:SchedulePeriodFilter)=>void}){
  return <div className="sc-tabs sc-view-switch sc-period-switch" role="group" aria-label="Visible schedule periods">{(["Both","Morning","Afternoon"] as const).map(value=><button key={value} type="button" aria-pressed={periodFilter===value} aria-label={value} title={value==="Both"?"Show morning and afternoon":"Show "+value.toLowerCase()+" only"} onClick={()=>onChange(value)}>{value==="Morning"?<Sun size={14} aria-hidden="true"/>:value==="Afternoon"?<Sunset size={14} aria-hidden="true"/>:null}<span className={value==="Both"?undefined:"sc-toolbar-detail-label"}>{value}</span></button>)}</div>;
 }

export function ScheduleFormatSelector({scheduleStyle,chooseStyle,formatMenuRef,allowLoops=true,allowTime=true}:{scheduleStyle:ScheduleStyle;chooseStyle:(next:ScheduleStyle)=>void;formatMenuRef:RefObject<HTMLDetailsElement|null>;allowLoops?:boolean;allowTime?:boolean}){
 return <div className="sc-format-select"><details ref={formatMenuRef} className="sc-format-menu"><summary aria-label="Choose schedule style"><FormatIcon value={scheduleStyle}/><span>{formats.find(f=>f.value===scheduleStyle)?.label}</span><span className="sc-chevron" aria-hidden="true"/></summary><div className="sc-format-options">{formats.filter(f=>(allowLoops||f.value!=="Loops")&&(allowTime||f.value!=="Time")).map(f=><button key={f.value} type="button" aria-pressed={scheduleStyle===f.value} onClick={e=>{chooseStyle(f.value);e.currentTarget.closest("details")?.removeAttribute("open");formatMenuRef.current?.querySelector("summary")?.focus();}}><FormatIcon value={f.value}/><span>{f.label}<small>{f.description}</small></span>{scheduleStyle===f.value&&<span aria-hidden="true">✓</span>}</button>)}</div></details></div>;
}

export function GridLessonBody({title,grip,actions,duration,sharedNames,preferences,onTitleClick,titleExpanded}:{title:string;grip?:ReactNode;actions?:ReactNode;duration:ReactNode;sharedNames?:string[];preferences?:ReactNode;onTitleClick?:MouseEventHandler<HTMLButtonElement>;titleExpanded?:boolean}){return <><div className="sc-tile-top">{grip}<strong>{onTitleClick?<button type="button" className="sc-lesson-title-trigger" aria-label={"Edit "+title} aria-expanded={titleExpanded} onClick={onTitleClick}>{title}</button>:title}</strong>{actions}</div><div className="sc-card-footer">{duration}{sharedNames&&<span className="sc-daily-shared-names" title={sharedNames.join(", ")}>· {sharedNames.join(", ")}</span>}{preferences}</div></>;}
export function CompactLessonBody({title,checks,duration,details,actions}:{title:string;checks?:ReactNode;duration:ReactNode;details?:ReactNode;actions?:ReactNode}){return <LoopActivityLine>{checks}<strong>{duration}<span className="sc-activity-title" title={title}>{title}</span></strong><div className="sc-activity-actions">{details}{actions&&<div className="sc-activity-edit-controls">{actions}</div>}</div></LoopActivityLine>;}
