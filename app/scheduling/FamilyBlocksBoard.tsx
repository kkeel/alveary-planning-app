import {useRef,useState,type CSSProperties,type ReactNode,type MouseEvent} from "react";
import {ChevronDown,Plus,Trash2} from "lucide-react";
import {SectionTitle,SectionsDialog,SectionTimeDisplayField} from "./SectionTitle";
import type {SectionTimeDisplayPreference} from "./DailyTotal";
import {sectionTimeDisplay,sectionTimeDisplayFlags} from "./view-preferences.mjs";
import DailyBoard from "./DailyBoard";
import {TimetableDayFrame} from "./TimetableBoard";
import {foundationalPeriodBlocks,validateFamilyBlockPlan,type FamilyBlock,type BlockGroup} from "./family-blocks.mjs";
import type {WeekdayPlacement} from "./organization.mjs";
import {studentForKey} from "./organization.mjs";
import {clockLabel,clockMinute} from "./timetable.mjs";
type Student={id:string;displayName:string};
type Period="Morning"|"Afternoon";
const defaultColor="#596e5e";
type Props={day:string;dayHeading:ReactNode;embedded?:boolean;contentOnly?:boolean;headingAction?:(student:Student)=>ReactNode;headingTotals?:(student:Student)=>ReactNode;sectionPreference:SectionTimeDisplayPreference;days:string[];students:Student[];allStudents:Student[];rows:WeekdayPlacement[];periods:{section:Period;groups:BlockGroup[];issue:boolean}[];
 duration:(key:string)=>number;timeLabel:(minutes:number)=>string;tint:(key:string)=>CSSProperties;
 card:(p:WeekdayPlacement,sid:string,names?:string[])=>ReactNode;
 drop:(section:Period,sid:string,blockId:string|null,beforeId?:string)=>ReactNode;
 add:(section:Period,sid:string,blockId:string|null,chooseStudent?:boolean)=>void;
 blocks:FamilyBlock[];palette:(color:string,onChoose:(color:string)=>void)=>ReactNode;afternoonGoal:string;save:(draft:FamilyBlock[])=>string|null;notice:string;dismiss:()=>void;
};
export function useFamilyBlockEditor({day,days,blocks,palette,afternoonGoal,save,sectionPreference,allowBoth=false}:Pick<Props,"day"|"days"|"blocks"|"palette"|"afternoonGoal"|"save"|"sectionPreference">&{allowBoth?:boolean}){
 const [draft,setDraft]=useState<FamilyBlock[]|null>(null);
 const [editorDay,setEditorDay]=useState(day);
 const [editorAllowsBoth,setEditorAllowsBoth]=useState(allowBoth);
 const [hiddenTotals,setHiddenTotals]=useState<string[]>([]);
 const [startDisplays,setStartDisplays]=useState<string[]>([]);
 const [saveError,setSaveError]=useState("");
 const [paletteId,setPaletteId]=useState<string|null>(null);
 const [expandedId,setExpandedId]=useState<string|null>(null);
 const opener=useRef<HTMLButtonElement|null>(null),addButton=useRef<HTMLButtonElement|null>(null),dialog=useRef<HTMLFormElement|null>(null);
 const newBlock=(targetDay=editorDay):FamilyBlock=>({id:crypto.randomUUID(),title:"",color:defaultColor,days:[targetDay],section:"Morning"});
 const focusField=(id:string,field:"name"|"time")=>requestAnimationFrame(()=>dialog.current?.querySelector<HTMLInputElement>('[data-block-id="'+id+'"][data-field="'+field+'"]')?.focus());
 function open(e:MouseEvent<HTMLButtonElement>|HTMLButtonElement,block?:FamilyBlock,field:"name"|"time"="name",targetDay=day,displayBoth=allowBoth){
  opener.current=e instanceof HTMLButtonElement?e:e.currentTarget;setEditorDay(targetDay);setEditorAllowsBoth(displayBoth);setHiddenTotals([...sectionPreference.excluded]);setStartDisplays([...sectionPreference.starts]);setSaveError("");setPaletteId(null);
  if(block){setDraft(blocks.map(b=>({...b,days:[...b.days]})));setExpandedId(block.id);focusField(block.id,field);}
  else {const next=newBlock(targetDay);setDraft([next,...blocks.map(b=>({...b,days:[...b.days]}))]);setExpandedId(next.id);focusField(next.id,"name");}
 }
 function close(){setDraft(null);setSaveError("");setPaletteId(null);setExpandedId(null);requestAnimationFrame(()=>{const target=opener.current?.isConnected?opener.current:addButton.current;target?.focus({preventScroll:true});});}
 function update(id:string,patch:Partial<FamilyBlock>){setDraft(current=>current?.map(b=>b.id===id?{...b,...patch}:b)??null);setSaveError("");}
 const pair=foundationalPeriodBlocks(draft??undefined);
 const draftAfternoonGoal=pair?.afternoon.startGoal??afternoonGoal;
 const validation=draft?validateFamilyBlockPlan(draft,draftAfternoonGoal):null;
 const removed=draft?blocks.filter(b=>!draft.some(d=>d.id===b.id)):[];

 const form=()=>draft&&<SectionsDialog dialogRef={dialog} onClose={close} onSubmit={e=>{e.preventDefault();if(validation?.error)return;const error=JSON.stringify(draft)===JSON.stringify(blocks)?null:save(draft);if(error)setSaveError(error);else {sectionPreference.replaceDisplay(hiddenTotals.filter(id=>!removed.some(b=>id==="block:"+b.id)),startDisplays.filter(id=>!removed.some(b=>id==="block:"+b.id)));close();}}} footer={<>
  {removed.length>0&&<small>Lessons in removed sections will remain on your schedule, outside a section. Cancel to keep the sections.</small>}
  {validation?.error&&<p role="status" className={validation.conflicts.length?"sc-block-plan-error":"sc-block-plan-help"}>{validation.conflicts.length?"Two sections cannot start at the same time on the same weekday.":validation.error.replace(/blocks/gi,"sections").replace(/block/gi,"section")}</p>}
  {saveError&&<p role="alert" className="sc-block-plan-error">{saveError}</p>}
  <div className="sc-block-editor-actions"><button type="button" onClick={close}>Cancel</button><button type="submit" disabled={!!validation?.error}>Save sections</button></div>
 </>}>
  <div className="sc-block-plan-rows">
  {draft.map((block,i)=>{
   const conflict=validation?.conflicts.includes(block.id),expanded=expandedId===block.id,isNew=!blocks.some(b=>b.id===block.id);
   const incomplete=!block.title.trim()||clockMinute(block.startGoal)===null||!block.days.length;
   const selectedDays=days.filter(d=>block.days.includes(d));
   return <div key={block.id} className={"sc-block-plan-row"+(expanded?" is-expanded":"")+(conflict?" is-conflicting":"")} style={{"--sc-block-color":block.color} as CSSProperties}>
    <button type="button" className="sc-block-plan-summary" aria-expanded={expanded} aria-controls={"block-fields-"+block.id} onClick={()=>{setExpandedId(expanded?null:block.id);setPaletteId(null);}}>
     <span className="sc-block-plan-summary-name"><strong>{block.title.trim()||"New section"}</strong>{isNew&&block.title.trim()&&<small>New section</small>}{!expanded&&incomplete&&<small>Needs details</small>}</span>
     <span className="sc-block-plan-summary-time">{clockMinute(block.startGoal)===null?"Set start time":clockLabel(clockMinute(block.startGoal)!)}</span>
     <span className="sc-block-plan-summary-days">{selectedDays.length===days.length?"All listed days":selectedDays.length?selectedDays.map(d=>d.slice(0,3)).join(" · "):"Choose weekdays"}</span>
     <ChevronDown size={16} aria-hidden="true"/>
    </button>
    {expanded&&<div id={"block-fields-"+block.id} className="sc-block-plan-fields">
    <div className="sc-block-plan-main">
     <label>Section name<input data-block-id={block.id} data-field="name" aria-label={"Section "+(i+1)+" name"} required value={block.title} onChange={e=>update(block.id,{title:e.target.value})} placeholder="e.g. Morning Together"/></label>
     <label>Target start<input data-block-id={block.id} data-field="time" aria-label={(block.title||"New section")+" target start"} type="time" required value={block.startGoal??""} aria-invalid={!!conflict} onChange={e=>update(block.id,{startGoal:e.target.value||undefined})}/></label>
     <SectionTimeDisplayField allowBoth={editorAllowsBoth} value={sectionTimeDisplay(hiddenTotals,startDisplays,"block:"+block.id)} onChange={mode=>{const id="block:"+block.id,{hideTotals,showStart}=sectionTimeDisplayFlags(mode);setHiddenTotals(current=>[...current.filter(v=>v!==id),...(hideTotals?[id]:[])]);setStartDisplays(current=>[...current.filter(v=>v!==id),...(showStart?[id]:[])]);}}/>
     <button type="button" className="sc-more" aria-label={"Remove "+(block.title||"new section")} title="Remove section" onClick={()=>{setDraft(draft.filter(b=>b.id!==block.id));setHiddenTotals(current=>current.filter(id=>id!=="block:"+block.id));setStartDisplays(current=>current.filter(id=>id!=="block:"+block.id));setExpandedId(null);setPaletteId(null);setSaveError("");requestAnimationFrame(()=>dialog.current?.querySelector<HTMLButtonElement>(".sc-block-plan-add")?.focus());}}><Trash2 size={15}/></button>
    </div>
    <div className="sc-block-plan-details"><fieldset><legend>Weekdays</legend><div className="sc-block-days">{days.map(d=><label key={d}><input type="checkbox" checked={block.days.includes(d)} onChange={()=>update(block.id,{days:block.days.includes(d)?block.days.filter(x=>x!==d):[...block.days,d]})}/>{d.slice(0,3)}</label>)}</div></fieldset>
    <fieldset><legend>Color</legend><button type="button" className="sc-block-color-trigger" aria-label={"Choose color for "+(block.title||"new section")} aria-expanded={paletteId===block.id} onClick={()=>setPaletteId(paletteId===block.id?null:block.id)}><span style={{background:block.color}} aria-hidden="true"/> Change color</button></fieldset></div>
    {paletteId===block.id&&<div className="sc-block-plan-palette">{palette(block.color,color=>{update(block.id,{color});setPaletteId(null);})}</div>}
    </div>}
   </div>;
  })}
  </div>
  <button type="button" className="sc-block-plan-add" onClick={()=>{const b=newBlock();setDraft([b,...draft]);setExpandedId(b.id);setPaletteId(null);setSaveError("");focusField(b.id,"name");}}><Plus size={15}/> Section</button>
  <div className="sc-block-plan-preview"><strong>{editorDay} lineup</strong><div>{draft.filter(b=>b.days.includes(editorDay)&&clockMinute(b.startGoal)!==null).sort((a,b)=>clockMinute(a.startGoal)!-clockMinute(b.startGoal)!).map(b=><span key={b.id} style={{"--sc-block-color":b.color} as CSSProperties}>{clockLabel(clockMinute(b.startGoal)!)} · {b.title||"New section"}</span>)}</div></div>
 </SectionsDialog>;
 return {open,addButton,form};
}
export default function FamilyBlocksBoard({day,dayHeading,embedded=false,contentOnly=false,headingAction,headingTotals,sectionPreference,days,students,allStudents,rows,periods,duration,timeLabel,tint,card,drop,add,blocks,palette,afternoonGoal,save,notice,dismiss}:Props){
 const {open,addButton,form}=useFamilyBlockEditor({day,days,blocks,palette,afternoonGoal,save,sectionPreference,allowBoth:true});
 const names=(ids:string[])=>allStudents.filter(s=>ids.includes(s.id)).map(s=>s.displayName);
 function group(section:Period,g:BlockGroup){
  const block=g.block,bid=block?.id??null,ids=new Set(g.placementIds),groupRows=rows.filter(p=>ids.has(p.id));
  const sectionId=block?"block:"+block.id:"period:"+section;
  const timeDisplay=sectionPreference.display(sectionId);
  const addButtonFor=(sid:string)=><button type="button" className="sc-add-inline sc-block-add-activity" aria-label={"Add activity for "+(students.find(s=>s.id===sid)?.displayName??sid)+" in "+(block?.title??section)} title="Add activity" onClick={()=>add(section,sid,bid)}><Plus size={14} aria-hidden="true"/></button>;
  const fallback=(_section:string,sid:string)=>{const lane=groupRows.filter(p=>studentForKey(p.key)===sid);return <div key={sid} className="sc-day-zone">{lane.map(p=><div key={p.id}>{drop(section,sid,bid,p.id)}{card(p,sid)}</div>)}{drop(section,sid,bid)}{addButtonFor(sid)}</div>;};
  const renderCard=(p:WeekdayPlacement,sid:string,shared?:string[])=>{const node=g.alignment?.nodes.find(n=>n.placementIds.includes(p.id));return card(p,sid,node?.shared?names(node.studentIds):shared);};
  // A one-student weekly Blocks lane is a list, not a projection of the family grid.
  // Keep actual placement order and deliberate openings, but discard automatic alignment space.
  const compactStudent=contentOnly&&students.length===1?students[0]:undefined;
  const compactLane=compactStudent?g.alignment?.lanes.find(l=>l.studentId===compactStudent.id):undefined;
  const opening=(beforeId:string|null)=>{const minutes=compactLane?.intentionalGaps.filter(gap=>gap.beforePlacementId===beforeId).reduce((sum,gap)=>sum+gap.minutes,0)??0;return minutes>0?<small className="sc-block-gap-label sc-week-block-opening">{timeLabel(minutes)} open</small>:null;};
  const body=compactStudent?<div className="sc-week-block-stack">
   {groupRows.filter(p=>studentForKey(p.key)===compactStudent.id).map(p=><div key={p.id} className="sc-daily-cell">{opening(p.id)}{drop(section,compactStudent.id,bid,p.id)}{renderCard(p,compactStudent.id)}</div>)}
   <div className="sc-week-block-stack-add">{opening(null)}{drop(section,compactStudent.id,bid)}{addButtonFor(compactStudent.id)}</div>
  </div>:<DailyBoard groupMode previewSection={section} hideHeadings mode="compact" day={day} students={students} rows={groupRows} batches={[]} alignmentOverride={g.alignment??undefined} forceFallback={!g.alignment}
    duration={duration} timeLabel={timeLabel} tint={tint} heading={()=>null}
    card={renderCard}
    fallback={fallback} reviewOrder={()=>null} hasHiddenOrderConflict={()=>false}
    add={(_,sid)=>addButtonFor(sid)}
    dropSlot={(_,sid,before)=>drop(section,sid,bid,before)} gapDrop={()=>null} gapControl={g=><small className="sc-block-gap-label">{timeLabel(g.minutes)}</small>} spacingControls={()=>null}/>;
  if(contentOnly)return <div key={bid??"unassigned"} className="sc-week-block-lane">{body}</div>;
  return <section key={bid??"unassigned"} className={"sc-family-block"+(block?" is-named":" is-unassigned")} style={{"--sc-block-color":block?.color??"#d2d6d2"} as CSSProperties}>
   <div className="sc-timetable-period-heading sc-family-block-heading sc-section-option-heading">
    <div className="sc-block-heading-title"><h3 className="sc-family-block-title"><SectionTitle title={block?.title??"Not in a block"} sectionId={block?"block:"+block.id:"period:"+section} preference={sectionPreference} onEdit={block?anchor=>open(anchor,block,"name"):undefined}/></h3>
    </div>
    {block&&(timeDisplay==="start"||timeDisplay==="both")&&g.target!==null&&<span className="sc-section-target-time">{clockLabel(g.target)}</span>}
   </div>
   {(timeDisplay==="totals"||timeDisplay==="both")&&<div className="sc-block-student-totals" style={{gridTemplateColumns:"repeat("+Math.max(1,students.length)+",minmax(0,1fr))"}}>{students.map(s=>{const minutes=groupRows.filter(p=>studentForKey(p.key)===s.id).map(p=>duration(p.key));return <span key={s.id} className="sc-week-block-duration" title={s.displayName+" section total"}>{minutes.some(n=>!Number.isFinite(n)||n<=0)?"—":timeLabel(minutes.reduce((sum,n)=>sum+n,0))}</span>;})}</div>}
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
  {embedded?content:<TimetableDayFrame students={students} clockRail={false} headingAction={headingAction} headingTotals={headingTotals} topControls={<div className="sc-block-day-bar">{dayHeading}<button ref={addButton} type="button" className="sc-timetable-period-add" onClick={e=>open(e)}><Plus size={15}/> Section</button></div>}>
   {content}
  </TimetableDayFrame>}
  {form()}
 </div>;
}
