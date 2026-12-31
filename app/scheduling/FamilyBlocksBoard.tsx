import {useRef,useState,type CSSProperties,type ReactNode,type MouseEvent} from "react";
import {createPortal} from "react-dom";
import {ChevronDown,Pencil,Plus,Trash2} from "lucide-react";
import {SectionTitle} from "./SectionTitle";
import type {DailyTotalPreference} from "./DailyTotal";
import DailyBoard from "./DailyBoard";
import {TimetableDayFrame} from "./TimetableBoard";
import {familyBlockSection,foundationalPeriodBlocks,validateFamilyBlockPlan,type FamilyBlock,type BlockGroup} from "./family-blocks.mjs";
import type {WeekdayPlacement} from "./organization.mjs";
import {studentForKey} from "./organization.mjs";
import {clockLabel,clockMinute} from "./timetable.mjs";
type Student={id:string;displayName:string};
type Period="Morning"|"Afternoon";
const defaultColor="#596e5e";
type Props={day:string;dayHeading:ReactNode;embedded?:boolean;contentOnly?:boolean;headingAction?:(student:Student)=>ReactNode;headingTotals?:(student:Student)=>ReactNode;sectionPreference:DailyTotalPreference;days:string[];students:Student[];allStudents:Student[];rows:WeekdayPlacement[];periods:{section:Period;groups:BlockGroup[];issue:boolean}[];
 duration:(key:string)=>number;timeLabel:(minutes:number)=>string;tint:(key:string)=>CSSProperties;
 card:(p:WeekdayPlacement,sid:string,names?:string[])=>ReactNode;
 drop:(section:Period,sid:string,blockId:string|null,beforeId?:string)=>ReactNode;
 add:(section:Period,sid:string,blockId:string|null,chooseStudent?:boolean)=>void;
 blocks:FamilyBlock[];palette:(color:string,onChoose:(color:string)=>void)=>ReactNode;afternoonGoal:string;save:(draft:FamilyBlock[])=>string|null;notice:string;dismiss:()=>void;
};
export function useFamilyBlockEditor({day,days,blocks,palette,afternoonGoal,save}:Pick<Props,"day"|"days"|"blocks"|"palette"|"afternoonGoal"|"save">){
 const [draft,setDraft]=useState<FamilyBlock[]|null>(null);
 const [editorDay,setEditorDay]=useState(day);
 const [saveError,setSaveError]=useState("");
 const [paletteId,setPaletteId]=useState<string|null>(null);
 const [expandedId,setExpandedId]=useState<string|null>(null);
 const opener=useRef<HTMLButtonElement|null>(null),addButton=useRef<HTMLButtonElement|null>(null),dialog=useRef<HTMLFormElement|null>(null);
 const newBlock=(targetDay=editorDay):FamilyBlock=>({id:crypto.randomUUID(),title:"",color:defaultColor,days:[targetDay],section:"Morning"});
 const focusField=(id:string,field:"name"|"time")=>requestAnimationFrame(()=>dialog.current?.querySelector<HTMLInputElement>('[data-block-id="'+id+'"][data-field="'+field+'"]')?.focus());
 function open(e:MouseEvent<HTMLButtonElement>|HTMLButtonElement,block?:FamilyBlock,field:"name"|"time"="name",targetDay=day){
  opener.current=e instanceof HTMLButtonElement?e:e.currentTarget;setEditorDay(targetDay);setSaveError("");setPaletteId(null);
  if(block){setDraft(blocks.map(b=>({...b,days:[...b.days]})));setExpandedId(block.id);focusField(block.id,field);}
  else {const next=newBlock(targetDay);setDraft([next,...blocks.map(b=>({...b,days:[...b.days]}))]);setExpandedId(next.id);focusField(next.id,"name");}
 }
 function close(){setDraft(null);setSaveError("");setPaletteId(null);setExpandedId(null);requestAnimationFrame(()=>{const target=opener.current?.isConnected?opener.current:addButton.current;target?.focus({preventScroll:true});});}
 function update(id:string,patch:Partial<FamilyBlock>){setDraft(current=>current?.map(b=>b.id===id?{...b,...patch}:b)??null);setSaveError("");}
 const pair=foundationalPeriodBlocks(draft??undefined);
 const draftAfternoonGoal=pair?.afternoon.startGoal??afternoonGoal;
 const validation=draft?validateFamilyBlockPlan(draft,draftAfternoonGoal):null;
 const removed=draft?blocks.filter(b=>!draft.some(d=>d.id===b.id)):[];

 const form=()=>draft&&createPortal(<div className="sc-modal-shade sc-page sc-block-editor-shade" onClick={close}><form ref={dialog} role="dialog" aria-modal="true" aria-label="Edit time blocks" className="sc-picker sc-block-plan-editor" onClick={e=>e.stopPropagation()} onSubmit={e=>{e.preventDefault();if(validation?.error)return;const error=save(draft);if(error)setSaveError(error);else close();}} onKeyDown={e=>{
  if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close();}
  if(e.key==="Tab"){const controls=e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled),input:not(:disabled)");const first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
 }}>
  <div className="sc-view-heading"><h2>Time blocks</h2><button type="button" aria-label="Close time block editor" onClick={close}>×</button></div>
  <div className="sc-block-plan-content"><small>Blocks starting before {clockLabel(clockMinute(draftAfternoonGoal)??720)} belong to Morning. Blocks starting at or after it belong to Afternoon.</small>
  <div className="sc-block-plan-rows">
  {draft.map((block,i)=>{
   const conflict=validation?.conflicts.includes(block.id),section=familyBlockSection(block.startGoal,draftAfternoonGoal),expanded=expandedId===block.id,isNew=!blocks.some(b=>b.id===block.id);
   const incomplete=!block.title.trim()||clockMinute(block.startGoal)===null||!block.days.length;
   const selectedDays=days.filter(d=>block.days.includes(d));
   return <div key={block.id} className={"sc-block-plan-row"+(expanded?" is-expanded":"")+(conflict?" is-conflicting":"")} style={{"--sc-block-color":block.color} as CSSProperties}>
    <button type="button" className="sc-block-plan-summary" aria-expanded={expanded} aria-controls={"block-fields-"+block.id} onClick={()=>{setExpandedId(expanded?null:block.id);setPaletteId(null);}}>
     <span className="sc-block-plan-summary-name"><strong>{block.title.trim()||"New block"}</strong>{isNew&&block.title.trim()&&<small>New block</small>}{!expanded&&incomplete&&<small>Needs details</small>}</span>
     <span className="sc-block-plan-summary-time">{clockMinute(block.startGoal)===null?"Set start time":clockLabel(clockMinute(block.startGoal)!)}</span>
     <span className="sc-block-plan-summary-days">{selectedDays.length===days.length?"All listed days":selectedDays.length?selectedDays.map(d=>d.slice(0,3)).join(" · "):"Choose weekdays"}</span>
     <ChevronDown size={16} aria-hidden="true"/>
    </button>
    {expanded&&<div id={"block-fields-"+block.id} className="sc-block-plan-fields">
    <div className="sc-block-plan-main">
     <label>Block name<input data-block-id={block.id} data-field="name" aria-label={"Block "+(i+1)+" name"} required value={block.title} onChange={e=>update(block.id,{title:e.target.value})} placeholder="e.g. Morning Together"/></label>
     <label>Target start<input data-block-id={block.id} data-field="time" aria-label={(block.title||"New block")+" target start"} type="time" required value={block.startGoal??""} aria-invalid={!!conflict} onChange={e=>update(block.id,{startGoal:e.target.value||undefined})}/></label>
     <span className="sc-block-plan-period">{section??"Choose time"}</span>
     <button type="button" className="sc-more" aria-label={"Remove "+(block.title||"new block")} title="Remove block" onClick={()=>{setDraft(draft.filter(b=>b.id!==block.id));setExpandedId(null);setPaletteId(null);setSaveError("");requestAnimationFrame(()=>dialog.current?.querySelector<HTMLButtonElement>(".sc-block-plan-add")?.focus());}}><Trash2 size={15}/></button>
    </div>
    <div className="sc-block-plan-details"><fieldset><legend>Weekdays</legend><div className="sc-block-days">{days.map(d=><label key={d}><input type="checkbox" checked={block.days.includes(d)} onChange={()=>update(block.id,{days:block.days.includes(d)?block.days.filter(x=>x!==d):[...block.days,d]})}/>{d.slice(0,3)}</label>)}</div></fieldset>
    <fieldset><legend>Color</legend><button type="button" className="sc-block-color-trigger" aria-label={"Choose color for "+(block.title||"new block")} aria-expanded={paletteId===block.id} onClick={()=>setPaletteId(paletteId===block.id?null:block.id)}><span style={{background:block.color}} aria-hidden="true"/> Change color</button></fieldset></div>
    {paletteId===block.id&&<div className="sc-block-plan-palette">{palette(block.color,color=>{update(block.id,{color});setPaletteId(null);})}</div>}
    </div>}
   </div>;
  })}
  </div>
  <button type="button" className="sc-block-plan-add" onClick={()=>{const b=newBlock();setDraft([b,...draft]);setExpandedId(b.id);setPaletteId(null);setSaveError("");focusField(b.id,"name");}}><Plus size={15}/> Add block</button>
  <div className="sc-block-plan-preview"><strong>{editorDay} lineup</strong><div>{draft.filter(b=>b.days.includes(editorDay)&&clockMinute(b.startGoal)!==null).sort((a,b)=>clockMinute(a.startGoal)!-clockMinute(b.startGoal)!).map(b=><span key={b.id} style={{"--sc-block-color":b.color} as CSSProperties}>{clockLabel(clockMinute(b.startGoal)!)} · {b.title||"New block"}</span>)}</div></div>
  </div><div className="sc-block-plan-footer">
  {removed.length>0&&<small>Lessons in removed blocks will remain on your schedule, outside a block. Cancel to keep the blocks.</small>}
  {validation?.error&&<p role="status" className={validation.conflicts.length?"sc-block-plan-error":"sc-block-plan-help"}>{validation.conflicts.length?"Two blocks cannot start at the same time on the same weekday.":validation.error}</p>}
  {saveError&&<p role="alert" className="sc-block-plan-error">{saveError}</p>}
  <div className="sc-block-editor-actions"><button type="button" onClick={close}>Cancel</button><button type="submit" disabled={!!validation?.error}>Save blocks</button></div>
  </div>
 </form></div>,document.body);
 return {open,addButton,form};
}
export default function FamilyBlocksBoard({day,dayHeading,embedded=false,contentOnly=false,headingAction,headingTotals,sectionPreference,days,students,allStudents,rows,periods,duration,timeLabel,tint,card,drop,add,blocks,palette,afternoonGoal,save,notice,dismiss}:Props){
 const {open,addButton,form}=useFamilyBlockEditor({day,days,blocks,palette,afternoonGoal,save});
 const names=(ids:string[])=>allStudents.filter(s=>ids.includes(s.id)).map(s=>s.displayName);
 function group(section:Period,g:BlockGroup){
  const block=g.block,bid=block?.id??null,ids=new Set(g.placementIds),groupRows=rows.filter(p=>ids.has(p.id));
  const fallback=(_section:string,sid:string)=>{const lane=groupRows.filter(p=>studentForKey(p.key)===sid);return <div key={sid} className="sc-day-zone">{lane.map(p=><div key={p.id}>{drop(section,sid,bid,p.id)}{card(p,sid)}</div>)}{drop(section,sid,bid)}<button type="button" className="sc-add-inline" onClick={()=>add(section,sid,bid)}>+ Add activity</button></div>;};
  const body=<DailyBoard groupMode previewSection={section} hideHeadings mode="compact" day={day} students={students} rows={groupRows} batches={[]} alignmentOverride={g.alignment??undefined} forceFallback={!g.alignment}
    duration={duration} timeLabel={timeLabel} tint={tint} heading={()=>null}
    card={(p,sid,shared)=>{const node=g.alignment?.nodes.find(n=>n.placementIds.includes(p.id));return card(p,sid,node?.shared?names(node.studentIds):shared);}}
    fallback={fallback} reviewOrder={()=>null} hasHiddenOrderConflict={()=>false}
    add={(_,sid)=><button type="button" className="sc-add-inline" onClick={()=>add(section,sid,bid)}>+ Add activity</button>}
    dropSlot={(_,sid,before)=>drop(section,sid,bid,before)} gapDrop={()=>null} gapControl={g=><small className="sc-block-gap-label">{timeLabel(g.minutes)}</small>} spacingControls={()=>null}/>;
  if(contentOnly)return <div key={bid??"unassigned"} className="sc-week-block-lane">{body}</div>;
  return <section key={bid??"unassigned"} className={"sc-family-block"+(block?" is-named":" is-unassigned")} style={{"--sc-block-color":block?.color??"#d2d6d2"} as CSSProperties}>
   <div className="sc-timetable-period-heading sc-family-block-heading sc-section-option-heading">
    <div className="sc-block-heading-title"><h3 className="sc-family-block-title"><SectionTitle title={block?.title??"Not in a block"} sectionId={block?"block:"+block.id:"period:"+section} preference={sectionPreference} onEdit={block?anchor=>open(anchor,block,"name"):undefined}/></h3>
     {!sectionPreference.excluded.includes(block?"block:"+block.id:"period:"+section)&&<span className="sc-block-duration" title={g.elapsed===null?"Time unresolved":"Calculated duration"}>{g.elapsed===null?"—":timeLabel(g.elapsed)}</span>}</div>
    {block&&<button type="button" className="sc-timetable-start sc-block-heading-target" aria-label={"Edit "+block.title+" block · "+(g.target===null?"No target":clockLabel(g.target))} title={g.lateBy&&g.start!==null?"Edit block; projected start "+clockLabel(g.start)+" ("+g.lateBy+"m later)":"Edit "+block.title+" block"} onClick={e=>open(e,block,"time")}>{g.target===null?"No target":clockLabel(g.target)}<Pencil size={14} aria-hidden="true"/></button>}
   </div>
   {body}
  </section>;
 }
 if(contentOnly)return <>{periods.flatMap(({section,groups})=>groups.map(g=>group(section,g)))}</>;
 const content=periods.map(({section,groups,issue})=><section key={section} className="sc-block-period" aria-label={section}>
    {issue&&<p role="status" className="sc-daily-layout-note">Some lessons are out of block order or combined across blocks. Move them into the same block or correct their order to restore the time calculation.</p>}
    {groups.map(g=>group(section,g))}
   </section>);
 return <div className="sc-family-blocks">
  {notice&&<div role="status" className="sc-daily-layout-note">{notice} <button type="button" onClick={dismiss}>Dismiss</button></div>}
  {embedded?content:<TimetableDayFrame students={students} clockRail={false} headingAction={headingAction} headingTotals={headingTotals} topControls={<div className="sc-block-day-bar">{dayHeading}<button ref={addButton} type="button" className="sc-timetable-period-add" onClick={e=>open(e)}><Plus size={15}/> Add block</button></div>}>
   {content}
  </TimetableDayFrame>}
  {form()}
 </div>;
}
