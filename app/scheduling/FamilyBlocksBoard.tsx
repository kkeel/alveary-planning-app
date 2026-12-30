import {useRef,useState,type CSSProperties,type ReactNode,type MouseEvent} from "react";
import {createPortal} from "react-dom";
import {Clock,Pencil,Plus,Trash2} from "lucide-react";
import DailyBoard from "./DailyBoard";
import {TimetableDayFrame} from "./TimetableBoard";
import {familyBlockSection,validateFamilyBlockPlan,type FamilyBlock,type BlockGroup} from "./family-blocks.mjs";
import type {WeekdayPlacement} from "./organization.mjs";
import {studentForKey} from "./organization.mjs";
import {clockLabel,clockMinute} from "./timetable.mjs";
type Student={id:string;displayName:string};
type Period="Morning"|"Afternoon";
const defaultColor="#596e5e";
type Props={day:string;days:string[];students:Student[];allStudents:Student[];rows:WeekdayPlacement[];periods:{section:Period;groups:BlockGroup[];issue:boolean}[];
 duration:(key:string)=>number;timeLabel:(minutes:number)=>string;tint:(key:string)=>CSSProperties;
 card:(p:WeekdayPlacement,sid:string,names?:string[])=>ReactNode;
 drop:(section:Period,sid:string,blockId:string|null,beforeId?:string)=>ReactNode;
 add:(section:Period,sid:string,blockId:string|null,chooseStudent?:boolean)=>void;
 blocks:FamilyBlock[];palette:(color:string,onChoose:(color:string)=>void)=>ReactNode;afternoonGoal:string;save:(draft:FamilyBlock[])=>string|null;notice:string;dismiss:()=>void;
};
export default function FamilyBlocksBoard({day,days,students,allStudents,rows,periods,duration,timeLabel,tint,card,drop,add,blocks,palette,afternoonGoal,save,notice,dismiss}:Props){
 const [draft,setDraft]=useState<FamilyBlock[]|null>(null);
 const [saveError,setSaveError]=useState("");
 const [paletteId,setPaletteId]=useState<string|null>(null);
 const opener=useRef<HTMLButtonElement|null>(null),addButton=useRef<HTMLButtonElement|null>(null),dialog=useRef<HTMLFormElement|null>(null);
 const names=(ids:string[])=>allStudents.filter(s=>ids.includes(s.id)).map(s=>s.displayName);
 const newBlock=():FamilyBlock=>({id:crypto.randomUUID(),title:"",color:defaultColor,days:[day],section:"Morning"});
 const focusField=(id:string,field:"name"|"time")=>requestAnimationFrame(()=>dialog.current?.querySelector<HTMLInputElement>('[data-block-id="'+id+'"][data-field="'+field+'"]')?.focus());
 function open(e:MouseEvent<HTMLButtonElement>,block?:FamilyBlock,field:"name"|"time"="name"){
  opener.current=e.currentTarget;setSaveError("");setPaletteId(null);
  if(block){setDraft(blocks.map(b=>({...b,days:[...b.days]})));focusField(block.id,field);}
  else {const next=newBlock();setDraft([...blocks.map(b=>({...b,days:[...b.days]})),next]);focusField(next.id,"name");}
 }
 function close(){setDraft(null);setSaveError("");setPaletteId(null);requestAnimationFrame(()=>{const target=opener.current?.isConnected?opener.current:addButton.current;target?.focus({preventScroll:true});});}
 function update(id:string,patch:Partial<FamilyBlock>){setDraft(current=>current?.map(b=>b.id===id?{...b,...patch}:b)??null);setSaveError("");}
 const validation=draft?validateFamilyBlockPlan(draft,afternoonGoal):null;
 const removed=draft?blocks.filter(b=>!draft.some(d=>d.id===b.id)):[];

 const form=()=>draft&&createPortal(<div className="sc-modal-shade sc-page sc-block-editor-shade" onClick={close}><form ref={dialog} role="dialog" aria-modal="true" aria-label="Edit time blocks" className="sc-picker sc-block-plan-editor" onClick={e=>e.stopPropagation()} onSubmit={e=>{e.preventDefault();if(validation?.error)return;const error=save(draft);if(error)setSaveError(error);else close();}} onKeyDown={e=>{
  if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close();}
  if(e.key==="Tab"){const controls=e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled),input:not(:disabled)");const first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
 }}>
  <div className="sc-view-heading"><h2>Time blocks</h2><button type="button" aria-label="Close time block editor" onClick={close}>×</button></div>
  <small>Blocks starting before {clockLabel(clockMinute(afternoonGoal)??720)} belong to Morning. Blocks starting at or after it belong to Afternoon.</small>
  <div className="sc-block-plan-rows">
  {draft.map((block,i)=>{
   const conflict=validation?.conflicts.includes(block.id),section=familyBlockSection(block.startGoal,afternoonGoal);
   return <div key={block.id} className={"sc-block-plan-row"+(conflict?" is-conflicting":"")} style={{"--sc-block-color":block.color} as CSSProperties}>
    <div className="sc-block-plan-main">
     <label>Block name<input data-block-id={block.id} data-field="name" aria-label={"Block "+(i+1)+" name"} required value={block.title} onChange={e=>update(block.id,{title:e.target.value})} placeholder="e.g. Morning Together"/></label>
     <label>Target start<input data-block-id={block.id} data-field="time" aria-label={(block.title||"New block")+" target start"} type="time" required value={block.startGoal??""} aria-invalid={!!conflict} onChange={e=>update(block.id,{startGoal:e.target.value||undefined})}/></label>
     <span className="sc-block-plan-period">{section??"Choose time"}</span>
     <button type="button" className="sc-more" aria-label={"Remove "+(block.title||"new block")} title="Remove block" onClick={()=>{setDraft(draft.filter(b=>b.id!==block.id));setSaveError("");}}><Trash2 size={15}/></button>
    </div>
    <div className="sc-block-plan-details"><fieldset><legend>Weekdays</legend><div className="sc-block-days">{days.map(d=><label key={d}><input type="checkbox" checked={block.days.includes(d)} onChange={()=>update(block.id,{days:block.days.includes(d)?block.days.filter(x=>x!==d):[...block.days,d]})}/>{d.slice(0,3)}</label>)}</div></fieldset>
    <fieldset><legend>Color</legend><button type="button" className="sc-block-color-trigger" aria-label={"Choose color for "+(block.title||"new block")} aria-expanded={paletteId===block.id} onClick={()=>setPaletteId(paletteId===block.id?null:block.id)}><span style={{background:block.color}} aria-hidden="true"/> Change color</button></fieldset></div>
    {paletteId===block.id&&<div className="sc-block-plan-palette">{palette(block.color,color=>{update(block.id,{color});setPaletteId(null);})}</div>}
   </div>;
  })}
  </div>
  <button type="button" className="sc-block-plan-add" onClick={()=>{const b=newBlock();setDraft([...draft,b]);setSaveError("");focusField(b.id,"name");}}><Plus size={15}/> Add block</button>
  <div className="sc-block-plan-preview"><strong>{day} lineup</strong><div>{draft.filter(b=>b.days.includes(day)&&clockMinute(b.startGoal)!==null).sort((a,b)=>clockMinute(a.startGoal)!-clockMinute(b.startGoal)!).map(b=><span key={b.id} style={{"--sc-block-color":b.color} as CSSProperties}>{clockLabel(clockMinute(b.startGoal)!)} · {b.title||"New block"}</span>)}</div></div>
  {removed.length>0&&<small>Lessons in removed blocks will remain on your schedule, outside a block. Cancel to keep the blocks.</small>}
  {validation?.error&&<p role="status" className="sc-block-plan-error">{validation.error}</p>}
  {saveError&&<p role="alert" className="sc-block-plan-error">{saveError}</p>}
  <div className="sc-block-editor-actions"><button type="button" onClick={close}>Cancel</button><button type="submit" disabled={!!validation?.error}>Save blocks</button></div>
 </form></div>,document.body);
 function group(section:Period,g:BlockGroup){
  const block=g.block,bid=block?.id??null,ids=new Set(g.placementIds),groupRows=rows.filter(p=>ids.has(p.id));
  const fallback=(_section:string,sid:string)=>{const lane=groupRows.filter(p=>studentForKey(p.key)===sid);return <div key={sid} className="sc-day-zone">{lane.map(p=><div key={p.id}>{drop(section,sid,bid,p.id)}{card(p,sid)}</div>)}{drop(section,sid,bid)}<button type="button" className="sc-add-inline" onClick={()=>add(section,sid,bid)}>+ Add activity</button></div>;};
  return <section key={bid??"unassigned"} className={"sc-family-block"+(block?" is-named":" is-unassigned")} style={{"--sc-block-color":block?.color??"#d2d6d2"} as CSSProperties}>
   <div className="sc-timetable-period-heading sc-family-block-heading">
    <div className="sc-timetable-period-label"><h3 className="sc-family-block-title">{block?.title??"Not in a block"}</h3><button type="button" className="sc-timetable-period-add" disabled={!students.length} title="Add activity" aria-label={"Add activity to "+(block?.title??"unassigned work")} onClick={()=>add(section,students[0].id,bid,true)}><Plus size={16}/></button>{block&&<><button type="button" className="sc-timetable-period-add" title="Edit block" aria-label={"Edit "+block.title} onClick={e=>open(e,block)}><Pencil size={14}/></button></>}</div>
    <div className="sc-timetable-clock">{block&&<button type="button" className="sc-timetable-start" title="Edit block start times" aria-label={"Edit "+block.title+" start time"} onClick={e=>open(e,block,"time")}>{g.target===null?"Set start target":clockLabel(g.target)}<Clock size={13} aria-hidden="true"/></button>} {g.target!==null&&g.end!==null&&<span>– {clockLabel(g.end)}{g.lateBy?" · "+g.lateBy+"m later":""}</span>}<span className="sc-block-duration">{g.elapsed===null?"Time unresolved":timeLabel(g.elapsed)}</span></div>
   </div>
   <DailyBoard groupMode previewSection={section} hideHeadings mode="compact" day={day} students={students} rows={groupRows} batches={[]} alignmentOverride={g.alignment??undefined} forceFallback={!g.alignment}
    duration={duration} timeLabel={timeLabel} tint={tint} heading={()=>null}
    card={(p,sid,shared)=>{const node=g.alignment?.nodes.find(n=>n.placementIds.includes(p.id));return card(p,sid,node?.shared?names(node.studentIds):shared);}}
    fallback={fallback} reviewOrder={()=>null} hasHiddenOrderConflict={()=>false}
    add={(_,sid)=><button type="button" className="sc-add-inline" onClick={()=>add(section,sid,bid)}>+ Add activity</button>}
    dropSlot={(_,sid,before)=>drop(section,sid,bid,before)} gapDrop={()=>null} gapControl={g=><small className="sc-block-gap-label">{timeLabel(g.minutes)}</small>} spacingControls={()=>null}/>
  </section>;
 }
 return <div className="sc-family-blocks">
  {notice&&<div role="status" className="sc-daily-layout-note">{notice} <button type="button" onClick={dismiss}>Dismiss</button></div>}
  <div className="sc-block-add-row"><button ref={addButton} type="button" className="sc-timetable-period-add" onClick={e=>open(e)}><Plus size={15}/> Add block</button></div>
  <TimetableDayFrame students={students} clockRail={false}>
   {periods.map(({section,groups,issue})=><section key={section} className="sc-block-period" aria-label={section}>
    {issue&&<p role="status" className="sc-daily-layout-note">Some lessons are out of block order or combined across blocks. Move them into the same block or correct their order to restore the time calculation.</p>}
    {groups.map(g=>group(section,g))}
   </section>)}
  </TimetableDayFrame>
  {form()}
 </div>;
}
