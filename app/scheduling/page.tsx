"use client";
import {Suspense,useMemo,useState,useRef,useEffect,useSyncExternalStore,type DragEvent,type CSSProperties,type ReactNode,type MouseEvent,type HTMLAttributes,type KeyboardEvent as ReactKeyboardEvent} from "react";
import {useSearchParams} from "next/navigation";
import {useCurriculum} from "../components/CurriculumProvider";
import {useDemoPlan} from "../components/DemoPlanContext";
import {usePlannerAuth} from "../components/PlannerAuthProvider";
import {getWorkingScheduleStore,workingScheduleEnabled} from "./working-schedule-client";
import {type ScheduleStore} from "./working-schedule-store.mjs";
import {emptyWorkingDraft,type WorkingDraft} from "../../supabase/functions/demo-working-schedule/snapshot.mjs";
import {normalizeSchedulePreferences,scheduleEntryPreferences,resolveScheduleEntryView,consumeScheduleEntryStyle,schedulingPreferenceKey,readSchedulePreferences,writeSchedulePreferences,readDismissedTeacherOverlaps,rememberDismissedTeacherOverlaps,type ScheduleViewPreferences} from "./view-preferences.mjs";
import {resolveActivities,resolveCustomActivities,schedulingSubjectComparator,type Activity,type CustomActivity} from "./activity-resolver.mjs";
import {weekdays as defaultWeekdays,allDays,sections,dailyWorkId,studentForKey,dropWeekday,emptySchedule,intentKey,changeIntent,recommendedGuidance,effectiveGuidance,type Guidance,addWeekday,moveWeekday,removeWeekday,reorderWeekday,fitLoopEditor,reconcileColumnLayout,initialActivityLayout,reconcileActivityLayout,projectColumnLayout,moveColumnLayoutItem,resizeLayoutColumn,type ColumnLayout,type ColumnLayoutTarget,addScopedLoop,loopAllows,toggleDailyWork,colorLoop,allocateLoopInstances,remainingLoopInstances,groupLoopInstances,moveLoopInstances,removeLoopEntry,dayRows,loopRows,combinedLoopMembers,addCombinedLoop,combinedLoopSessions,moveCombinedLoopSession,removeCombinedLoopSession,commonLoopOptions,addConnectedLoopSession,type ConnectedCandidate,type WeekdayPlacement,type LoopEntry,type Intent} from "./organization.mjs";
import {subjectColor,subjectColors} from "../courses/legacy-subject-colors.mjs";
import CardArrangement from "./CardArrangement";
import {ArrangementSymbol} from "../components/StudentArrangementControl";
import {createPortal} from "react-dom";
import {Settings,CalendarDays,ListChecks,PanelLeft,Eye,EyeOff,Search,ArrowUp,ArrowDown,ArrowRightLeft,Sun,Sunset,ChevronDown,UsersRound} from "lucide-react";
import StudentAssignmentEditor from "../components/StudentAssignmentEditor";
import SharedTopicStudentEditor from "../components/SharedTopicStudentEditor";
import {placeAssignment} from "./card-assignment.mjs";
import {TriangleAlert,ChevronRight,UserRoundPen,Trash2,Layers,Pencil} from "lucide-react";
import DeskPlanTools from "./DeskPlanTools";
import CombinedRow from "./CombinedRow";
import WeekdayQuickAdd from "./WeekdayQuickAdd";
import {deskBatches,placementPattern,combinedOccurrenceIds,type Batch} from "./desk-groups.mjs";
import {orderStudents,moveStudent} from "./student-order.mjs";
import DailyBoard, {type SchedulePeriodFilter} from "./DailyBoard";
import TimetableBoard,{TimetableDayFrame,PeriodStartField,WeeklyTimeRail,type WeeklyClockWindow} from "./TimetableBoard";
import {DailyTotal,useDailyTotalPreference,useSectionTimeDisplayPreference} from "./DailyTotal";
import {SectionTitle} from "./SectionTitle";
import FamilyBlocksBoard,{useFamilyBlockEditor} from "./FamilyBlocksBoard";
import {activeFamilyBlocks,blockForPlacement,ensureDefaultFamilyBlocks,foundationalPeriodBlocks,linkFoundationalPeriods,applyFamilyBlockPlan,validateFamilyBlockPlan,moveFamilyBlockOccurrence,moveFamilyBlockDayOccurrence,resolveFamilyBlockDay,scopedFamilyBlockInput,replaceFamilyBlockSpacing,type BlockGroup,type FamilyBlock} from "./family-blocks.mjs";
import {CLOCK_SCALE,clockMinute,clockValue,clockLabel,weeklyClockWindow,timetablePeriods,setTimetableStart,elapsedClock} from "./timetable.mjs";
import DailyPrintPreview from "./DailyPrintPreview";
import AgendaPrintPreview from "./AgendaPrintPreview";
import BuilderWeeklyPrint from "./BuilderWeeklyPrint";
import type {Day} from "./sample-catalog-client";
import {Printer,ChartNoAxesColumn} from "lucide-react";
import {laneOpenings,openingMoveTargets,openingSplitTargets,editBoundedOpenSpace,resetSpacing,reconcileDailySpacing,type OpenSpaceSource,type DailySpacing} from "./daily-spacing.mjs";
import {moveDailyOccurrence,insertDailyOpening} from "./daily-movement.mjs";
import {customPlacementCount,removeCustomActivity,editCustomActivity,registerCustomActivity} from "./custom-activity-management.mjs";
import {resolveDailyAlignment,dailyOrderReview,dailyOrderPreview,applyDailyOrderReview,teacherGuidedOverlaps,teacherOverlapKey,teacherOverlapMinutes} from "./daily-alignment.mjs";
import {AlignJustify,ListTree,Plus,Split} from "lucide-react";
import {fitSchedulingToolbar,LoopActivityLine,ResponsiveActivityRow,checklistDayPalette,checklistDayInk,checklistDayTones,type View,type ScheduleStyle,styleForView,styleViews,guidanceGlyph,agendaWeekGroups,PeriodFilterControls,ScheduleFormatSelector,ScheduleCounterpartLink,GridLessonBody,CompactLessonBody,ScheduleAppearanceToggle,useScheduleAppearance} from "./SchedulePresentation";
import "./scheduling.css";
import "./samples/samples.css";

// Keep the draft local: changing text must not re-render and remeasure every schedule row.
function PlanningNotesEditor({initialText,onSave,onCancel}:{initialText:string;onSave:(text:string)=>void;onCancel:()=>void}){
 const [text,setText]=useState(initialText);
 return <form className="sc-planning-content-edit" onSubmit={e=>{e.preventDefault();onSave(text);}}><textarea autoFocus rows={5} aria-label="Notes" placeholder="Write a goal, reminder or thought…" value={text} onChange={e=>setText(e.target.value)}/><div><button type="button" onClick={onCancel}>Cancel</button><button type="submit">Save</button></div></form>;
}
type SectionWidth=2|3|4|6;
type PlanningKind="notes"|"checklist"|"bullets";
type PlanningView="Student"|"Loop"|"Checklist"|"Agenda";
const agendaDayParent=(studentId:string,day:string)=>"agenda-day:"+JSON.stringify([studentId,day]);
type PlanningSection={id:string;title:string;kind:PlanningKind;view:PlanningView;parentId:string|null;color:string;notes:string;items:{id:string;text:string;done:boolean}[]};
type PlanningDraft=Pick<PlanningSection,"title"|"kind"|"view"|"parentId"|"color">&{instructions?:string};
type LayoutDragProps=Pick<HTMLAttributes<HTMLElement>,"draggable"|"onDragStart"|"onDragEnd"|"onKeyDown">;
const checklistSectionNeutral="#d2d6d2";
type ChecklistLayout={position:"auto"|"right"|"bottom"};
const defaultChecklistLayout:ChecklistLayout={position:"auto"};
const sectionWidths:{value:SectionWidth;label:string}[]=[{value:6,label:"Full width"},{value:4,label:"Two-thirds"},{value:3,label:"Half"},{value:2,label:"One-third"}];

type Row=Activity["recommendations"][number];
type CustomDraft={title:string;minutes:string;weekly:string;guidance:Guidance;studentIds:string[]};
const customWeekly=(value:string)=>value.trim()===""?undefined:Number(value);
const validCustomWeekly=(weekly:number|undefined)=>weekly===undefined||Number.isInteger(weekly)&&weekly>=1&&weekly<=99;
type DeskCustomDraft=CustomDraft&{section:"Morning"|"Afternoon";arrangement:"Combined"|"Separate";notice:string};
const id=()=>crypto.randomUUID();

function EditorChoice({label,value,options,onChange}:{label:string;value:string;options:{value:string;label:string;disabled?:boolean}[];onChange:(value:string)=>void}){
 const ref=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{const close=(e:PointerEvent)=>{if(ref.current?.open&&!ref.current.contains(e.target as Node))ref.current.open=false;};const escape=(e:KeyboardEvent)=>{if(e.key==="Escape"&&ref.current?.open){ref.current.open=false;ref.current.querySelector("summary")?.focus();}};document.addEventListener("pointerdown",close);document.addEventListener("keydown",escape);return()=>{document.removeEventListener("pointerdown",close);document.removeEventListener("keydown",escape);};},[]);
 return <details ref={ref} className="sc-format-menu sc-editor-choice"><summary aria-label={label}>{options.find(o=>o.value===value)?.label}<span className="sc-chevron" aria-hidden="true"/></summary><div className="sc-format-options">{options.map(o=><button key={o.value} type="button" disabled={o.disabled} aria-pressed={o.value===value} onClick={()=>{onChange(o.value);if(ref.current){ref.current.open=false;ref.current.querySelector("summary")?.focus();}}}><span>{o.label}</span>{o.value===value&&<span aria-hidden="true">✓</span>}</button>)}</div></details>;
}

function ScheduleLoading(){
 return <div className="sc-page"><h1>Schedule Builder</h1><p className="lead">Opening your schedule…</p></div>;
}

export default function SchedulingPage(){
 return <Suspense fallback={<ScheduleLoading/>}><ScheduleEntry/></Suspense>;
}

function ScheduleEntry(){
 const {userId,status,getAccessToken}=usePlannerAuth();
 const plan=useDemoPlan();
 const key=schedulingPreferenceKey(userId);
 const [loaded,setLoaded]=useState<{key:string|null;preferences:ScheduleViewPreferences}|null>(null);
 useEffect(()=>{
  if(status==="checking")return;
  let preferences=normalizeSchedulePreferences(null);
  try{preferences=readSchedulePreferences(window.localStorage,key);}catch{/* unavailable storage */}
  setLoaded({key,preferences});
 },[key,status]);
 // Wait for the account-specific preference before mounting so defaults cannot overwrite it.
 if(status==="checking"||!loaded||loaded.key!==key)return <ScheduleLoading/>;
 if(workingScheduleEnabled&&status==="signed-in"&&userId){
  if(!plan.confirmedSinceLoad)return plan.error?<div className="notice" role="alert"><p>Connect to your saved plan before opening your schedule.</p><button type="button" onClick={()=>void plan.refresh()}>Try again</button></div>:<ScheduleLoading/>;
  return <WorkingScheduleEntry key={userId} member={userId} getAccessToken={getAccessToken} preferenceKey={key} savedPreferences={loaded.preferences}/>;
 }
 return <SchedulingBuilder key={key??"public"} preferenceKey={key} savedPreferences={loaded.preferences}/>;
}

function WorkingScheduleEntry({member,getAccessToken,preferenceKey,savedPreferences}:{member:string;getAccessToken:()=>Promise<string|null>;preferenceKey:string|null;savedPreferences:ScheduleViewPreferences}){
 const [store,setStore]=useState<ScheduleStore|null>(null);
 useEffect(()=>{
  const next=getWorkingScheduleStore(member,getAccessToken);
  // A dashboard prefetch may already be in flight; subscribe immediately instead of waiting twice.
  void next.ensureLoaded();
  setStore(next);
 },[member,getAccessToken]);
 if(!store)return <ScheduleLoading/>;
 return <WorkingScheduleWorkspace store={store} preferenceKey={preferenceKey} savedPreferences={savedPreferences}/>;
}

function WorkingScheduleWorkspace({store,preferenceKey,savedPreferences}:{store:ScheduleStore;preferenceKey:string|null;savedPreferences:ScheduleViewPreferences}){
 const saved=useSyncExternalStore(store.subscribe,store.getSnapshot,store.getSnapshot);
 if(saved.phase==="loading"||saved.phase==="idle")return <ScheduleLoading/>;
 if(!saved.draft)return <div className="notice" role="alert"><p>{saved.error??"Your saved schedule is unavailable."}</p><button type="button" onClick={()=>void store.load()}>Try again</button></div>;
 function downloadRecovery(){
  const latest=store.getSnapshot().draft;if(!latest)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(latest,null,2)],{type:"application/json"}));
  const a=document.createElement("a");a.href=url;a.download="alveary-working-schedule-recovery.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <>
  {saved.error&&<div className="notice" role="alert"><p>{saved.error}</p>{saved.conflict?<><button type="button" onClick={downloadRecovery}>Download unsaved draft</button>{" "}<button type="button" onClick={()=>{if(window.confirm("Reload the saved schedule and discard this tab’s unsaved changes?"))void store.load(true);}}>Reload saved schedule</button></>:<button type="button" onClick={()=>void store.retry()}>Try again</button>}</div>}
  <SchedulingBuilder key={saved.epoch} preferenceKey={preferenceKey} savedPreferences={savedPreferences} initialDraft={saved.draft} workingStore={store} blocksAvailable={saved.familyBlocks}/>
 </>;
}

function SchedulingBuilder({preferenceKey,savedPreferences,initialDraft,workingStore,blocksAvailable=true}:{preferenceKey:string|null;savedPreferences:ScheduleViewPreferences;initialDraft?:WorkingDraft;workingStore?:ScheduleStore;blocksAvailable?:boolean}){
 const draft=useRef(initialDraft??emptyWorkingDraft()).current;
 const entryParams=useSearchParams(),requestedStyle=entryParams.get("style"),requestedView=entryParams.get("view");
 const initialPreferences=useRef(scheduleEntryPreferences(requestedStyle,savedPreferences,requestedView)).current;
 const previousEntry=useRef({style:requestedStyle,view:requestedView});
 const [scheduleAppearance,setScheduleAppearance]=useScheduleAppearance(preferenceKey);
 const {courses:catalog}=useCurriculum(),plan=useDemoPlan();
 const compareSubjects=useMemo(()=>schedulingSubjectComparator(catalog.courses),[catalog.courses]);
 const {activities:curriculumActivities,issues}=useMemo(()=>resolveActivities(catalog,plan),[catalog,plan]);
 const pageRef=useRef<HTMLDivElement>(null);
 const toolbarRef=useRef<HTMLDivElement>(null);
 const formatMenuRef=useRef<HTMLDetailsElement>(null);
 const weeklyScrollLeft=useRef(0);
 const weeklyScrollNodes=useRef(new Map<string,HTMLDivElement>());
 function syncWeeklyScroll(source:HTMLDivElement){
  const left=source.scrollLeft;
  if(Math.abs(weeklyScrollLeft.current-left)<1)return;
  weeklyScrollLeft.current=left;
  weeklyScrollNodes.current.forEach(node=>{if(node!==source&&Math.abs(node.scrollLeft-left)>=1)node.scrollLeft=left;});
 }
 function registerWeeklyScroll(studentId:string,node:HTMLDivElement|null){
  if(!node){weeklyScrollNodes.current.delete(studentId);return;}
  weeklyScrollNodes.current.set(studentId,node);
  if(Math.abs(node.scrollLeft-weeklyScrollLeft.current)>=1)node.scrollLeft=weeklyScrollLeft.current;
 }
 useEffect(()=>{
  const dismiss=(e:PointerEvent)=>{const menu=formatMenuRef.current;if(menu?.open&&!menu.contains(e.target as Node))menu.open=false;};
  const escape=(e:KeyboardEvent)=>{const menu=formatMenuRef.current;if(e.key==="Escape"&&menu?.open){menu.open=false;menu.querySelector("summary")?.focus();}};
  document.addEventListener("pointerdown",dismiss);document.addEventListener("keydown",escape);
  return()=>{document.removeEventListener("pointerdown",dismiss);document.removeEventListener("keydown",escape);};
 },[]);
 useEffect(()=>{
  const page=pageRef.current,toolbar=toolbarRef.current,header=document.querySelector(".shell-topbar");
  if(!page||!toolbar)return;
  let active=true;
  const measure=()=>{
   if(!active)return;
   fitSchedulingToolbar(toolbar);
   page.style.setProperty("--sc-shell-top",Math.ceil(header?.getBoundingClientRect().height??0)+"px");
   page.style.setProperty("--sc-toolbar-height",Math.ceil(toolbar.getBoundingClientRect().height)+"px");
  };
  measure();const observer=new ResizeObserver(measure);observer.observe(toolbar);if(header)observer.observe(header);
  // View switches, print availability and review counts can change the intrinsic width without resizing the page.
  const contentObserver=new MutationObserver(measure);
  contentObserver.observe(toolbar,{childList:true,subtree:true,characterData:true});
  document.fonts?.ready.then(measure);
  return()=>{active=false;observer.disconnect();contentObserver.disconnect();};
 },[]);
 const [view,setView]=useState<View>(initialPreferences.view==="Blocks"&&!blocksAvailable?"Timetable":initialPreferences.view),[student,setStudent]=useState("");
 const [lastGridView,setLastGridView]=useState<"Weekly"|"Daily">(initialPreferences.lastGridView),[lastChecklistView,setLastChecklistView]=useState<"Weekly Planner"|"Term Agenda">(initialPreferences.lastChecklistView);
 const [lastTimeView,setLastTimeView]=useState<"Timetable"|"Blocks">(initialPreferences.lastTimeView);
 const scheduleStyle=styleForView(view);
 function chooseScheduleView(next:View){
  if(next==="Blocks"&&!blocksAvailable)return;
  setEditing(null);setView(next);
  if(next==="Weekly"||next==="Daily")setLastGridView(next);
  else if(next==="Weekly Planner"||next==="Term Agenda")setLastChecklistView(next);
  else if(next==="Timetable"||next==="Blocks")setLastTimeView(next);
 }
 function chooseStyle(next:ScheduleStyle){chooseScheduleView(next==="Grid"?lastGridView:next==="Checklist"?lastChecklistView:next==="Time"?(lastTimeView==="Blocks"&&!blocksAvailable?"Timetable":lastTimeView):"Loop");}
 // One-shot dashboard style and counterpart view requests must not override
 // later manual selections or trigger a route reload when consumed.
 useEffect(()=>{
  const style=requestedStyle;
  if(previousEntry.current.style!==style||previousEntry.current.view!==requestedView){
   previousEntry.current={style,view:requestedView};
   const exact=resolveScheduleEntryView(requestedView);
   if(exact)chooseScheduleView(exact==="Blocks"&&!blocksAvailable?"Timetable":exact);
   else if(style==="grid")chooseStyle("Grid");
   else if(style==="checklist")chooseStyle("Checklist");
   else if(style==="time")chooseStyle("Time");
   else if(style==="loops")chooseStyle("Loops");
  }
  if(!style&&!requestedView)return;
  const cleaned=consumeScheduleEntryStyle(window.location.href);
  if(cleaned!==null)window.history.replaceState(null,"",cleaned);
 },[requestedStyle,requestedView]);
 const [clockMorning,setClockMorning]=useState(initialPreferences.clockMorning),[clockAfternoon,setClockAfternoon]=useState(initialPreferences.clockAfternoon);
 const [timetableDay,setTimetableDay]=useState("");
 const [timeEditor,setTimeEditor]=useState<{placementId:string;value:string;error:string}|null>(null);
 const [periodFilter,setPeriodFilter]=useState<SchedulePeriodFilter>(initialPreferences.periodFilter);
 const totalPreference=useDailyTotalPreference(preferenceKey?preferenceKey+":daily-totals":null);
 const sectionPreference=useSectionTimeDisplayPreference(preferenceKey?preferenceKey+":section-totals":null);
 const showMorning=periodFilter!=="Afternoon",showAfternoon=periodFilter!=="Morning";
 const [enabledDays,setEnabledDays]=useState<string[]>(draft.enabledDays);
 const [hiddenDays,setHiddenDays]=useState<string[]>(draft.hiddenDays);
 const [desk,setDesk]=useState(initialPreferences.desk),[choices,setChoices]=useState<Record<string,string>>(draft.choices),[practice,setState]=useState(()=>draft.practice);
 const activities=useMemo(()=>[...curriculumActivities,...resolveCustomActivities(practice.customActivities??[],plan.students)],[curriculumActivities,practice.customActivities,plan.students]);
 const [pinned,setPinned]=useState<Activity[]|null>(null);
 const [activeBatch,setActiveBatch]=useState("");
 const schoolDays=allDays.filter(d=>enabledDays.includes(d));
 const weekdays=schoolDays.filter(d=>!hiddenDays.includes(d));
 useEffect(()=>{
  if(blocksAvailable&&(view==="Blocks"||view==="Timetable")&&schoolDays.length)setState(s=>linkFoundationalPeriods(ensureDefaultFamilyBlocks(s,schoolDays,clockMorning,clockAfternoon),clockMorning,clockAfternoon));
 },[blocksAvailable,view,practice.blocks,practice.weekday,enabledDays,clockMorning,clockAfternoon]);
 const [boardLayouts,setBoardLayouts]=useState<Record<string,ColumnLayout>>(draft.boardLayouts);
 const [planningSections,setPlanningSections]=useState<PlanningSection[]>(draft.planningSections);
 const seededChecklistStudents=useRef(new Set<string>(draft.seededChecklistStudents));
 const [checklistDayColors,setChecklistDayColors]=useState<Record<string,string>>(initialPreferences.checklistDayColors);
 const [checklistLayouts,setChecklistLayouts]=useState<Record<string,ChecklistLayout>>(draft.checklistLayouts);
 const [planningDraft,setPlanningDraft]=useState<PlanningDraft>({title:"",kind:"notes",view:"Student",parentId:null,color:"#babbac"});
 const [planningPaletteOpen,setPlanningPaletteOpen]=useState(false);
 const [planningContentDraft,setPlanningContentDraft]=useState<{sectionId:string;itemId?:string;text:string}|null>(null);
 const [loopInstructions,setLoopInstructions]=useState<Record<string,string>>(draft.loopInstructions);
 const [instructionDraft,setInstructionDraft]=useState<{key:string;text:string;location?:string}|null>(null);
 const [panelColumns,setPanelColumns]=useState<Record<string,"auto"|"one"|"two">>(draft.panelColumns);
 const [panelDrag,setPanelDrag]=useState<{sid:string;id:string}|null>(null);
 const [panelTarget,setPanelTarget]=useState("");
 const [loopNames,setLoopNames]=useState<Record<string,string>>({});
 const [loopDraftStyles,setLoopDraftStyles]=useState<Record<string,"header"|"full">>({});
 const [editPalette,setEditPalette]=useState<string|null>(null);
 const [loopDefaultStyles,setLoopDefaultStyles]=useState<Record<string,"header"|"full">>(draft.loopDefaultStyles);
 const [loopDraftColors,setLoopDraftColors]=useState<Record<string,string>>({});
 const [creatingLoop,setCreatingLoop]=useState<string|null>(null);
 const [loopDraftArrangement,setLoopDraftArrangement]=useState<"Combined"|"Separate">("Separate");
 const [loopDraftStudents,setLoopDraftStudents]=useState<string[]>([]);
 const [createPaletteOpen,setCreatePaletteOpen]=useState(false);
 const [confirmation,setConfirmation]=useState<{title:string;message:string;action:string;apply:()=>void}|null>(null);
 const [settingsPage,setSettingsPage]=useState<"menu"|"days"|"cards"|"students">("menu");
 const [studentOrder,setStudentOrder]=useState<string[]>(draft.studentOrder);
 const studentOrderDrag=useRef<string|null>(null);
 const [studentOrderTarget,setStudentOrderTarget]=useState("");
 const [cardDetails,setCardDetails]=useState(initialPreferences.cardDetails);
 const [showConflicts,setShowConflicts]=useState(initialPreferences.showConflicts);
 const supportsConflicts=view==="Weekly"||view==="Daily"||view==="Term Agenda"||view==="Timetable";
 const conflictsVisible=supportsConflicts&&showConflicts;
 const [crossLaneReview,setCrossLaneReview]=useState<{scope:"main"|"agenda";day:string;section:string;studentId:string}|null>(null);
 useEffect(()=>{setCrossLaneReview(null);},[view,student,showConflicts,periodFilter]);
 // The builder mounts after account-scoped preferences load; hydrate dismissals before the first review.
 function overlapPreferenceStorage(){try{return window.localStorage;}catch{return null;}}
 const [dismissedTeacherOverlaps,setDismissedTeacherOverlaps]=useState<Set<string>>(()=>readDismissedTeacherOverlaps(overlapPreferenceStorage(),preferenceKey));
 function dismissTeacherOverlaps(keys:string[]){
  setDismissedTeacherOverlaps(rememberDismissedTeacherOverlaps(overlapPreferenceStorage(),preferenceKey,dismissedTeacherOverlaps,keys));
 }
 type Card=WeekdayPlacement|LoopEntry;
 type Source={card:Card;activity:Activity;rowId:string};
 const [roster,setRoster]=useState<Source|null>(null);
 const [requests,setRequests]=useState<(Source&{studentId:string;id:string})[]>([]);
 type Notice={identity:string;studentId:string;reason:string;loop:boolean;title:string};
 const [notices,setNotices]=useState<Notice[]>([]);
 const [accepted,setAccepted]=useState<Set<string>>(new Set());
 const [reviewRequested,setReviewOnly]=useState(false);
 const [editing,setEditing]=useState<string|null>(null);
 const [loopMenuStage,setLoopMenuStage]=useState<"students"|"main"|"move"|"remove"|"destination"|"guidance">("main");
 const [loopMoveAmount,setLoopMoveAmount]=useState<"one"|"all">("all");
 const [showTotals,setShowTotals]=useState(false);
 const [showPrint,setShowPrint]=useState(false);
 const printTrigger=useRef<HTMLButtonElement|null>(null);
 function closePrint(){setShowPrint(false);requestAnimationFrame(()=>printTrigger.current?.focus({preventScroll:true}));}
 
 const [quickLook,setQuickLook]=useState<{day:string;studentId:string;mode?:"week";surface?:"Blocks"|"Timetable"}|null>(null);
 const quickLookOpener=useRef<HTMLButtonElement|null>(null),quickLookClose=useRef<HTMLButtonElement|null>(null),timeSummaryTrigger=useRef<HTMLButtonElement|null>(null);
 const quickLookScroll=useRef<{x:number;y:number;ancestors:{node:HTMLElement;top:number;left:number}[]}|null>(null);
 useEffect(()=>{if(quickLook)quickLookClose.current?.focus({preventScroll:true});},[quickLook]);
 const [closedSubjects,setClosedSubjects]=useState<string[]>([]);
 const [deskClosed,setDeskClosed]=useState<string[]>([]);
 const [pickerChoices,setPickerChoices]=useState<Record<string,string>>({});
 const [showCompleted,setShowCompleted]=useState(initialPreferences.showCompleted);
 const [picker,setPicker]=useState<{day?:string;section?:string;loopId?:string;studentId:string;opening?:OpenSpaceSource;chooseStudent?:boolean;startMinute?:number;blockId?:string|null}|null>(null);
 const [pickerSearch,setPickerSearch]=useState("");
 const [pickerNotice,setPickerNotice]=useState("");
 const [customDraft,setCustomDraft]=useState<CustomDraft|null>(null);
 const [deskCustomDraft,setDeskCustomDraft]=useState<DeskCustomDraft|null>(null);
 const [customRoster,setCustomRoster]=useState<{key:string;title:string;studentIds:string[];arrangement:"Combined"|"Separate";notice:string}|null>(null);
 useEffect(()=>{setCustomDraft(null);},[picker]);


 const brandPalette:[string,string[]][]=[["Dark Green",["#596e5e","#7b8b7f","#9da89f","#bdc5bf"]],["Light Green",["#adb58f","#bec5a6","#ced3bc","#dee1d2"]],["Tan",["#babbac","#cecfbd","#e0e1d2","#e8e9e2"]],["Cream",["#f4eed9","#f6f2e1","#faf7ed","#fbfbf9"]],["Black",["#262b26","#3b413b","#505650","#666d66","#d2d6d2","#e5e8e5"]],["Grey",["#f4f6fa"]]];
 const defaultLoopColors=["#596e5e","#adb58f","#babbac","#7b8b7f","#bec5a6","#666d66"];

 const [loopChecks,setLoopChecks]=useState<Record<string,boolean>>({});
 const [weekdayChecks,setWeekdayChecks]=useState<Record<string,boolean>>({});
 const [splitGroups,setSplitGroups]=useState<Record<string,string[]>>(draft.splitGroups);
 const [panelAppearance,setPanelAppearance]=useState<Record<string,{color?:string;style?:"full"|"header";title?:string}>>(draft.panelAppearance);
 const panelKey=(loopId:string,sid:string|null|undefined)=>"loop:"+loopId+":"+sid;
 const groupedRows=(rows:LoopEntry[],loopId:string,sid:string|null|undefined)=>groupLoopInstances(rows,splitGroups[panelKey(loopId,sid)]??[]);
 const dailyTitle=(sid:string|null|undefined)=>panelAppearance[panelKey(dailyWorkId,sid)]?.title??"Daily work";
 const [loopTiming,setLoopTiming]=useState<Record<string,{mode:"none"|"budget"|"range"|"average";minutes:number}>>(draft.loopTiming);
 const [dailyDensity,setDailyDensity]=useState<"compact"|"expanded">(initialPreferences.dailyDensity);
 const [loopOrientation,setLoopOrientation]=useState<"Student"|"Loop">(initialPreferences.loopOrientation);
 // Only display preferences are persisted here. Draft placements and tracker completion remain separate.
 useEffect(()=>{
  if(!preferenceKey)return;
  try{writeSchedulePreferences(window.localStorage,preferenceKey,{view,lastGridView,lastChecklistView,lastTimeView,loopOrientation,desk,periodFilter,dailyDensity,cardDetails,showConflicts,showCompleted,checklistDayColors,clockMorning,clockAfternoon});}catch{/* optional browser storage */}
 },[preferenceKey,view,lastGridView,lastChecklistView,lastTimeView,loopOrientation,desk,periodFilter,dailyDensity,cardDetails,showConflicts,showCompleted,checklistDayColors,clockMorning,clockAfternoon]);
 // Persist original (including currently unassigned/held) placements, not the filtered UI.
 // Completion marks are deliberately excluded from the recurring working schedule.
 useEffect(()=>{
  if(!workingStore)return;
  workingStore.stage({version:1,practice,choices,enabledDays,hiddenDays,boardLayouts,planningSections:planningSections.map(section=>({...section,items:section.items.map(item=>({...item,done:false}))})),seededChecklistStudents:[...seededChecklistStudents.current],checklistLayouts,loopInstructions,panelColumns,loopDefaultStyles,studentOrder,splitGroups,panelAppearance,loopTiming});
 },[workingStore,practice,choices,enabledDays,hiddenDays,boardLayouts,planningSections,checklistLayouts,loopInstructions,panelColumns,loopDefaultStyles,studentOrder,splitGroups,panelAppearance,loopTiming]);
 const [dropTarget,setDropTarget]=useState("");
 const [menuPosition,setMenuPosition]=useState({top:0,left:0,width:220,color:""});
 const cardAnchor=useRef<HTMLButtonElement|null>(null),loopEditAnchor=useRef<HTMLButtonElement|null>(null),timetableMenuAnchor=useRef<HTMLButtonElement|null>(null);
 useEffect(()=>{
  if(!editing||!cardAnchor.current)return;
  const frame=requestAnimationFrame(()=>menuRef.current?.querySelector<HTMLElement>(/^card-time:(main|daily|quick|quick-day):/.test(editing)?"input":"button,select")?.focus({preventScroll:true}));
  return ()=>cancelAnimationFrame(frame);
 },[editing,loopMenuStage]);
 const menuRef=useRef<HTMLDivElement|null>(null);
 useEffect(()=>{
  if(!editing?.startsWith("timetable-"))return;
  const frame=requestAnimationFrame(()=>menuRef.current?.querySelector<HTMLElement>("input,button[aria-pressed=true],button")?.focus({preventScroll:true}));
  return ()=>cancelAnimationFrame(frame);
 },[editing]);
 // Loop editors use the same fixed portal as other menus, with height-aware placement.
 useEffect(()=>{
  if(!editing?.startsWith("loop-edit:"))return;
  const anchor=loopEditAnchor.current,popup=menuRef.current;
  if(!anchor||!popup)return;
  const reposition=()=>{
   const rect=anchor.getBoundingClientRect();
   if(!anchor.isConnected||rect.bottom<=0||rect.top>=window.innerHeight){if(document.activeElement instanceof HTMLElement&&popup.contains(document.activeElement))document.activeElement.blur();setEditing(null);return;}
   const next=fitLoopEditor(rect,window.innerWidth,window.innerHeight,popup.scrollHeight+2);
   setMenuPosition(old=>old.top===next.top&&old.left===next.left&&old.width===next.width?old:{...old,...next});
  };
  reposition();
  const inner=popup.querySelector(".sc-loop-edit-fields"),observer=new ResizeObserver(reposition);
  if(inner)observer.observe(inner);
  const frame=requestAnimationFrame(()=>popup.querySelector<HTMLElement>("input,select,button")?.focus({preventScroll:true}));
  window.addEventListener("resize",reposition);window.addEventListener("scroll",reposition,true);
  return()=>{cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener("resize",reposition);window.removeEventListener("scroll",reposition,true);};
 },[editing]);
 useEffect(()=>{if(!editing)return;const close=(e:PointerEvent)=>{if(roster&&(e.target as Element)?.closest?.(".floating-choice-menu"))return;if(!menuRef.current?.contains(e.target as Node)&&!(e.target as Element)?.closest?.(".sc-more,.sc-gap-split-trigger,.sc-checklist-day-color,.sc-timetable-day-trigger")){if(editing.startsWith("loop-edit:")&&document.activeElement instanceof HTMLElement&&menuRef.current?.contains(document.activeElement))document.activeElement.blur();setEditing(null);}};const key=(e:KeyboardEvent)=>{
   if(e.key!=="Escape"||document.querySelector(".floating-choice-menu:not(.sc-card-roster)"))return;
   if(roster){setRoster(null);setLoopMenuStage("main");}
   else if(loopMenuStage!=="main")setLoopMenuStage("main");
   else {if(editing.startsWith("loop-edit:")){if(document.activeElement instanceof HTMLElement&&menuRef.current?.contains(document.activeElement))document.activeElement.blur();loopEditAnchor.current?.focus({preventScroll:true});}else if(editing.startsWith("timetable-"))timetableMenuAnchor.current?.focus({preventScroll:true});else cardAnchor.current?.focus({preventScroll:true});setEditing(null);}
  };const scroll=(e:Event)=>{
   if(roster||editing.startsWith("loop-edit:"))return;
   if(cardAnchor.current?.isConnected&&e.type==="scroll"){
    const rect=cardAnchor.current.getBoundingClientRect();
    if(rect.top>=0&&rect.bottom<=window.innerHeight&&Math.abs(Math.max(8,Math.min(window.innerWidth-menuPosition.width-8,rect.left))-menuPosition.left)<1&&Math.abs(Math.max(8,Math.min(window.innerHeight-360,rect.bottom+4))-menuPosition.top)<1)return;
   }if(e.target instanceof Node&&menuRef.current?.contains(e.target))return;setEditing(null);};document.addEventListener("pointerdown",close);document.addEventListener("keydown",key);window.addEventListener("resize",scroll);window.addEventListener("scroll",scroll,true);return()=>{document.removeEventListener("pointerdown",close);document.removeEventListener("keydown",key);window.removeEventListener("resize",scroll);window.removeEventListener("scroll",scroll,true);};},[editing,roster,loopMenuStage,menuPosition]);
 const drag=useRef<{kind:"weekday"|"loop"|"activity"|"group";id:string;keys?:string[]}|null>(null);
 const [dragging,setDragging]=useState(false);
 const [dailyMoveNotice,setDailyMoveNotice]=useState("");
 const gapDrag=useRef<OpenSpaceSource|null>(null);
 const [gapDragging,setGapDragging]=useState(false);
 const [gapEditor,setGapEditor]=useState<{source:OpenSpaceSource;target:string}|null>(null);
 const [orderReview,setOrderReview]=useState<{day:string;section:string}|null>(null);
 const [orderReviewChoice,setOrderReviewChoice]=useState("");
 const orderReviewOpener=useRef<HTMLButtonElement|null>(null),orderReviewClose=useRef<HTMLButtonElement|null>(null);
 useEffect(()=>{if(orderReview)orderReviewClose.current?.focus({preventScroll:true});},[orderReview]);
 const [splitMinutes,setSplitMinutes]=useState("");
 // Escape dismisses only the topmost active editor, not the underlying preview.
 useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key!=="Escape"||editing||confirmation||document.querySelector(".floating-choice-menu"))return;if(orderReview)closeOrderReview();else if(gapEditor)setGapEditor(null);else if(showPrint)closePrint();else if(customRoster)setCustomRoster(null);else if(deskCustomDraft)setDeskCustomDraft(null);else if(picker)setPicker(null);else if(quickLook)closeQuickLook();else setShowTotals(false);};document.addEventListener("keydown",close);return()=>document.removeEventListener("keydown",close);},[editing,confirmation,orderReview,gapEditor,picker,quickLook,customRoster,deskCustomDraft,showPrint]);

 useEffect(()=>{if(!editing)setRoster(null);},[editing]);
 useEffect(()=>{
  if(!requests.length)return;
  let next=practice,picks=choices;
  const alerts:Notice[]=[];
  for(const req of requests){
   const {identity,title}=req.activity;
   const target=activities.find(a=>a.identity===identity&&a.studentId===req.studentId);
   const result=placeAssignment(next,picks,target,req.card,req.rowId,req.id);
   next=result.state;
   picks=result.choices;
   if(result.reason)alerts.push({identity,title,studentId:req.studentId,reason:result.reason,loop:"loopId" in req.card});
  }
  setState(next);
  setChoices(picks);
  setNotices(old=>old.filter(n=>!requests.some(r=>r.studentId===n.studentId&&r.activity.identity===n.identity)).concat(alerts));
  setRequests([]);
 },[requests,activities,practice,choices]);
 const orderedStudents=orderStudents(plan.students,studentOrder);
 const shownStudents=orderedStudents.filter(s=>!student||s.id===student);
 useEffect(()=>{
  if(view!=="Weekly Planner")return;
  const fresh=plan.students.filter(s=>!seededChecklistStudents.current.has(s.id));
  if(!fresh.length)return;
  fresh.forEach(s=>seededChecklistStudents.current.add(s.id));
  const defaults:{title:string;kind:PlanningKind}[]=[{title:"Goals",kind:"checklist"},{title:"Priorities",kind:"checklist"},{title:"Notes",kind:"notes"}];
  setPlanningSections(old=>[...old,...fresh.flatMap(s=>defaults.map((entry,i):PlanningSection=>({...entry,id:"checklist-default:"+s.id+":"+i,view:"Checklist",parentId:s.id,color:checklistSectionNeutral,notes:"",items:[]})))]);
 },[view,plan.students]);
 function reorderStudents(source:string,target:string){
  setStudentOrder(old=>moveStudent(orderStudents(plan.students,old).map(s=>s.id),source,target));
 }
 function studentOrderDrop(sid:string){
  return {onDragOver:(e:DragEvent)=>{if(!studentOrderDrag.current)return;e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect="move";setStudentOrderTarget(sid);},
   onDragLeave:()=>setStudentOrderTarget(v=>v===sid?"":v),
   onDrop:(e:DragEvent)=>{const source=studentOrderDrag.current;if(!source)return;e.preventDefault();e.stopPropagation();reorderStudents(source,sid);studentOrderDrag.current=null;setStudentOrderTarget("");}};
 }
 function studentOrderSettings(){
  return <><strong>Student Order</strong><small>Arrange students in the order you prefer to see them in your schedules.</small>
   <div className="sc-student-order-list">{orderedStudents.map((s,i)=><div key={s.id} className={"sc-student-order-row"+(studentOrderTarget===s.id?" is-target":"")} {...studentOrderDrop(s.id)}>
    <span className="sc-student-order-grip" draggable title="Drag to reorder" onDragStart={e=>{studentOrderDrag.current=s.id;e.dataTransfer.setData("text/plain",s.id);e.dataTransfer.effectAllowed="move";}} onDragEnd={()=>{studentOrderDrag.current=null;setStudentOrderTarget("");}}>⠿</span>
    <span>{s.displayName}</span>
    <button type="button" disabled={i===0} aria-label={"Move "+s.displayName+" earlier"} onClick={()=>reorderStudents(s.id,orderedStudents[i-1].id)}><ArrowUp size={14}/></button>
    <button type="button" disabled={i===orderedStudents.length-1} aria-label={"Move "+s.displayName+" later"} onClick={()=>reorderStudents(s.id,orderedStudents[i+1].id)}><ArrowDown size={14}/></button>
   </div>)}</div>
   <button type="button" onClick={()=>setStudentOrder([])}>Restore default order</button></>;
 }
 const visible=activities.filter(a=>!student||a.studentId===student||(view!=="Loop"&&a.scheduleOnly&&a.arrangement==="Combined"&&activities.some(peer=>peer.identity===a.identity&&peer.studentId===student)));
 const rowsFor=(a:Activity):Row[]=>a.recommendations;
 const lookup=new Map(activities.flatMap(a=>rowsFor(a).map(r=>[intentKey(a.key,r.id),{a,r}] as const)));
 // Keep inactive placements in the practice draft for reassignment or
 // optimistic rollback, but exclude them from every board and time summary.
 const state={...practice,weekday:practice.weekday.filter(p=>lookup.has(p.key)),
  entries:practice.entries.filter(p=>lookup.has(p.key))};
 const held=practice.weekday.length+practice.entries.length-state.weekday.length-state.entries.length;
 const targetFor=(key:string,r:Row)=>state.intentions[key]?.weekly??r.weekly;
 const sharedCandidates=(list:Activity[]=activities):ConnectedCandidate[]=>list.flatMap(a=>{
  if(!["Ready","Choose recommendation"].includes(a.status))return [];
  const chosen=choices[a.key]??(a.recommendations.length===1?a.recommendations[0].id:a.recommendedIds.length===1?a.recommendedIds[0]:undefined);
  return a.recommendations.filter(r=>a.method!=="Choose one"||r.id===chosen).map(r=>{const key=intentKey(a.key,r.id);return {key,studentId:a.studentId,identity:a.identity,recommendationId:r.id,minutes:state.intentions[key]?.minutes??r.minutes??0,weekly:targetFor(key,r)};});
 });
 const sharedOptionsCache=new Map<string,ConnectedCandidate[][]>();
 const sharedOptions=(loopId:string,list:Activity[]=activities,draft=practice)=>{
  if(list===activities&&draft===practice){const cached=sharedOptionsCache.get(loopId);if(cached)return cached;}
  const options=commonLoopOptions(draft,loopId,combinedLoopMembers(draft,loopId),sharedCandidates(list));
  if(list===activities&&draft===practice)sharedOptionsCache.set(loopId,options);
  return options;
 };
 const sharedMatch=(loopId:string,key:string)=>sharedOptions(loopId).find(group=>group.some(c=>c.key===key));
 const available=(key:string,r:Row,loopId?:string)=>{
  if(loopId&&combinedLoopMembers(state,loopId).length)return !!sharedMatch(loopId,key);
  if(loopId)return loopAllows(state,loopId,studentForKey(key))&&remainingLoopInstances(state,key,targetFor(key,r))>0;
  const target=targetFor(key,r);
  return target==null||(r.weeklyPlus&&state.intentions[key]?.weekly==null)||state.weekday.filter(p=>p.key===key).length<target;
 };
 const selectedRows=(a:Activity)=>rowsFor(a).filter(r=>a.method!=="Choose one"||!choices[a.key]||r.id===choices[a.key]);
 const readyRow=(a:Activity,r:Row)=>["Ready","Choose recommendation"].includes(a.status)&&(state.intentions[intentKey(a.key,r.id)]?.minutes??r.minutes??0)>0;
 const loopDestinations=(key:string,r:Row)=>[{id:dailyWorkId,title:dailyTitle(studentForKey(key))},...state.loops].filter(l=>available(key,r,l.id));
 const deskAvailable=(key:string,r:Row)=>view==="Loop"?loopDestinations(key,r).length>0:available(key,r);
 const remaining=(a:Activity)=>showCompleted||!a.recommendations.length||selectedRows(a).some(r=>
  editing==="day:"+intentKey(a.key,r.id)||deskAvailable(intentKey(a.key,r.id),r));
 const signature=(keys:string[])=>JSON.stringify(keys.map(k=>[k,placementPattern(state.weekday,k)]));
 const differs=(keys:string[])=>keys.length>1&&new Set(keys.map(k=>JSON.stringify(placementPattern(state.weekday,k)))).size>1;
 const reviewIds=new Set(notices.map(n=>n.identity));
 let hasDayConflict=false;
 const allGroups=new Map<string,Activity[]>();
 for(const a of activities){
  const list=allGroups.get(a.identity)??[];
  list.push(a);
  allGroups.set(a.identity,list);
 }
 for(const [identity,list] of allGroups){
  if(list.length>1&&deskBatches(list,plan,choices,state).some(b=>differs(b.keys)&&!accepted.has(signature(b.keys)))){
   hasDayConflict=true;
   reviewIds.add(identity);
  }
 }
 // Return to the normal desk as soon as the last review item is resolved.
 const reviewOnly=reviewRequested&&reviewIds.size>0;
 useEffect(()=>{if(reviewRequested&&reviewIds.size===0)setReviewOnly(false);},[reviewRequested,reviewIds.size]);
 // Resolve against all students, not just those currently visible on the board.
 function cardKeys(key:string){
  const found=lookup.get(key);if(!found)return [key];
  return deskBatches(allGroups.get(found.a.identity)??[found.a],plan,choices,state).find(b=>b.keys.includes(key))?.keys??[key];
 }
 function updateCardIntent(keys:string[],patch:Intent){
  setState(s=>keys.reduce((next,k)=>changeIntent(next,k,patch),s));
 }
 function occurrenceIds(p:WeekdayPlacement){return combinedOccurrenceIds(state.weekday,cardKeys(p.key),p.id);}
 function moveCard(p:WeekdayPlacement,day:string,section:string){
  const ids=occurrenceIds(p);setState(s=>reconcileDailySpacing(s,ids.reduce((next,k)=>moveWeekday(next,k,day,section),s),ids,duration));
 }
 function removeCard(p:WeekdayPlacement){
  const ids=occurrenceIds(p);setState(s=>reconcileDailySpacing(s,ids.reduce((next,k)=>removeWeekday(next,k),s),ids,duration));
 }
 const byActivity=new Map<string,Activity[]>();
 for(const a of visible){
  if(reviewOnly&&!reviewIds.has(a.identity))continue;
  const group=byActivity.get(a.identity)??[];
  group.push(a);
  byActivity.set(a.identity,group);
 }
 if(pinned&&!byActivity.has(pinned[0].identity))byActivity.set(pinned[0].identity,[]);
 const deskSubjects=new Map<string,Map<string,Activity[]>>();
 const batchesById=new Map<string,ReturnType<typeof deskBatches>>();
 for(const [identity,group] of byActivity){
  const locked=pinned?.[0].identity===identity?pinned:null;
  const resolved=deskBatches(group,plan,choices,state);
  const batches=resolved.filter(batch=>
   reviewIds.has(identity)||batch.members.some(remaining)||editing==="time:group:"+batch.members[0].key||activeBatch===batch.members[0].key||
   (view!=="Loop"&&differs(batch.keys)&&!accepted.has(signature(batch.keys))));
  if(!locked&&!batches.length)continue;
  const subject=(locked??group)[0].subject;
  const groups=deskSubjects.get(subject)??new Map<string,Activity[]>();
  groups.set(identity,batches.flatMap(batch=>batch.members));
  deskSubjects.set(subject,groups);
  batchesById.set(identity,batches);
 }
 const canDay=(studentId:string)=>{const item=drag.current;if(!item||item.kind==="loop")return false;if(item.kind==="group")return !!item.keys?.some(k=>studentForKey(k)===studentId);if(item.kind==="weekday"&&item.keys?.length)return item.keys.some(id=>studentForKey(state.weekday.find(p=>p.id===id)?.key??"")===studentId);const key=item.kind==="activity"?item.id:state.weekday.find(p=>p.id===item.id)?.key;return !!key&&studentForKey(key)===studentId;};
 const canLoop=(studentId?:string,loopId=dailyWorkId)=>{const item=drag.current;if(!item||item.kind==="weekday"||item.kind==="group")return false;if(combinedLoopMembers(state,loopId).length)return item.kind==="activity"?!!sharedMatch(loopId,item.id):practice.entries.some(e=>e.loopId===loopId&&e.sessionId===item.id);const key=item.kind==="activity"?item.id:state.entries.find(p=>p.id===item.id)?.key;return !!key&&loopAllows(state,loopId,studentForKey(key))&&(!studentId||studentForKey(key)===studentId)&&(item.kind==="loop"||!!lookup.get(key)&&available(key,lookup.get(key)!.r,loopId));};
 const allowed=(key:string)=>!student||lookup.get(key)?.a.studentId===student;
 const duration=(key:string)=>state.intentions[key]?.minutes??lookup.get(key)?.r.minutes??0;
 const titleFor=(key:string)=>{const found=lookup.get(key);return found?found.a.title+(found.r.note?" — "+found.r.note:""):"Activity needs review";};
 const add=(key:string,r:Row,d?:string)=>{
  const section=state.intentions[key]?.section??(r.period==="_"?"Afternoon":"Morning");
  if(!deskAvailable(key,r))return;
  const newId=id();
  if(view==="Loop"){if(d&&combinedLoopMembers(state,d).length){addSharedActivity(d,key);return;}if(d&&available(key,r,d))setState(s=>allocateLoopInstances(s,newId,key,d,s.intentions[key]?.weekly??r.weekly));}
  else if(d)setState(s=>addWeekday(s,newId,key,d,section));
 };
 function startDrag(e:DragEvent,kind:"weekday"|"loop"|"activity"|"group",id:string,keys?:string[]){
  drag.current={kind,id,keys};setDailyMoveNotice("");setEditing(null);setDragging(true);e.dataTransfer.effectAllowed=(kind==="activity"||kind==="group")?"copy":"move";e.dataTransfer.setData("text/plain",id);
 }
 function endDrag(){drag.current=null;setDragging(false);setDropTarget("");setPanelDrag(old=>old?.sid.startsWith("activity:")?null:old);setPanelTarget("");}
 function targetOver(e:DragEvent,target:string,valid:boolean){if(!valid){e.stopPropagation();e.dataTransfer.dropEffect="none";setDropTarget("");return;}e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect=drag.current?.kind==="activity"||drag.current?.kind==="group"?"copy":"move";setDropTarget(target);}
 useEffect(()=>{
  const selector="details.sc-loop-edit[open], details.sc-loop-timing[open]";
  const dismiss=(e:PointerEvent)=>{
   if(!(e.target instanceof Node))return;
   document.querySelectorAll<HTMLDetailsElement>(selector).forEach(el=>{if(!el.contains(e.target as Node)){const focused=document.activeElement;if(focused instanceof HTMLElement&&el.contains(focused))focused.blur();el.open=false;}});
   if(creatingLoop!==null&&!(e.target instanceof Element&&e.target.closest(".sc-loop-create-compact"))){setCreatingLoop(null);setCreatePaletteOpen(false);setLoopNames(v=>({...v,[creatingLoop]:""}));setLoopDraftColors(v=>{const next={...v};delete next[creatingLoop];return next;});}
  };
  const escape=(e:KeyboardEvent)=>{if(e.key!=="Escape")return;document.querySelectorAll<HTMLDetailsElement>(selector).forEach(el=>{const focused=document.activeElement;if(focused instanceof HTMLElement&&el.contains(focused))focused.blur();el.open=false;el.querySelector("summary")?.focus();});if(creatingLoop!==null){setCreatingLoop(null);setCreatePaletteOpen(false);setLoopNames(v=>({...v,[creatingLoop]:""}));setLoopDraftColors(v=>{const next={...v};delete next[creatingLoop];return next;});}};
  document.addEventListener("pointerdown",dismiss);document.addEventListener("keydown",escape);
  return()=>{document.removeEventListener("pointerdown",dismiss);document.removeEventListener("keydown",escape);};
 },[creatingLoop]);
 function showMenu(e:MouseEvent<HTMLButtonElement>,id:string){
  setRoster(null);
  timetableMenuAnchor.current=id.startsWith("timetable-")?e.currentTarget:null;
  cardAnchor.current=e.currentTarget.closest(".sc-tile-top,.sc-activity-actions")?e.currentTarget:null;
  loopEditAnchor.current=id.startsWith("loop-edit:")?e.currentTarget:null;
  // Teacher overlap reviews are board context, not competing popup menus.
  // Keep their native disclosure open while cards and other controls are edited.
  document.querySelectorAll<HTMLDetailsElement>(".sc-page details[open]:not(.sc-teacher-overlap)").forEach(d=>d.open=false);if(editing===id){setEditing(null);return;}setLoopMenuStage("main");setLoopMoveAmount("all");const r=e.currentTarget.getBoundingClientRect();if(id.startsWith("loop-edit:")){setMenuPosition({...fitLoopEditor(r,window.innerWidth,window.innerHeight,500),color:""});setEditing(id);return;}const width=Math.min(id==="timetable-day"?164:id.startsWith("gap-split:")?148:id.startsWith("settings:")||id.startsWith("day:")||id.startsWith("planning-")?300:e.currentTarget.closest(".sc-tile-top,.sc-activity-actions")?260:220,window.innerWidth-16);const color=getComputedStyle(e.currentTarget).getPropertyValue("--sc-subject").trim();setMenuPosition({left:Math.max(8,Math.min(window.innerWidth-width-8,r.left)),top:Math.max(8,Math.min(window.innerHeight-(cardAnchor.current?360:id==="timetable-day"?250:100),r.bottom+4)),width,color});setEditing(id);}
 function menu(children:ReactNode){return createPortal(<div className="sc-page sc-floating-root"><div ref={menuRef} className="sc-popover" style={{top:menuPosition.top,left:menuPosition.left,width:menuPosition.width,maxHeight:"calc(100dvh - "+(menuPosition.top+8)+"px)",...(menuPosition.color?{"--sc-subject":menuPosition.color}:{})} as CSSProperties}>{children}</div></div>,document.body);}

 function slot(target:string,valid:boolean,onDrop:(e:DragEvent)=>void){return <div aria-hidden="true" className={"sc-drop-slot"+(dragging&&valid?" sc-slot-ready":"")+(dropTarget===target&&valid?" sc-slot-active":"")} onDragOver={e=>{if(!panelDrag||panelDrag.sid.startsWith("activity:"))targetOver(e,target,valid);}} onDragLeave={()=>setDropTarget(v=>v===target?"":v)} onDrop={onDrop}/>;}
 function moveSharedDaily(ids:string[],day:string,section:string,beforeId?:string,openingStudentId?:string){
  const batches=[...allGroups.values()].flatMap(group=>deskBatches(group,plan,choices,state));
  const result=moveDailyOccurrence(state,{ids,day,section,beforeId,studentIds:orderedStudents.map(s=>s.id),batches,duration,openingStudentId});
  setDailyMoveNotice(result.reason??"");
  if(result.state!==state)setState(s=>({...s,weekday:[...result.state.weekday,...s.weekday.filter(p=>!lookup.has(p.key))],dailySpacing:result.state.dailySpacing}));
 }
 function reorderSharedDaily(p:WeekdayPlacement,delta:number){
  const ids=occurrenceIds(p),batches=[...allGroups.values()].flatMap(group=>deskBatches(group,plan,choices,state));
  const aligned=resolveDailyAlignment({rows:state.weekday,studentIds:orderedStudents.map(s=>s.id),batches,day:p.day,section:p.section,duration,spacing:state.dailySpacing});
  const node=aligned.nodes.find(n=>n.placementIds.includes(p.id));
  if(!node||node.start===null||aligned.conflict)return;
  const boundaries=[...new Set(aligned.nodes.filter(n=>!n.placementIds.some(id=>ids.includes(id))&&n.studentIds.some(s=>node.studentIds.includes(s))&&n.start!==null).map(n=>n.start!))].sort((a,b)=>a-b);
  const earlier=boundaries.filter(t=>t<node.start!);
  const later=boundaries.filter(t=>t>=node.start!);
  if(delta<0&&!earlier.length||delta>0&&!later.length)return;
  const time=delta<0?earlier[earlier.length-1]:later[1];
  const target=aligned.nodes.find(n=>n.start===time&&!n.placementIds.some(id=>ids.includes(id)));
  moveSharedDaily(ids,p.day,p.section,target?.placementIds[0]);
 }
 function dropDay(e:DragEvent,d:string,section:string,studentId:string,beforeId?:string,opening=false){
  const item=drag.current;if(!item||!canDay(studentId))return;
  e.preventDefault();e.stopPropagation();
  if(item.kind==="weekday"&&item.keys?.length){moveSharedDaily(item.keys,d,section,beforeId,opening?studentId:undefined);}
  else if(item.kind==="weekday"&&opening){
   const p=state.weekday.find(q=>q.id===item.id);if(p)moveSharedDaily(occurrenceIds(p),d,section,beforeId,studentId);
  }
  else if(item.kind==="weekday"){
   const p=state.weekday.find(p=>p.id===item.id);
   const peers=p&&(p.day!==d||p.section!==section)?occurrenceIds(p).filter(k=>k!==p.id):[];
   setState(s=>{const next=dropWeekday(s,item.id,d,section,studentId,beforeId);return next===s?s:reconcileDailySpacing(s,peers.reduce((draft,k)=>moveWeekday(draft,k,d,section),next),[item.id,...peers],duration,opening);});
  }
  else if(opening&&(item.kind==="group"||item.kind==="activity")){
    const keys=item.kind==="group"?item.keys??[]:[item.id];
    const items=keys.filter(key=>{const row=lookup.get(key)?.r;return !!row&&available(key,row);}).map(key=>({key,id:id()}));
    const batches=[...allGroups.values()].flatMap(group=>deskBatches(group,plan,choices,state));
    const result=insertDailyOpening(state,items,{day:d,section,beforeId,studentId,studentIds:orderedStudents.map(s=>s.id),batches,duration});
    setDailyMoveNotice(result.reason??"");
    if(result.state!==state)setState(s=>({...s,weekday:[...result.state.weekday,...s.weekday.filter(p=>!lookup.has(p.key))],dailySpacing:result.state.dailySpacing}));
   }
   else if(item.kind==="group"){const items=(item.keys??[]).map(key=>({key,id:id()}));setState(s=>items.reduce((next,x)=>{const row=lookup.get(x.key)?.r;if(!row)return next;const limit=next.intentions[x.key]?.weekly??row.weekly;if(limit!=null&&!(row.weeklyPlus&&next.intentions[x.key]?.weekly==null)&&next.weekday.filter(p=>p.key===x.key).length>=limit)return next;return addWeekday(next,x.id,x.key,d,section);},s));}
  else if(studentForKey(item.id)===studentId){const newId=id();setState(s=>{const next=addWeekday(s,newId,item.id,d,section);return dropWeekday(next,newId,d,section,studentId,beforeId);});}
  endDrag();
 }
 // For the first placement only, expose the authored frequency as a temporary
 // recommendation so existing loop and combined-placement logic can use it.
 function newCustomMembers(definition:CustomActivity,weekly?:number){
  return resolveCustomActivities([definition],plan.students).map(a=>({...a,recommendations:a.recommendations.map(r=>({...r,weekly:weekly??null}))}));
 }
 function addSharedActivity(loopId:string,key:string,beforeId?:string,definition?:CustomActivity,definitionWeekly?:number){
  const members=combinedLoopMembers(practice,loopId),newActivities=definition?newCustomMembers(definition,definitionWeekly):[];
  const list=definition?activities.concat(newActivities):activities;
  const match=sharedOptions(loopId,list).find(group=>group.some(c=>c.key===key));
  if(!match)return false;
  const sessionId=id();
  let next=addConnectedLoopSession(practice,sessionId,loopId,members,sharedCandidates(list),match.map(c=>c.key));
  if(next===practice)return false;
  if(beforeId)next=moveCombinedLoopSession(next,loopId,sessionId,beforeId);
  setState(definition?registerCustomActivity(next,definition,definitionWeekly):next);
  setChoices(old=>{const result={...old};for(const c of match){const a=list.find(a=>a.key===JSON.parse(c.key)[0]);if(a?.method==="Choose one")result[a.key]=c.recommendationId;}return result;});
  return true;
 }
 function dropLoop(e:DragEvent,loopId:string,beforeId?:string,studentId?:string){
  const item=drag.current;if(!item||!canLoop(studentId,loopId))return;
  e.preventDefault();e.stopPropagation();
  if(combinedLoopMembers(state,loopId).length){if(item.kind==="loop")setState(s=>moveCombinedLoopSession(s,loopId,item.id,beforeId));else addSharedActivity(loopId,item.id,beforeId);endDrag();return;}
  if(item.kind==="loop")setState(s=>moveLoopInstances(s,item.keys??[item.id],loopId,beforeId));
  else {const newId=id(),r=lookup.get(item.id)?.r;if(r)setState(s=>allocateLoopInstances(s,newId,item.id,loopId,s.intentions[item.id]?.weekly??r.weekly,beforeId));}
  endDrag();
 }
 function tint(key:string){return {"--sc-subject":subjectColor(lookup.get(key)?.a.subject)} as CSSProperties;}
 function guidanceChoices(key:string,onDone:()=>void,nested=false){
  const found=lookup.get(key);if(!found)return nested?<button type="button" className="sc-action-back" onClick={onDone}>‹ Guidance</button>:null;
  const keys=cardKeys(key),value=commonGuidance(keys);
  return <div className="sc-inline-menu">{nested?<button type="button" className="sc-action-back" onClick={onDone}>‹ Guidance{keys.length>1?" · "+keys.length+" students":""}</button>:<strong>Guidance{keys.length>1?" · "+keys.length+" students":""}</strong>}{(["Guided","Partly Guided","Independent"] as Guidance[]).map(g=><button key={g} type="button" aria-pressed={g===value} onClick={()=>{updateCardIntent(keys,{guidance:g===recommendedGuidance(found.r.teacher)?null:g});cardAnchor.current?.focus({preventScroll:true});setEditing(null);}}>{guidanceGlyph(g)} <span>{g}</span>{g===recommendedGuidance(found.r.teacher)&&<small className="sc-recommended-label">*Recommended</small>}</button>)}{!recommendedGuidance(found.r.teacher)&&<button type="button" onClick={()=>{updateCardIntent(keys,{guidance:null});cardAnchor.current?.focus({preventScroll:true});setEditing(null);}}>Clear choice</button>}<small>Applies to this activity throughout the recurring schedule.</small></div>;
 }
 function cardGuidance(key:string,scope:string,hideTrigger=false){
  const found=lookup.get(key);if(!found)return null;
  const keys=cardKeys(key),value=commonGuidance(keys),menuId="card-guide:"+scope;
  return <>{!hideTrigger&&<button type="button" className="sc-more sc-inline-pref" title={value??"Choose guidance"} aria-label={"Guidance: "+(value??"Not specified")} aria-expanded={editing===menuId} onClick={e=>showMenu(e,menuId)}>{value==="Mixed"?<Layers size={13}/>:guidanceGlyph(value)}</button>}{editing===menuId&&menu(guidanceChoices(key,()=>setEditing(null)))}</>;
 }
 function cardPreferences(key:string,scope:string){
  const found=lookup.get(key);if(!found||(!cardDetails.guidance&&!cardDetails.arrangement))return null;
  return <div className="sc-card-preferences">{cardDetails.guidance&&cardGuidance(key,scope)}{cardDetails.arrangement&&(found.a.scheduleOnly?(scope.startsWith("loop:")?<span className="sc-inline-pref" title="Separate loop placement" aria-label="Separate loop placement"><ArrangementSymbol value="Separate" size={16}/></span>:<button type="button" className="sc-more sc-inline-pref" title={"Edit custom activity · "+found.a.arrangement} aria-label={"Edit custom activity · "+found.a.arrangement} onClick={()=>openCustomRoster(key)}><ArrangementSymbol value={found.a.arrangement==="Combined"?"Combined":"Separate"} size={16}/></button>):<CardArrangement activity={found.a}/>)}</div>;
 }
 function compactActivityDetails(key:string,scope:string,combined=false){
  const found=lookup.get(key),guidance=commonGuidance(cardKeys(key));
  return <div className="sc-activity-details"><div className="sc-activity-guidance">{cardGuidance(key,scope,!(cardDetails.guidance&&(guidance==="Guided"||guidance==="Partly Guided")))}</div><div className="sc-activity-combined">{cardDetails.arrangement&&(found?.a.arrangement==="Combined"?(found.a.scheduleOnly?<button type="button" className="sc-more sc-inline-pref" title="Edit combined activity" aria-label="Edit combined activity" onClick={()=>openCustomRoster(key)}><ArrangementSymbol value="Combined" size={16}/></button>:<CardArrangement activity={found.a}/>):combined?<span className="sc-inline-pref sc-compact-combined" title="Combined" aria-label="Combined"><ArrangementSymbol value="Combined" size={16}/></span>:null)}</div></div>;
 }
 function durationMenu(key:string,focusInput=false){const keys=cardKeys(key);return menu(<div className="sc-inline-menu"><label>Minutes per lesson<input type="number" min={1} max={1440} key={editing??key} autoFocus={focusInput} onFocus={focusInput?e=>e.currentTarget.select():undefined} defaultValue={duration(key)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.stopPropagation();const n=e.currentTarget.valueAsNumber;if(Number.isInteger(n)&&n>=1&&n<=1440){updateCardIntent(keys,{minutes:n});setEditing(null);}}}} onBlur={e=>{e.currentTarget.value=String(duration(key));}} onChange={e=>{const n=e.currentTarget.valueAsNumber;if(Number.isInteger(n)&&n>=1&&n<=1440)updateCardIntent(keys,{minutes:n});}}/></label><small>Applies throughout the recurring schedule{keys.length>1?" for "+keys.length+" students":""}.</small><button type="button" onClick={()=>{updateCardIntent(keys,{minutes:undefined});setEditing(null);}}>Use recommended time ({lookup.get(key)?.r.minutes??"—"}m)</button><button type="button" onClick={()=>setEditing(null)}>Done</button></div>);}
 function editStudents(card:Card){
  const source=lookup.get(card.key);
  if(!source)return null;
  if(source.a.scheduleOnly)return <button type="button" onClick={()=>openCustomRoster(card.key)}><Pencil size={16} aria-hidden="true"/>Edit custom activity <ChevronRight size={15} aria-hidden="true"/></button>;
  return <button type="button" onClick={()=>{
   setRoster({card,activity:source.a,rowId:source.r.id});
   setLoopMenuStage("students");
  }}><UserRoundPen size={16} aria-hidden="true"/>Add / edit students <ChevronRight size={15} aria-hidden="true"/></button>;
 }
 function rosterScreen(source:Source){
  const {activity,card}=source;
  const context=activity.contexts[0];
  const course=plan.courses.find(c=>c.courseId===context.courseId);
  const topic=course?.topics.find(t=>t.topicId===context.topicId&&context.topicId!==context.courseId);
  function back(){
   setRoster(null);setLoopMenuStage("main");
   if(!lookup.has(card.key))setEditing(null);
  }
  function added(ids:string[]){
   const batch=ids.map(studentId=>({...source,studentId,id:id()}));
   setRequests(old=>old.concat(batch));
  }
  return createPortal(<div ref={menuRef} className="priority-control-popover floating-choice-menu student-editor-popup sc-card-roster"
    role="group" aria-label={"Students: "+activity.title}
    style={{position:"fixed",top:menuPosition.top,left:menuPosition.left,width:menuPosition.width,maxHeight:"calc(100dvh - "+(menuPosition.top+8)+"px)",overflowY:"auto",zIndex:10019}}>
    <div className="student-editor-popup-title">{activity.title} · {"day" in card?card.day+" "+card.section:"Loop"}</div>
    {course&&topic?<SharedTopicStudentEditor nestedScreen topicEditionId={topic.topicEditionId} currentCourseId={course.courseId}
      onAssigned={(_,ids)=>added(ids)} onClose={back} onCancel={back}/>:
      course?<StudentAssignmentEditor nestedScreen course={course} onAssigned={added} onClose={back} onCancel={back}/>:
      <button type="button" onClick={()=>setEditing(null)}>Close</button>}
  </div>,document.body);
 }
 function intentMenus(key:string,keys:string[],a:Activity,r:Row){
  if(!editing||!["section:","guidance:","time:"].some(prefix=>editing===prefix+key))return null;
  const intent=state.intentions[keys[0]],recommended=recommendedGuidance(r.teacher);
  const suggestedSection=r.period==="*"?"Morning":r.period==="_"?"Afternoon":null;
  const selectedSection=intent?.section??suggestedSection??"Morning";
  const guidance=commonGuidance(keys);
  const scope=keys.length>1?" · "+keys.length+" students":"";
  function update(patch:Intent){
   setState(s=>keys.reduce((draft,k)=>changeIntent(draft,k,patch),s));
  }
  return <>
   {editing==="section:"+key&&menu(<div className="sc-inline-menu">
    <strong>Preferred section{scope}</strong>
    {sections.map(section=><button type="button" key={section}
      aria-pressed={section===selectedSection}
      onClick={()=>{update({section});setEditing(null);}}>
      {section==="Morning"?<Sun size={14} aria-hidden="true"/>:<Sunset size={14} aria-hidden="true"/>}
      <span>{section}</span>
      {section===suggestedSection&&<small className="sc-recommended-label">*Recommended</small>}
    </button>)}
    <small>{r.period==="*or_"?"Either time works. ":""}Applies to new placements.</small>
   </div>)}
       {editing==="guidance:"+key&&menu(<div className="sc-inline-menu"><strong>Guidance{scope}</strong>{(["Guided","Partly Guided","Independent"] as Guidance[]).map(g=><button type="button" key={g} aria-pressed={g===guidance} onClick={()=>{update({guidance:g===recommended?null:g});setEditing(null);}}>{guidanceGlyph(g)} <span>{g}</span>{g===recommended&&<small className="sc-recommended-label">*Recommended</small>}</button>)}{!recommended&&<button type="button" onClick={()=>{update({guidance:null});setEditing(null);}}>Clear choice</button>}</div>)}
       {editing==="time:"+key&&menu(<div className="sc-inline-menu"><strong>Time allotment{scope}</strong><div className="sc-time-fields">{(["weekly","minutes"] as const).map(field=><label key={field}>{field==="weekly"?"Times/week":"Minutes"}<input type="number" min="1" max={field==="weekly"?99:1440} defaultValue={intent?.[field]??r[field]??""} onBlur={e=>{e.target.value=String(intent?.[field]??r[field]??"");}} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>0&&n<=(field==="weekly"?99:1440))update({[field]:n});}}/></label>)}</div><small>{r.text}</small><button type="button" onClick={()=>{update({weekly:undefined,minutes:undefined});setEditing(null);}}>{a.scheduleOnly?"Clear frequency and duration overrides":"Use recommendation"}</button>{keys.length===1&&a.method==="Choose one"&&<button type="button" disabled={[...state.weekday,...state.entries].some(p=>p.key===key)} onClick={()=>{setChoices(c=>({...c,[a.key]:""}));setEditing(null);}}>Change recommendation</button>}</div>)}
  </>;
 }
 function commonGuidance(keys:string[]){
  const values=keys.map(k=>effectiveGuidance(state.intentions[k],lookup.get(k)?.r.teacher));
  return values.every(g=>g===values[0])?values[0]:"Mixed";
 }
 function groupControls(batch:Batch){
  const {keys,members,section,weekly,minutes}=batch;
  const key="group:"+members[0].key;
  const guidance=commonGuidance(keys);
  const row=lookup.get(keys[0])!.r;
  return <>
   <button type="button" className="sc-more sc-inline-pref sc-row-time" aria-label="Edit group frequency and duration"
    onClick={e=>showMenu(e,"time:"+key)}>{weekly??"—"}×{minutes}m</button>
   <button type="button" className="sc-more sc-inline-pref sc-row-period" title={section} aria-label={"Group preferred section: "+section}
    onClick={e=>showMenu(e,"section:"+key)}>{section==="Morning"?<Sun size={13} aria-hidden="true"/>:<Sunset size={13} aria-hidden="true"/>}</button>
   <button type="button" className="sc-more sc-inline-pref sc-row-guidance" title={guidance??"Choose guidance"} aria-label={"Group guidance: "+(guidance??"Not specified")}
    onClick={e=>showMenu(e,"guidance:"+key)}>{guidance==="Mixed"?<Layers size={13}/>:guidanceGlyph(guidance)}</button>
   {intentMenus(key,keys,members[0],row)}
  </>;
 }
 function weekdayCard(p:WeekdayPlacement,studentId:string,scope="main",sharedNames?:string[],layout?:{grip:ReactNode;dragProps:LayoutDragProps;nudge:(delta:number)=>void}){
  const open=editing===scope+":"+p.id,compact=scope==="agenda"||(scope==="planner"&&!!layout);
  const rhythmScope=["main","daily","quick","quick-day"].includes(scope);
  const together=occurrenceIds(p).length>1,blockScope=scope==="blocks"||scope==="quick-blocks",timedScope=scope==="timetable"||scope==="quick-timetable",weeklyBlock=scope==="quick-blocks"||scope==="quick-timetable"&&blocksAvailable;
  const teacherOverlap=conflictsVisible&&["daily","quick-day","quick","timetable","quick-timetable"].includes(scope)&&teacherOverlapsFor(p.day,p.section).some(o=>o.first.placementIds.includes(p.id)||o.second.placementIds.includes(p.id));
  const crossLaneOverlap=conflictsVisible&&crossLaneReview?.scope===scope&&crossLaneReview.day===p.day&&crossLaneReview.section===p.section&&teacherOverlapsFor(p.day,p.section).some(o=>[...o.first.studentIds,...o.second.studentIds].includes(crossLaneReview.studentId)&&(o.first.placementIds.includes(p.id)||o.second.placementIds.includes(p.id)));
  return <article className={"sc-tile"+(rhythmScope?" sc-rhythm-card":"")+(timedScope?" sc-timetable-appearance-card":"")+(compact?" sc-activity-list-row":"")+(teacherOverlap?" is-teacher-overlap":"")+(crossLaneOverlap?" is-cross-lane-overlap":"")+(dropTarget===scope+":w:"+p.id?" sc-card-target":"")} style={blockScope?{"--sc-subject":blockForPlacement(practice.blocks,p)?.color??"#d2d6d2"} as CSSProperties:tint(p.key)} key={p.id} draggable={!open} tabIndex={compact&&layout?0:undefined} aria-label={compact&&layout?titleFor(p.key)+"; use up or down arrow keys to reorder":undefined} onKeyDown={compact&&layout?e=>{if(e.target===e.currentTarget)layout.dragProps.onKeyDown?.(e);}:undefined} onDragStart={layout?.dragProps.onDragStart??(e=>startDrag(e,"weekday",p.id,(blockScope||timedScope||sharedNames)?occurrenceIds(p):undefined))} onDragEnd={layout?.dragProps.onDragEnd??endDrag} onDragOver={e=>targetOver(e,scope+":w:"+p.id,blockScope||weeklyBlock?canBlock(p.day,p.section,studentId,weeklyBlock):canDay(studentId))} onDrop={e=>blockScope||weeklyBlock?dropBlock(e,p.day,p.section,studentId,blockForPlacement(practice.blocks,p)?.id??null,p.id,weeklyBlock):dropDay(e,p.day,p.section,studentId,p.id)}>
   {compact?<CompactLessonBody checks={scope!=="agenda"?<div className="sc-loop-checks"><input type="checkbox" title="Practice checkmark — not recorded in a tracker" aria-label={titleFor(p.key)+" complete (practice)"} checked={!!weekdayChecks[p.id]} onChange={e=>setWeekdayChecks(old=>({...old,[p.id]:e.target.checked}))}/></div>:null} duration={<button type="button" className="sc-more sc-inline-pref sc-loop-minutes" aria-label="Edit activity duration" onClick={e=>showMenu(e,"card-time:"+scope+":"+p.id)}>{duration(p.key)}m</button>} title={titleFor(p.key)} details={compactActivityDetails(p.key,scope+":"+p.id,together)} actions={<><button className="sc-more" type="button" aria-label={"Edit "+titleFor(p.key)} aria-expanded={open} onClick={e=>showMenu(e,scope+":"+p.id)}>⋯</button><button className="sc-remove" type="button" aria-label={"Remove "+titleFor(p.key)+(together?" for combined students":"")} title={together?"Remove for combined students":"Remove activity"} onClick={()=>{removeCard(p);setEditing(null);}}>×</button></>}/>:<GridLessonBody title={titleFor(p.key)} onTitleClick={rhythmScope?e=>showMenu(e,scope+":"+p.id):undefined} titleExpanded={open} grip={layout?.grip??<span className="sc-grip" title={sharedNames?"Drag to move together":"Drag to move"} aria-hidden="true">⠿</span>} actions={rhythmScope?null:<><button className="sc-more" type="button" aria-label={"Edit "+titleFor(p.key)} aria-expanded={open} onClick={e=>showMenu(e,scope+":"+p.id)}>⋯</button><button className="sc-remove" type="button" aria-label={"Remove "+titleFor(p.key)+(together?" for combined students":"")} title={together?"Remove for combined students":"Remove activity"} onClick={()=>{removeCard(p);setEditing(null);}}>×</button></>} duration={<button type="button" className="sc-more sc-inline-pref" onClick={e=>showMenu(e,"card-time:"+scope+":"+p.id)} aria-label="Edit activity duration">{duration(p.key)} min</button>} sharedNames={sharedNames} preferences={cardPreferences(p.key,scope+":"+p.id)}/>}{editing==="card-time:"+scope+":"+p.id&&durationMenu(p.key,rhythmScope)}
   {open&&!roster&&menu(loopMenuStage==="guidance"?guidanceChoices(p.key,()=>setLoopMenuStage("main"),true):loopMenuStage==="main"?<div className="sc-loop-action-menu sc-card-actions">
    {rhythmScope&&<div className="sc-rhythm-editor-heading"><strong>{titleFor(p.key)}</strong><small>{p.day} · {p.section==="Afternoon"?"Afternoon Work":"Morning"}</small></div>}
    {editStudents(p)}
    {rhythmScope&&<><button type="button" onClick={()=>setEditing("card-time:"+scope+":"+p.id)}>Duration · {duration(p.key)}m <ChevronRight size={15}/></button><button type="button" onClick={()=>setLoopMenuStage("guidance")}>Guidance <ChevronRight size={15}/></button></>}
    {timedScope&&<><button type="button" onClick={()=>openTimeEditor(p)}>Start time <ChevronRight size={15}/></button><button type="button" onClick={e=>showMenu(e,"card-time:"+scope+":"+p.id)}>Duration <ChevronRight size={15}/></button><button type="button" onClick={()=>setLoopMenuStage("guidance")}>Guidance <ChevronRight size={15}/></button></>}
    {compact&&<button type="button" onClick={()=>setLoopMenuStage("guidance")}>Guidance <ChevronRight size={15}/></button>}
    <button type="button" onClick={()=>setLoopMenuStage("move")}><ArrowRightLeft size={16} aria-hidden="true"/>Move <ChevronRight size={15} aria-hidden="true"/></button>
    <button type="button" onClick={()=>{removeCard(p);setEditing(null);}}><Trash2 size={16} aria-hidden="true"/>{together?"Remove together":"Remove"}</button>
   </div>:<div className="sc-tile-actions">
    <button className="sc-action-back" type="button" onClick={()=>setLoopMenuStage("main")}>‹ Move</button>{together&&<small>{sharedNames?"Moves apply to the combined students.":"Day and period changes apply to the combined students."}</small>}
    {timedScope&&blocksAvailable&&<label>Block<select aria-label={"Block for "+titleFor(p.key)} value={blockForPlacement(practice.blocks,p)?.id??""} onChange={e=>{moveBlockCard(p,e.target.value||null);setEditing(null);}}>{(!foundationalPeriodBlocks(practice.blocks)||activeFamilyBlocks(practice.blocks,p.day,p.section).length!==1||!blockForPlacement(practice.blocks,p))&&<option value="">Not in a block</option>}{activeFamilyBlocks(practice.blocks,p.day,p.section).map(b=><option key={b.id} value={b.id}>{b.title}</option>)}</select></label>}
    {blockScope?<><label>Block<select aria-label={"Block for "+titleFor(p.key)} value={blockForPlacement(practice.blocks,p)?.id??""} onChange={e=>{moveBlockCard(p,e.target.value||null);setEditing(null);}}>{(!foundationalPeriodBlocks(practice.blocks)||activeFamilyBlocks(practice.blocks,p.day,p.section).length!==1||!blockForPlacement(practice.blocks,p))&&<option value="">Not in a block</option>}{activeFamilyBlocks(practice.blocks,p.day,p.section).map(b=><option key={b.id} value={b.id}>{b.title}</option>)}</select></label><button type="button" onClick={()=>nudgeBlockCard(p,-1)}><ArrowUp size={14}/> Earlier in block</button><button type="button" onClick={()=>nudgeBlockCard(p,1)}><ArrowDown size={14}/> Later in block</button></>:<><select aria-label={"Day for "+titleFor(p.key)} value={p.day} onChange={e=>{const d=e.target.value;sharedNames?moveSharedDaily(occurrenceIds(p),d,p.section):moveCard(p,d,p.section);setEditing(null);}}>{weekdays.map(d=><option key={d}>{d}</option>)}</select>
    <button type="button" onClick={()=>{const section=p.section==="Morning"?"Afternoon":"Morning";sharedNames?moveSharedDaily(occurrenceIds(p),p.day,section):moveCard(p,p.day,section);setEditing(null);}}>{p.section==="Morning"?<Sunset size={15}/>:<Sun size={15}/>} Move to {p.section==="Morning"?"afternoon":"morning"}</button>
    <button type="button" aria-label="Move earlier" onClick={()=>timedScope&&blocksAvailable?nudgeBlockCard(p,-1):layout?layout.nudge(-1):sharedNames?reorderSharedDaily(p,-1):setState(s=>reconcileDailySpacing(s,reorderWeekday(s,p.id,-1),[p.id],duration))}><ArrowUp size={14}/> Earlier</button>
    <button type="button" aria-label="Move later" onClick={()=>timedScope&&blocksAvailable?nudgeBlockCard(p,1):layout?layout.nudge(1):sharedNames?reorderSharedDaily(p,1):setState(s=>reconcileDailySpacing(s,reorderWeekday(s,p.id,1),[p.id],duration))}><ArrowDown size={14}/> Later</button></>}
   </div>)}
  </article>;
 }
 function loopCard(group:LoopEntry[],studentId:string|undefined,dragProps:LayoutDragProps,nudge:(delta:number)=>void){
  const p=group[0],ids=group.map(x=>x.id);
  const open=editing===p.id;
  const checks=<div className="sc-loop-checks">{group.map((entry,j)=><input key={entry.id} type="checkbox" title="Practice checkmark — not recorded in a tracker" aria-label={titleFor(p.key)+" instance "+(j+1)+" complete (practice)"} checked={!!loopChecks[entry.id]} onChange={e=>setLoopChecks(old=>({...old,[entry.id]:e.target.checked}))}/>)}</div>;
  return <article className={"sc-tile sc-activity-list-row sc-loop-completion-activity"+(dropTarget==="l:"+p.id?" sc-card-target":"")} key={p.id} {...dragProps} draggable={!open} tabIndex={0} aria-label={titleFor(p.key)+"; use up or down arrow keys to reorder"} onKeyDown={e=>{if(e.target===e.currentTarget)dragProps.onKeyDown?.(e);}} onDragOver={e=>targetOver(e,"l:"+p.id,canLoop(studentId,p.loopId))} onDrop={e=>dropLoop(e,p.loopId,p.id,studentId)}>
  <LoopActivityLine><div className="sc-loop-lesson-info"><strong><button type="button" className="sc-more sc-inline-pref sc-loop-minutes" aria-label="Edit activity duration" onClick={e=>showMenu(e,"loop-time:"+p.id)}>{duration(p.key)}m</button><span className="sc-activity-title" title={titleFor(p.key)}>{titleFor(p.key)}</span></strong>{compactActivityDetails(p.key,"loop:"+p.id)}</div>{checks}<div className="sc-activity-actions"><div className="sc-activity-edit-controls"><button className="sc-more" type="button" aria-label={"Edit "+titleFor(p.key)} aria-expanded={open} onClick={e=>showMenu(e,p.id)}>⋯</button><button type="button" className="sc-remove" aria-label={"Remove "+titleFor(p.key)} title="Remove activity" onClick={e=>{if(ids.length===1){setState(s=>removeLoopEntry(s,p.id));setEditing(null);}else{if(!open)showMenu(e,p.id);setLoopMenuStage("remove");}}}>×</button></div></div></LoopActivityLine>
  {editing==="loop-time:"+p.id&&durationMenu(p.key)}
  {open&&!roster&&menu(loopMenuStage==="guidance"?guidanceChoices(p.key,()=>setLoopMenuStage("main"),true):<div className={"sc-loop-action-menu"+(loopMenuStage==="main"?" sc-card-actions":"")}>
   {loopMenuStage==="main"?<>
    {editStudents(p)}
    <button type="button" onClick={()=>setLoopMenuStage("guidance")}>Guidance <ChevronRight size={15}/></button>
    {(group.length>1||(splitGroups[panelKey(p.loopId,studentForKey(p.key))]??[]).includes(p.key))&&<button type="button" onClick={()=>{const k=panelKey(p.loopId,studentForKey(p.key));setSplitGroups(v=>({...v,[k]:group.length>1?[...new Set([...(v[k]??[]),p.key])]:(v[k]??[]).filter(x=>x!==p.key)}));setEditing(null);}}><Layers size={16} aria-hidden="true"/>{group.length>1?"Separate":"Combine"}</button>}
    <button type="button" onClick={()=>setLoopMenuStage("move")}><ArrowRightLeft size={16} aria-hidden="true"/>Move <ChevronRight size={15} aria-hidden="true"/></button>
    <button type="button" onClick={()=>{if(ids.length===1){setState(s=>removeLoopEntry(s,p.id));setEditing(null);}else setLoopMenuStage("remove");}}><Trash2 size={16} aria-hidden="true"/>Remove {ids.length>1&&<ChevronRight size={15} aria-hidden="true"/>}</button>
   </>:<>
    <button type="button" className="sc-action-back" onClick={()=>setLoopMenuStage(loopMenuStage==="destination"?"move":"main")}>‹ {loopMenuStage==="remove"?"Remove":"Move"}</button>
    {loopMenuStage==="remove"?<>
      <button type="button" onClick={()=>{setState(s=>removeLoopEntry(s,ids[ids.length-1]));setEditing(null);}}>Remove one</button>
      {group.length>1&&<button type="button" onClick={()=>{setState(s=>ids.reduce((next,id)=>removeLoopEntry(next,id),s));setEditing(null);}}>Remove all</button>}
    </>:loopMenuStage==="move"?<>
      <button type="button" onClick={()=>{nudge(-1);setEditing(null);}}><ArrowUp size={15}/> Move earlier</button>
      <button type="button" onClick={()=>{nudge(1);setEditing(null);}}><ArrowDown size={15}/> Move later</button>
      {group.length>1?<><button type="button" onClick={()=>{setLoopMoveAmount("one");setLoopMenuStage("destination");}}><ArrowRightLeft size={15}/> Move one to another loop <span aria-hidden="true">›</span></button><button type="button" onClick={()=>{setLoopMoveAmount("all");setLoopMenuStage("destination");}}><ArrowRightLeft size={15}/> Move all to another loop <span aria-hidden="true">›</span></button></>:<button type="button" onClick={()=>{setLoopMoveAmount("all");setLoopMenuStage("destination");}}><ArrowRightLeft size={15}/> Move to another loop <span aria-hidden="true">›</span></button>}
    </>:<>
      <small>Choose destination</small>
      {[{id:dailyWorkId,title:dailyTitle(studentForKey(p.key))},...state.loops].filter(l=>l.id!==p.loopId&&!combinedLoopMembers(state,l.id).length&&loopAllows(state,l.id,studentForKey(p.key))).map(l=><button key={l.id} type="button" onClick={()=>{setState(s=>moveLoopInstances(s,loopMoveAmount==="one"?[ids[ids.length-1]]:ids,l.id));setEditing(null);}}>{l.title}</button>)}
      {![{id:dailyWorkId},...state.loops].some(l=>l.id!==p.loopId&&!combinedLoopMembers(state,l.id).length&&loopAllows(state,l.id,studentForKey(p.key)))&&<small>No other available loops</small>}
    </>}
   </>}
  </div>)}</article>;
 }
 function timeLabel(minutes:number){return minutes>=60?Math.floor(minutes/60)+"h"+(minutes%60?" "+minutes%60+"m":""):minutes+"m";}
 function columnHeading(title:string,d:string,sid:string,action?:ReactNode){return <div className="sc-column-heading" key={sid+":"+d}><div className="sc-column-title"><h3>{title}</h3>{action}</div></div>;}
 function quickWeekOpening(g:OpenSpaceSource){
  const target="quick-week:opening:"+gapKey(g);
  return <div className="sc-daily-gap sc-quick-week-gap" key={target} aria-label={gapLabel(g)+" open time"}>
   {dailySlot(g.day,g.section,g.studentId,g.beforePlacementId??undefined,true,"quick")}
   {gapControl(g,"quick")}
  </div>;
 }
 function daySection(d:string,section:string,studentId:string,scope="main"){
  const rows=dayRows(state,d,section,studentId),valid=canDay(studentId),target=scope+":"+d+":"+section+":"+studentId;
  // Only the reciprocal student-week preview exposes alignment openings.
  const openings=scope==="quick"?laneOpenings(gapProjection({day:d,section}),d,section,studentId):[];
  const byAnchor=new Map(openings.map(g=>[g.beforePlacementId,g] as const));
  const laneConflict=(scope==="quick"||scope==="main")&&hasLaneOrderConflict(d,section,studentId);
  // The compact preview uses the same bounded opening drop targets as Daily.
  const laneSlot=(beforeId?:string)=>scope==="quick"?dailySlot(d,section,studentId,beforeId,false,scope):slot(beforeId?scope+":before:"+beforeId:"end:"+target,valid,e=>dropDay(e,d,section,studentId,beforeId));
  return <div className={"sc-day-zone"+(dragging&&valid?" sc-valid-zone":"")+(dropTarget===target?" sc-zone-target":"")} key={target} onDragOver={e=>targetOver(e,target,valid)} onDrop={e=>dropDay(e,d,section,studentId)}>
   <div className="sc-section-total"><span className="sr-only">{section}</span><strong>{timeLabel(rows.reduce((n,p)=>n+duration(p.key),0))}</strong></div>
   {laneConflict&&<div className="sc-quick-order-review">{orderReviewButton(d,section,true)}</div>}
   {scope==="quick"&&teacherOverlapNotice(d,section,[studentId],true)}
   {scope==="main"&&teacherOverlapNotice(d,section,[studentId],true,"main")}
   {rows.map(p=><div key={p.id}>{byAnchor.has(p.id)&&quickWeekOpening(byAnchor.get(p.id)!)}{laneSlot(p.id)}{weekdayCard(p,studentId,scope)}</div>)}
   {byAnchor.has(null)&&quickWeekOpening(byAnchor.get(null)!)}
   {laneSlot()}
   {!rows.length&&dragging&&valid&&<p className="sc-empty">Drop activity here</p>}
   <button type="button" className="sc-add-inline" onClick={()=>{setPickerSearch("");setPickerNotice("");setPicker({day:d,section,studentId});}}>+ Add activity</button>
  </div>;
 }
 function weekTotals(){return <div className="sc-totals-scroll"><table className="sc-totals"><caption>Time Summary · morning and afternoon per student</caption><thead><tr><th scope="col">Student</th>{weekdays.map(d=><th scope="col" key={d}>{d.slice(0,3)}</th>)}</tr></thead><tbody>{shownStudents.map(s=><tr key={s.id}><th scope="row">{s.displayName}</th>{weekdays.map(d=>{const morning=dayRows(state,d,"Morning",s.id).reduce((n,p)=>n+duration(p.key),0),afternoon=dayRows(state,d,"Afternoon",s.id).reduce((n,p)=>n+duration(p.key),0);return <td key={d}><button type="button" title="Quick look at this day" onClick={e=>{setShowTotals(false);openQuickLook(e,{day:d,studentId:s.id});}}><Search size={12} aria-hidden="true"/><span className="sc-overview-section"><small>Morning</small><strong>{timeLabel(morning)}</strong></span><span className="sc-overview-section"><small>Afternoon</small><strong>{timeLabel(afternoon)}</strong></span></button></td>;})}</tr>)}</tbody></table></div>;}
 function pickerBatch(a:Activity,r:Row){
  // Use the same compatibility rules as the desk, independent of student filter.
  // Do not silently choose a different recommendation for another student.
  if(picker?.loopId)return null;
  const peers=allGroups.get(a.identity)??[a];
  const picks={...choices,[a.key]:r.id};
  for(const peer of peers){if(peer.key!==a.key&&peer.method==="Choose one"&&!picks[peer.key]&&peer.recommendations.some(row=>row.id===r.id)&&(peer.recommendations.length===1||(peer.recommendedIds.length===1&&peer.recommendedIds[0]===r.id)))picks[peer.key]=r.id;}
  const batch=deskBatches(peers,plan,picks,state).find(b=>b.members.some(m=>m.key===a.key));
  return batch&&batch.members.length>1?batch:null;
 }
 function addPickerActivity(a:Activity,r:Row,definition?:CustomActivity,definitionWeekly?:number){
  if(!picker||a.studentId!==picker.studentId||(!definition&&!pickerRows(a).some(x=>x.id===r.id)))return;
  const key=intentKey(a.key,r.id),minutes=definition?r.minutes??0:duration(key);
  if(minutes<=0)return;
  if(picker.loopId&&combinedLoopMembers(state,picker.loopId).length){if(addSharedActivity(picker.loopId,key,undefined,definition,definitionWeekly))setPicker(null);else setPickerNotice("Choose an activity available for every participating student.");return;}
  const newId=id();
  const definitionMembers=definition?newCustomMembers(definition,definitionWeekly):[];
  const batch=definition?deskBatches(definitionMembers,plan,choices,state).find(b=>b.members.length>1)??null:pickerBatch(a,r);
  let next=practice;
  if(picker.loopId)next=allocateLoopInstances(practice,newId,key,picker.loopId,practice.intentions[key]?.weekly??r.weekly);
  else if(picker.day&&picker.section){
   const day=picker.day,section=picker.section;
   if(batch){
    const occurrence=(k:string)=>practice.weekday.filter(p=>p.key===k&&p.day===day&&p.section===section).length;
    const desired=occurrence(key)+1;
    const missing=batch.keys.filter(k=>occurrence(k)<desired);
    if(!definition&&missing.some(k=>{const found=lookup.get(k);return !found||!available(k,found.r);})){
     setPickerNotice("A combined student has reached the placement target. Review their scheduled days in the desk first.");return;
    }
    next=missing.reduce((draft,k)=>addWeekday(draft,id(),k,day,section),practice);
   }else next=addWeekday(practice,newId,key,day,section);
  }
  if(next===practice){setPickerNotice("Unable to add this activity. Please try another activity.");return;}
  if(picker.opening&&picker.day&&picker.section){
   const added=next.weekday.filter(p=>!practice.weekday.some(q=>q.id===p.id));
   const batches=[...allGroups.values()].flatMap(group=>deskBatches(group,plan,choices,state));
   if(batch){const keys=new Set(batch.keys);for(let i=batches.length-1;i>=0;i--)if(batches[i].keys.some(k=>keys.has(k)))batches.splice(i,1);batches.push(batch);}
   const result=insertDailyOpening(state,added,{day:picker.day,section:picker.section,beforeId:picker.opening.beforePlacementId??undefined,studentId:picker.studentId,studentIds:orderedStudents.map(s=>s.id),batches,duration:k=>definition&&definitionMembers.some(member=>intentKey(member.key,r.id)===k)?minutes:duration(k)});
   if(result.reason){setPickerNotice(result.reason);return;}
   next={...practice,weekday:[...result.state.weekday,...practice.weekday.filter(p=>!lookup.has(p.key))],dailySpacing:result.state.dailySpacing};
  }
  if(picker.blockId!==undefined&&picker.day&&picker.section){
   const added=next.weekday.find(p=>p.key===key&&!practice.weekday.some(q=>q.id===p.id));
   if(!added){setPickerNotice("That block activity could not be placed.");return;}
   const input=alignmentInput({day:picker.day,section:picker.section},next),newKeys=new Set(definitionMembers.map(member=>intentKey(member.key,r.id)));
   const rows=next.weekday.filter(p=>lookup.has(p.key)||newKeys.has(p.key));
   const batches=input.batches.filter(b=>!batch||!b.keys.some(k=>batch.keys.includes(k)));
   if(batch)batches.push(batch);
   const adjusted={...input,rows,batches,duration:(k:string)=>newKeys.has(k)?minutes:input.duration(k)};
   const occurrence=resolveDailyAlignment(adjusted).nodes.find(n=>n.placementIds.includes(added.id));
   if(occurrence?.placementIds.some(pid=>{const prior=practice.weekday.find(q=>q.id===pid);return !!prior&&(blockForPlacement(practice.blocks,prior)?.id??null)!==picker.blockId;})){setPickerNotice("A combined student already has this lesson in another block. Move that existing occurrence first.");return;}
   const result=moveFamilyBlockOccurrence(next,adjusted,added.id,picker.blockId);
   if(result.error){setPickerNotice(result.error);return;}
   next=result.state;
  }
  if(picker.startMinute!==undefined&&picker.day&&picker.section){
   const timing=dayClock(picker.day),group=picker.blockId!==undefined?clockGroup(picker.day,picker.section,picker.blockId):undefined,period=group?blockClock(group):picker.section==="Morning"?timing.Morning:timing.Afternoon;
   const placement=next.weekday.find(p=>p.key===key&&!practice.weekday.some(q=>q.id===p.id));
   if(!period||!placement||picker.startMinute<period.start){setPickerNotice("That clock slot is no longer available.");return;}
   const input=alignmentInput({day:picker.day,section:picker.section},next);
   const newKeys=new Set(definitionMembers.map(member=>intentKey(member.key,r.id)));
   const rows=next.weekday.filter(p=>lookup.has(p.key)||newKeys.has(p.key));
   const batches=input.batches.filter(b=>!batch||!b.keys.some(k=>batch.keys.includes(k)));
   if(batch)batches.push(batch);
   const durationFor=(k:string)=>newKeys.has(k)?minutes:input.duration(k);
   const whole={...input,rows,batches,duration:durationFor};
   const adjusted=picker.blockId!==undefined?scopedFamilyBlockInput(whole,next.blocks,picker.blockId):whole;
   const result=setTimetableStart(adjusted,placement.id,picker.startMinute-period.start,id());
   if(result.error){setPickerNotice(result.error);return;}
   const elapsed=elapsedClock(resolveDailyAlignment({...adjusted,spacing:result.spacing}));
   if(elapsed===null||period.start+elapsed>1440||(!group&&picker.section==="Morning"&&timing.Afternoon&&Math.max(period.start+elapsed,clockMinute(clockAfternoon)??0)+timing.Afternoon.elapsed>1440)){setPickerNotice("That activity would extend the schedule past midnight.");return;}
   next={...next,dailySpacing:picker.blockId!==undefined?replaceFamilyBlockSpacing(next.dailySpacing,adjusted.spacing??[],result.spacing):result.spacing};
  }
  setState(definition?registerCustomActivity(next,definition,definitionWeekly):next);
  const chosenMembers=batch?.members??[a];
  setChoices(c=>{const nextChoices={...c};for(const member of chosenMembers)if(member.method==="Choose one")nextChoices[member.key]=r.id;return nextChoices;});
  setPicker(null);
 }
 function createCustomActivity(){
  if(!picker||!customDraft)return;
  const minutes=Number(customDraft.minutes),weekly=customWeekly(customDraft.weekly);
  if(!customDraft.title.trim()||!Number.isInteger(minutes)||minutes<1||minutes>1440||!validCustomWeekly(weekly)){setPickerNotice("Enter a name, whole minutes from 1 to 1440, and times per week from 1 to 99 (or leave blank for unlimited).");return;}
  const shared=picker.loopId?combinedLoopMembers(state,picker.loopId):[];
  const studentIds=shared.length?shared:picker.loopId?[picker.studentId]:orderedStudents.filter(s=>customDraft.studentIds.includes(s.id)).map(s=>s.id);
  if(!studentIds.includes(picker.studentId)){setPickerNotice("Choose the student for this destination.");return;}
  const definition:CustomActivity={id:id(),studentId:picker.studentId,studentIds,title:customDraft.title.trim(),minutes,guidance:customDraft.guidance,section:picker.section==="Afternoon"?"Afternoon":"Morning"};
  const activity=newCustomMembers(definition,weekly).find(a=>a.studentId===picker.studentId);
  if(!activity){setPickerNotice("This student is no longer available.");return;}
  addPickerActivity(activity,activity.recommendations[0],definition,weekly);
 }
 function customStudentSelector(selected:string[],required:string[],onChange:(ids:string[])=>void,showCombined=true){
  const all=orderedStudents.map(s=>s.id),allChecked=all.every(s=>selected.includes(s));
  return <fieldset className="sc-custom-students"><legend>Students</legend>
   <label><input type="checkbox" checked={allChecked} disabled={all.every(s=>required.includes(s))} onChange={()=>onChange(allChecked?required:all)}/> All students</label>
   {orderedStudents.map(s=><label key={s.id}><input type="checkbox" checked={selected.includes(s.id)} disabled={required.includes(s.id)} onChange={()=>onChange(selected.includes(s.id)?selected.filter(k=>k!==s.id):[...selected,s.id])}/>{s.displayName}</label>)}
   {showCombined&&selected.length>1&&<small><UsersRound size={14} aria-hidden="true"/> Combined activity</small>}
  </fieldset>;
 }
 // A desk-created activity is a reusable definition only. Placement happens
 // through the same drag/quick-add controls as any other desk activity.
 function openDeskCustomActivity(){
  setEditing(null);
  setDeskCustomDraft({title:"",minutes:"15",weekly:"1",guidance:"Independent",studentIds:student?[student]:orderedStudents.length===1?[orderedStudents[0].id]:[],section:"Morning",arrangement:view==="Loop"?"Separate":"Combined",notice:""});
 }
 function saveDeskCustomActivity(){
  if(!deskCustomDraft)return;
  const minutes=Number(deskCustomDraft.minutes),weekly=customWeekly(deskCustomDraft.weekly);
  const studentIds=orderedStudents.filter(s=>deskCustomDraft.studentIds.includes(s.id)).map(s=>s.id);
  if(!deskCustomDraft.title.trim()||!Number.isInteger(minutes)||minutes<1||minutes>1440||!validCustomWeekly(weekly)||!studentIds.length){
   setDeskCustomDraft({...deskCustomDraft,notice:"Enter a name, whole minutes from 1 to 1440, times per week from 1 to 99 (or leave blank for unlimited), and choose at least one student."});return;
  }
  const definition:CustomActivity={id:id(),studentId:studentIds[0],studentIds,title:deskCustomDraft.title.trim(),minutes,guidance:deskCustomDraft.guidance,section:deskCustomDraft.section,arrangement:studentIds.length>1&&view!=="Loop"?deskCustomDraft.arrangement:"Separate"};
  setState(s=>registerCustomActivity(s,definition,weekly));
  if(student&&!studentIds.includes(student))setStudent("");
  setReviewOnly(false);
  setDeskClosed(v=>v.filter(subject=>subject!=="Custom activities"));
  setDeskCustomDraft(null);
  requestAnimationFrame(()=>document.querySelector(".sc-desk-list")?.scrollTo(0,0));
 }
 function deskCustomPanel(){
  if(!deskCustomDraft)return null;
  const draft=deskCustomDraft;
  const update=(patch:Partial<DeskCustomDraft>)=>setDeskCustomDraft({...draft,...patch,notice:""});
  return <div className="sc-modal-shade sc-picker-shade" onClick={()=>setDeskCustomDraft(null)}><section role="dialog" aria-modal="true" aria-label="Add custom activity to Scheduling Desk" className="sc-picker" onClick={e=>e.stopPropagation()}>
   <div className="sc-view-heading"><h2>Add custom activity</h2><button type="button" aria-label="Close custom activity editor" onClick={()=>setDeskCustomDraft(null)}>×</button></div>
   <form className="sc-custom-activity" onSubmit={e=>{e.preventDefault();saveDeskCustomActivity();}}>
    <label>Activity name<input autoFocus required maxLength={120} value={draft.title} onChange={e=>update({title:e.target.value})} placeholder="e.g. Lunch"/></label>
    <div className="sc-time-fields"><label>Times per week<input type="number" min={1} max={99} step={1} placeholder="Unlimited" value={draft.weekly} onChange={e=>update({weekly:e.target.value})}/></label><label>Minutes<input type="number" required min={1} max={1440} step={1} value={draft.minutes} onChange={e=>update({minutes:e.target.value})}/></label></div>
    {view!=="Loop"&&<label>Preferred time<select value={draft.section} onChange={e=>update({section:e.target.value as DeskCustomDraft["section"]})}><option>Morning</option><option>Afternoon</option></select></label>}
    <label>Guidance<select value={draft.guidance} onChange={e=>update({guidance:e.target.value as Guidance})}><option>Independent</option><option>Partly Guided</option><option>Guided</option></select></label>
    {customStudentSelector(draft.studentIds,[],ids=>update({studentIds:ids}),false)}
    {view!=="Loop"&&draft.studentIds.length>1&&<fieldset className="sc-custom-arrangement"><legend>Arrangement</legend>{(["Combined","Separate"] as const).map(value=><button type="button" key={value} aria-pressed={draft.arrangement===value} onClick={()=>update({arrangement:value})}><ArrangementSymbol value={value} size={16}/> {value}</button>)}</fieldset>}
    <div role="status" className="sc-picker-notice">{draft.notice}</div>
    <div className="sc-custom-actions"><button type="button" onClick={()=>setDeskCustomDraft(null)}>Cancel</button><button type="submit" disabled={!draft.title.trim()||!draft.studentIds.length}>Add to desk</button></div>
   </form>
  </section></div>;
 }
 function customDefinition(key:string){
  const a=lookup.get(key)?.a;
  return a?.scheduleOnly?practice.customActivities?.find(d=>"schedule-custom:"+d.id===a.identity):undefined;
 }
 function openCustomRoster(key:string){
  const definition=customDefinition(key),found=lookup.get(key);
  if(!definition||!found)return;
  const studentIds=(definition.studentIds??[definition.studentId]).filter(s=>orderedStudents.some(p=>p.id===s));
  setEditing(null);setCustomRoster({key,title:definition.title,studentIds,arrangement:found.a.arrangement==="Combined"?"Combined":"Separate",notice:""});
 }
 function applyCustomRoster(){
  if(!customRoster)return;
  const definition=customDefinition(customRoster.key);
  if(!definition){setCustomRoster(null);return;}
  const previous=definition.studentIds??[definition.studentId];
  const removed=previous.filter(s=>orderedStudents.some(p=>p.id===s)&&!customRoster.studentIds.includes(s));
  const count=removed.length?customPlacementCount(practice,definition.id,removed):0;
  const result=editCustomActivity(practice,definition.id,customRoster,{students:orderedStudents,activities,plan,choices,preferredKey:customRoster.key,newId:id});
  if(result.reason){setCustomRoster({...customRoster,notice:result.reason});return;}
  const commit=()=>{setState(result.state);setCustomRoster(null);};
  if(count){setConfirmation({title:"Remove students from "+definition.title+"?",message:count+" weekday or loop placement"+(count===1?"":"s")+" for the removed students will be deleted. Other students’ placements will remain.",action:"Remove and save",apply:commit});return;}
  commit();
 }
 function deleteCustomDefinition(){
  if(!customRoster)return;
  const definition=customDefinition(customRoster.key);
  if(!definition)return;
  const count=customPlacementCount(practice,definition.id);
  setConfirmation({title:"Delete "+definition.title+"?",message:count?"This deletes the reusable activity and all "+count+" weekday or loop placement"+(count===1?"":"s")+". Other activities will remain.":"This deletes the reusable activity from the picker and Scheduling Desk.",action:"Delete activity",apply:()=>{setState(s=>removeCustomActivity(s,definition.id));setCustomRoster(null);}});
 }
 function customRosterPanel(){
  if(!customRoster)return null;
  const definition=customDefinition(customRoster.key);
  if(!definition)return null;
  return <div className="sc-modal-shade sc-picker-shade" onClick={()=>setCustomRoster(null)}><section role="dialog" aria-modal="true" aria-label={"Edit custom activity: "+definition.title} className="sc-picker" onClick={e=>e.stopPropagation()}>
   <div className="sc-view-heading"><h2>Edit custom activity</h2><button type="button" aria-label="Close custom activity editor" onClick={()=>setCustomRoster(null)}>×</button></div>
   <form className="sc-custom-activity" onSubmit={e=>{e.preventDefault();applyCustomRoster();}}>
    <label>Activity name<input autoFocus required maxLength={120} value={customRoster.title} onChange={e=>setCustomRoster({...customRoster,title:e.target.value,notice:""})}/></label>
    {customStudentSelector(customRoster.studentIds,[],ids=>setCustomRoster({...customRoster,studentIds:ids,arrangement:ids.length<2?"Separate":customRoster.studentIds.length<2?"Combined":customRoster.arrangement,notice:""}),false)}
    {customRoster.studentIds.length>1&&<fieldset className="sc-custom-arrangement"><legend>Arrangement</legend>{(["Combined","Separate"] as const).map(value=><button type="button" key={value} aria-pressed={customRoster.arrangement===value} onClick={()=>setCustomRoster({...customRoster,arrangement:value,notice:""})}><ArrangementSymbol value={value} size={16}/> {value}</button>)}</fieldset>}
    <small className="sc-custom-edit-note">{customRoster.arrangement==="Combined"&&customRoster.studentIds.length>1?"Combined students share weekday timing. New students join existing weekday occurrences when a current participant remains.":"Separate activities keep existing placements; newly assigned students can schedule their own."} Changes apply to the reusable activity. Loop placements remain individual.</small>
    <div role="status" className="sc-picker-notice">{customRoster.notice}</div>
    <div className="sc-custom-actions sc-custom-edit-actions"><button type="button" className="sc-custom-delete" onClick={deleteCustomDefinition} aria-label={"Delete custom activity "+definition.title}><Trash2 size={15} aria-hidden="true"/> Delete</button><button type="button" onClick={()=>setCustomRoster(null)}>Cancel</button><button type="submit" disabled={!customRoster.title.trim()||!customRoster.studentIds.length}>Save</button></div>
   </form>
  </section></div>;
 }
 function pickerRows(a:Activity){
  const selected=choices[a.key];
  return rowsFor(a).filter(r=>{
   if(a.method==="Choose one"&&selected&&r.id!==selected)return false;
   const key=intentKey(a.key,r.id);
   if(!["Ready","Choose recommendation","No applicable recommendation"].includes(a.status)||duration(key)<=0)return false;
   const target=state.intentions[key]?.weekly??r.weekly;
   // Weekday and loop allocations have independent frequency counts.
   if(picker?.loopId)return available(key,r,picker.loopId);
   return target==null||(r.weeklyPlus&&state.intentions[key]?.weekly==null)||state.weekday.filter(p=>p.key===key).length<target;
  });
 }
 function activityPicker(){
  if(!picker)return null;
  const options=activities.filter(a=>a.studentId===picker.studentId&&(a.title+" "+a.subject).toLowerCase().includes(pickerSearch.toLowerCase())&&pickerRows(a).length);
  const daily=picker.loopId===dailyWorkId;
  const recommendedDaily=(a:Activity,r:Row)=>((a.scheduleOnly?targetFor(intentKey(a.key,r.id),r):r.weekly)??0)>=schoolDays.length;
  const groups=new Map<string,{a:Activity;rows:Row[]}[]>();
  for(const a of options){const rows=pickerRows(a);const entries=a.method==="Choose one"?[rows]:rows.map(r=>[r]);for(const rr of entries){const chosen=rr.find(r=>r.id===pickerChoices[a.key])??rr.find(r=>a.recommendedIds.includes(r.id))??rr[0];const group=(daily?(recommendedDaily(a,chosen)?"Recommended daily · ":"Other activities · "):"")+a.subject;const list=groups.get(group)??[];list.push({a,rows:rr});groups.set(group,list);}}
  const grouped=[...groups].sort(([a,left],[b,right])=>(daily?Number(b.startsWith("Recommended"))-Number(a.startsWith("Recommended")):0)||compareSubjects(left[0].a.subject,right[0].a.subject));
  const shared=picker.loopId?combinedLoopMembers(state,picker.loopId):[];
  const person=shared.length?state.loops.find(l=>l.id===picker.loopId)?.title:plan.students.find(s=>s.id===picker.studentId)?.displayName;
  const destination=picker.loopId?(daily?"Daily work":state.loops.find(l=>l.id===picker.loopId)?.title):picker.day+" · "+picker.section;
  return <div className="sc-modal-shade sc-picker-shade" onClick={()=>setPicker(null)}><section role="dialog" aria-modal="true" aria-label="Add activity" className="sc-picker" onClick={e=>e.stopPropagation()}>
   <div className="sc-view-heading"><h2>Add to {person}</h2><button type="button" aria-label="Close activity picker" onClick={()=>setPicker(null)}>×</button></div>
   <div className="sc-picker-destination">{!picker.loopId&&(picker.section==="Morning"?<Sun size={17} aria-hidden="true"/>:picker.section==="Afternoon"?<Sunset size={17} aria-hidden="true"/>:null)}{shared.length?<><ArrangementSymbol value="Combined" size={16}/> {orderedStudents.filter(s=>shared.includes(s.id)).map(s=>s.displayName).join(", ")}</>:destination}{picker.opening?" · Fill "+gapLabel(picker.opening)+" opening":""}{picker.startMinute!==undefined?" · "+clockLabel(picker.startMinute):""}</div>
   {picker.chooseStudent&&shownStudents.length>1&&<label className="sc-timetable-picker-student">Student<select value={picker.studentId} onChange={e=>{setPickerNotice("");setPicker({...picker,studentId:e.target.value});}}>{shownStudents.map(s=><option key={s.id} value={s.id}>{s.displayName}</option>)}</select></label>}
   {customDraft?<form className="sc-custom-activity" onSubmit={e=>{e.preventDefault();createCustomActivity();}}>
    <label>Activity name<input autoFocus required maxLength={120} value={customDraft.title} onChange={e=>setCustomDraft({...customDraft,title:e.target.value})} placeholder="e.g. Snack break"/></label>
    <div className="sc-time-fields"><label>Times per week<input type="number" min={1} max={99} step={1} placeholder="Unlimited" value={customDraft.weekly} onChange={e=>setCustomDraft({...customDraft,weekly:e.target.value})}/></label><label>Minutes<input type="number" required min={1} max={1440} step={1} value={customDraft.minutes} onChange={e=>setCustomDraft({...customDraft,minutes:e.target.value})}/></label></div>
    <label>Guidance<select value={customDraft.guidance} onChange={e=>setCustomDraft({...customDraft,guidance:e.target.value as Guidance})}><option>Independent</option><option>Partly Guided</option><option>Guided</option></select></label>
    {!picker.loopId&&orderedStudents.length>1&&customStudentSelector(customDraft.studentIds,[picker.studentId],ids=>setCustomDraft({...customDraft,studentIds:ids}))}
    <div role="status" className="sc-picker-notice">{pickerNotice}</div>
    <div className="sc-custom-actions"><button type="button" onClick={()=>{setCustomDraft(null);setPickerNotice("");}}>Cancel</button><button type="submit">Add activity</button></div>
   </form>:<>
   <input autoFocus type="search" placeholder="Find an activity…" aria-label="Search activities to add" value={pickerSearch} onChange={e=>setPickerSearch(e.target.value)}/>
   <button type="button" className="sc-custom-trigger" onClick={()=>{setPickerNotice("");setCustomDraft({title:"",minutes:"15",weekly:"1",guidance:"Independent",studentIds:[picker.studentId]});}}><Plus size={16} aria-hidden="true"/><span>Add custom activity</span></button>
   <div role="status" className="sc-picker-notice">{pickerNotice}</div><div className="sc-picker-list">{grouped.map(([subject,items],index)=>{const tier=daily?(subject.startsWith("Recommended")?"Recommended daily":"Other activities"):"";const newTier=daily&&(index===0||!grouped[index-1][0].startsWith(tier));const closed=closedSubjects.includes(subject)&&!pickerSearch;return <section key={subject} style={{"--sc-subject":subjectColor(items[0].a.subject)} as CSSProperties}>{newTier&&<div className={"sc-picker-tier"+(tier==="Recommended daily"?" sc-tier-recommended":"")}><h3>{tier==="Recommended daily"?"Recommended daily work":"Other activities"}</h3><small>{tier==="Recommended daily"?"Alveary recommends these five or more times a week.":"Available if you prefer to include them in your daily rhythm."}</small></div>}<button type="button" className="sc-picker-subject" aria-expanded={!closed} onClick={()=>setClosedSubjects(v=>v.includes(subject)?v.filter(x=>x!==subject):[...v,subject])}><ChevronDown size={13} aria-hidden="true" style={{transform:closed?"rotate(-90deg)":undefined}}/><strong>{daily?items[0].a.subject:subject}</strong><span>{items.length}</span></button>{!closed&&items.map(({a,rows})=>{const r=rows.find(r=>r.id===pickerChoices[a.key])??rows.find(r=>a.recommendedIds.includes(r.id))??rows[0];const key=intentKey(a.key,r.id),target=targetFor(key,r),count=(picker.loopId?state.entries:state.weekday).filter(p=>p.key===key).length;const batch=pickerBatch(a,r);return <div className="sc-picker-entry" key={a.key+":"+rows[0].id}><button type="button" className="sc-picker-option" onClick={()=>addPickerActivity(a,r)}><span><strong>{a.title}</strong>{batch&&<small className="sc-picker-combined"><UsersRound size={12} aria-label="Combined students"/> {batch.members.map(m=>m.studentName).join(", ")}</small>}{r.note&&<small>{r.note}</small>}</span><small>{duration(key)}m{(!a.scheduleOnly||target!=null)&&!shared.length&&" · "+count+"/"+(target??"—")}</small></button>{rows.length>1&&<select aria-label={"Recommendation for "+a.title} value={r.id} onChange={e=>setPickerChoices(v=>({...v,[a.key]:e.target.value}))}>{rows.map(x=><option key={x.id} value={x.id}>{x.gradeBand?"Grades "+x.gradeBand:""} · {x.minutes}m{x.id&&a.recommendedIds.includes(x.id)?" · Recommended":""}</option>)}</select>}</div>;})}</section>;})}{!options.length&&<p>{shared.length?"No compatible activities available for all participating students.":"No remaining matching activities."}</p>}</div>
   <button type="button" onClick={()=>setPicker(null)}>Done</button></>}
  </section></div>;
 }
 function openQuickLook(e:MouseEvent<HTMLButtonElement>,target:NonNullable<typeof quickLook>){
  quickLookOpener.current=e.currentTarget;
  const ancestors:{node:HTMLElement;top:number;left:number}[]=[];
  for(let node=e.currentTarget.parentElement;node;node=node.parentElement){if(node.scrollHeight>node.clientHeight||node.scrollWidth>node.clientWidth)ancestors.push({node,top:node.scrollTop,left:node.scrollLeft});}
  quickLookScroll.current={x:window.scrollX,y:window.scrollY,ancestors};
  setEditing(null);setDailyMoveNotice("");setQuickLook(target);
 }
 function closeQuickLook(){
  const opener=quickLookOpener.current,scroll=quickLookScroll.current;
  quickLookScroll.current=null;
  setQuickLook(null);setEditing(null);setDailyMoveNotice("");
  requestAnimationFrame(()=>{
   if(scroll){for(const {node,top,left} of scroll.ancestors){if(node.isConnected){if(node.scrollTop!==top)node.scrollTop=top;if(node.scrollLeft!==left)node.scrollLeft=left;}}if(window.scrollX!==scroll.x||window.scrollY!==scroll.y)window.scrollTo(scroll.x,scroll.y);}
   (opener?.isConnected?opener:timeSummaryTrigger.current)?.focus({preventScroll:true});
  });
 }
 function weekQuickLookAction(day:string,s:{id:string;displayName:string},surface:"Blocks"|"Timetable"){return <button type="button" className="sc-look-button sc-time-student-look" title={"View "+s.displayName+"’s week"} aria-label={"Quick look at "+s.displayName+"’s week"} onClick={e=>openQuickLook(e,{day,studentId:s.id,mode:"week",surface})}><span className="sc-timetable-heading-name">{s.displayName}</span><Search size={14} aria-hidden="true"/></button>;}
 function weeklyQuickBoard(surface:"Blocks"|"Timetable",students:typeof shownStudents){
  const timed=surface==="Timetable",projected=surface==="Blocks"||blocksAvailable;
  const projections=weekdays.map(day=>projected?blockDay(day):null);
  const columns="repeat("+Math.max(1,weekdays.length)+",minmax(var(--sc-week-day-min),1fr))";
  const gridTemplateColumns=(timed?"var(--sc-time-rail-width) ":"")+columns;
  const visibleIds=new Set(state.weekday.filter(p=>students.some(s=>s.id===studentForKey(p.key))).map(p=>p.id));
  return <div className="sc-board-scroll sc-week-quick-scroll"><div className={"sc-week-quick-grid"+(timed?" is-timetable":" is-blocks")} style={{minWidth:"calc("+Math.max(1,weekdays.length)+" * var(--sc-week-day-min) + "+(timed?"var(--sc-time-rail-width)":"0px")+")"}}>
   <div className="sc-week-quick-headings" style={{gridTemplateColumns}}>{timed&&<div/>}{weekdays.map(day=><h3 key={day} className="sc-week-quick-day-heading sc-timetable-total-heading"><span>{day}</span>{students.length===1&&timetableHeadingTotals(day,students[0].id)}</h3>)}</div>
   {(["Morning","Afternoon"] as const).filter(section=>periodFilter==="Both"||periodFilter===section).flatMap(section=>{
    const groups=projections.map((p,i)=>{
     const gs=p?.[section].groups??[];
     // Keep the same temporary unassigned drop destination as the daily Blocks view.
     if(!timed&&dragging&&gs.length&&!gs.some(g=>!g.block)&&!(foundationalPeriodBlocks(practice.blocks)&&activeFamilyBlocks(practice.blocks,weekdays[i],section).length===1)){
      return [...gs,{block:null,placementIds:[],alignment:resolveDailyAlignment({...alignmentInput({day:weekdays[i],section},practice),rows:[],spacing:[]}),elapsed:0,target:null,start:null,end:null,lateBy:null,gapBefore:null}];
     }
     return gs;
    });
    const blockIds=[...new Set(groups.flatMap(gs=>gs.flatMap(g=>g.block?[g.block.id]:[])))];
    const blocks=blockIds.flatMap(id=>{const b=groups.flat().find(g=>g.block?.id===id)?.block;return b?[b]:[];}).sort((a,b)=>(clockMinute(a.startGoal)??1440)-(clockMinute(b.startGoal)??1440)||a.id.localeCompare(b.id));
    const hasUnassigned=!projected||groups.some(gs=>gs.some(g=>!g.block&&(timed||!gs.some(x=>x.block)||dragging||g.placementIds.some(id=>visibleIds.has(id))||g.alignment?.lanes.some(l=>students.some(s=>s.id===l.studentId)&&l.intentionalGaps.length))));
    const sections:(FamilyBlock|null)[]=[...blocks,...(hasUnassigned?[null]:[])];
    return sections.map(block=>{
     const cells=weekdays.map((_,i)=>projected?groups[i].find(g=>(g.block?.id??null)===(block?.id??null))??null:undefined);
     const clocks=cells.map((g,i)=>g===null?null:g?blockClock(g):dayClock(weekdays[i])[section]);
     const window=weeklyClockWindow(clocks,dragging||gapDragging)??undefined;
     const title=block?.title??(blocks.length?"Not in a block":section==="Morning"?"Morning":"Afternoon Work");
     const goal=block?.startGoal??(section==="Morning"?clockMorning:clockAfternoon);
     const target=clockMinute(goal);
     const editStart=(value:string)=>{if(block){const error=saveFamilyBlocks((practice.blocks??[]).map(b=>b.id===block.id?{...b,startGoal:value}:b));if(error)setDailyMoveNotice(error);}else (section==="Morning"?changeTimetableMorning:changeTimetableAfternoon)(value);};
     const editDay=weekdays[cells.findIndex(g=>g!==null)]??weekdays[0];
     const sectionId=block?"block:"+block.id:"period:"+section;
     const timeDisplay=sectionPreference.display(sectionId,!timed);
     const showSectionTotals=timeDisplay==="totals"||timeDisplay==="both";
     const showSectionStart=(timeDisplay==="start"||timeDisplay==="both")&&(block||!blocks.length)&&target!==null;
     const sectionTitle=<SectionTitle title={title} sectionId={sectionId} preference={sectionPreference} onEdit={block?anchor=>timetableBlockEditor.open(anchor,block,"name",editDay,!timed):undefined} startControl={timed&&(block||!blocks.length)?<PeriodStartField section={title} goal={goal} actual={target} onChange={editStart}/>:undefined}/>;
     return <section key={section+":"+(block?.id??"unassigned")} className={timed?"sc-week-timetable-section":"sc-family-block sc-week-block-section"+(block?" is-named":" is-unassigned")} style={timed?undefined:{"--sc-block-color":block?.color??"#d2d6d2"} as CSSProperties} aria-label={title}>
      {timed?<div className="sc-timetable-period-heading sc-week-section-heading sc-timetable-aligned-heading" style={{gridTemplateColumns}}><div className="sc-timetable-period-label">{sectionTitle}</div>{showSectionStart?<span className="sc-section-target-time" style={{gridColumn:"2 / -1",gridRow:2}}>{clockLabel(target!)}</span>:showSectionTotals&&weekdays.map((day,i)=>{const rows=dayRows(state,day,section,students[0]?.id).filter(p=>cells[i]===undefined||cells[i]?.placementIds.includes(p.id));const minutes=lessonMinutes(rows);return <span className="sc-week-lesson-totals" key={day} style={{gridColumn:i+2,gridRow:2}} title={day+" "+title+" lesson total"}>{cells[i]===null?"—":minutes===null?"—":timeLabel(minutes)}</span>;})}</div>:
       <div className="sc-timetable-period-heading sc-family-block-heading sc-week-section-heading sc-section-option-heading"><h3 className="sc-family-block-title">{sectionTitle}</h3>{showSectionStart&&<span className="sc-section-target-time">{clockLabel(target!)}</span>}</div>}
      <div className="sc-week-section-grid" style={{gridTemplateColumns}}>
       {timed&&(window?<WeeklyTimeRail window={window}/>:<div/>)}
       {weekdays.map((day,i)=><div key={day} className={"sc-week-section-cell"+(cells[i]===null?" is-absent":"")} aria-label={day+" "+title}>
        {cells[i]===null?<div className="sc-week-absent" style={timed&&window?{minHeight:window.height*CLOCK_SCALE}:undefined}>Not scheduled</div>:timed?timetableDaySections(day,students,"quick-timetable",{section,group:cells[i]??undefined,window}):cells[i]?<>{showSectionTotals&&<div className="sc-week-block-duration">{(()=>{const minutes=lessonMinutes(state.weekday.filter(p=>cells[i]!.placementIds.includes(p.id)&&visibleIds.has(p.id)));return minutes===null?"—":timeLabel(minutes);})()}</div>}{renderBlocksDay(day,students,true,null,{section,group:cells[i]!})}{!!projections[i]?.[section].issues.length&&<p role="status" className="sc-daily-layout-note">Resolve block or lesson order to restore the time calculation.</p>}</>:null}
       </div>)}
      </div>
     </section>;
    });
   })}
  </div></div>;
 }
 function quickLookPanel(){
  if(!quickLook)return null;
  const d=quickLook.day,week=quickLook.mode==="week",person=plan.students.find(s=>s.id===quickLook.studentId);
  const columns=weekdays.map(day=>({day,studentId:quickLook.studentId,title:day}));
  const surface=quickLook.surface,weeklyStudent=orderedStudents.filter(s=>s.id===quickLook.studentId);
  return <div className="sc-modal-shade" onClick={closeQuickLook}><section role="dialog" aria-modal="true" aria-label="Editable quick look" className={"sc-quick-look"+(surface?" sc-week-quick-look":"")+(surface==="Timetable"?" is-timetable-quick-look":"")} onClick={e=>e.stopPropagation()}>
   <div className="sc-view-heading"><h2>{week?person?.displayName:d} · Quick look{singlePeriodHeading()}</h2><div className="sc-quick-look-actions">{periodFilterControls()}{!week&&dailyDensityControls()}{surface!=="Blocks"&&<ScheduleAppearanceToggle value={scheduleAppearance} onChange={setScheduleAppearance}/>}<button ref={quickLookClose} type="button" aria-label="Close quick look" onClick={closeQuickLook}>×</button></div></div>
   <p className="sc-preview">Edit placements here; changes appear immediately in the main schedule.</p>
   {dailyMoveNotice&&<div role="status" className="sc-daily-layout-note">{dailyMoveNotice} <button type="button" onClick={()=>setDailyMoveNotice("")}>Dismiss</button></div>}
   {surface?weeklyQuickBoard(surface,weeklyStudent):!week?familyDailyBoard(d,orderedStudents,"quick-day"):<div className="sc-board-scroll"><div className="sc-board" style={{gridTemplateColumns:"repeat("+Math.max(1,columns.length)+",minmax(145px,1fr))",minWidth:Math.max(1,columns.length)*150}}>
    {columns.map(c=>columnHeading(c.title,c.day,c.studentId))}
    {showMorning&&columns.map(c=>daySection(c.day,"Morning",c.studentId,"quick"))}
    {showAfternoon&&<>{periodFilter==="Both"&&<div className="sc-section-divider" role="heading" aria-level={3}><span>Afternoon Work</span></div>}{columns.map(c=>daySection(c.day,"Afternoon",c.studentId,"quick"))}</>}
   </div></div>}
  </section></div>;
 }
 function singlePeriodHeading(){return periodFilter==="Both"?null:<span className="sc-single-period-heading">{periodFilter==="Morning"?<><Sun size={14} aria-hidden="true"/>Morning Lessons</>:<><Sunset size={14} aria-hidden="true"/>Afternoon Work</>}</span>;}
 function studentWeek(s:typeof shownStudents[number]){
  return <section key={s.id} className="sc-student-week"><h3>{s.displayName}{singlePeriodHeading()}</h3><div className="sc-board-scroll" ref={node=>{registerWeeklyScroll(s.id,node);}} onScroll={e=>syncWeeklyScroll(e.currentTarget)}><div className="sc-board" style={{gridTemplateColumns:"repeat("+weekdays.length+",minmax(var(--sc-column-min),1fr))",minWidth:"calc("+weekdays.length+" * var(--sc-column-min) + "+Math.max(0,weekdays.length-1)*6+"px)"}}>
   {weekdays.map(d=>columnHeading(d,d,s.id,<button type="button" className="sc-look-button" aria-label={"Quick look at "+d+" for "+s.displayName} title="Compare students on this day" onClick={e=>openQuickLook(e,{day:d,studentId:s.id})}><Search size={14} aria-hidden="true"/></button>))}
   {showMorning&&weekdays.map(d=>daySection(d,"Morning",s.id))}
   {showAfternoon&&<>{periodFilter==="Both"&&<div className="sc-section-divider" role="heading" aria-level={3}><span>Afternoon Work</span></div>}{weekdays.map(d=>daySection(d,"Afternoon",s.id))}</>}
  </div></div></section>;
 }
 function gapKey(g:OpenSpaceSource){return g.id??JSON.stringify([g.day,g.section,g.studentId,g.beforePlacementId]);}
 function gapLabel(g:OpenSpaceSource){return g.minutes+" min";}
 // Use the full family projection even when the board is filtered to one student.
 const gapProjections=new Map<string,ReturnType<typeof resolveDailyAlignment>>();
 function alignmentInput(source:Pick<OpenSpaceSource,"day"|"section">,s:typeof practice){
  const rows=s.weekday.filter(p=>lookup.has(p.key));
  const batches=[...allGroups.values()].flatMap(group=>deskBatches(group,plan,choices,s));
  return {rows,studentIds:orderedStudents.map(p=>p.id),batches,day:source.day,section:source.section,duration:(k:string)=>s.intentions[k]?.minutes??lookup.get(k)?.r.minutes??0,spacing:s.dailySpacing};
 }
 function projectGap(source:Pick<OpenSpaceSource,"day"|"section">,s:typeof practice){
  return resolveDailyAlignment(alignmentInput(source,s));
 }
 function hasLaneOrderConflict(day:string,section:string,studentId:string){
  if(!conflictsVisible)return false;
  const projection=gapProjection({day,section});
  return projection.nodes.some(n=>n.shared&&n.studentIds.includes(studentId)&&projection.conflict?.nodeIds.includes(n.id));
 }
 function orderReviewButton(day:string,section:string,compact=false){
  if(!conflictsVisible)return null;
  return <button type="button" className="sc-order-review-trigger" aria-label={"Review combined lesson order for "+day+" "+section.toLowerCase()} onClick={e=>{orderReviewOpener.current=e.currentTarget;setEditing(null);setOrderReviewChoice("");setOrderReview({day,section});}}><TriangleAlert size={14} aria-hidden="true"/><span className="sc-order-review-message">{compact?"Review lesson order":"Combined lesson order needs review"}</span><span className="sc-order-review-action">{!compact&&"Review order"}<ChevronRight size={15} aria-hidden="true"/></span></button>;
 }
 function closeOrderReview(){
  setOrderReview(null);
  requestAnimationFrame(()=>{const opener=orderReviewOpener.current;if(opener?.isConnected)opener.focus({preventScroll:true});else if(quickLook)quickLookClose.current?.focus({preventScroll:true});else if(orderReview)document.getElementById("sc-day-"+orderReview.day)?.querySelector<HTMLElement>("h3")?.focus({preventScroll:true});});
 }
 function applyOrderReview(optionId:string){
  if(!orderReview)return;
  const source=orderReview;
  setState(s=>applyDailyOrderReview(s,alignmentInput(source,s),optionId));
  setOrderReviewChoice("");
  requestAnimationFrame(()=>orderReviewClose.current?.focus({preventScroll:true}));
 }
 function orderReviewPanel(){
  if(!orderReview)return null;
  const {day,section}=orderReview;
  const input=alignmentInput(orderReview,state),review=dailyOrderReview(input);
  const {aligned,options}=review;
  if(!aligned.conflict)return null;
  const preview=dailyOrderPreview(input,review,orderReviewChoice),suggestion=preview.option;
  const students=orderedStudents.filter(s=>preview.studentIds.includes(s.id));
  const byId=new Map(state.weekday.map(p=>[p.id,p]));
  const lesson=(pid:string)=>{const p=byId.get(pid);if(!p)return "Activity";const occurrences=state.weekday.filter(q=>q.key===p.key&&q.day===p.day&&q.section===p.section);return titleFor(p.key)+(occurrences.length>1?" ("+(occurrences.findIndex(q=>q.id===pid)+1)+" of "+occurrences.length+")":"");};
  const person=(sid:string)=>orderedStudents.find(s=>s.id===sid)?.displayName??"Student";
  const describe=(o:typeof options[number])=>o.kind==="move"?person(o.studentId)+": Move "+lesson(o.placementId)+" "+o.direction+" "+lesson(o.relativeToId):o.changes.map(c=>person(c.studentId)).join(", ")+": Follow "+person(o.studentId)+"’s combined lesson order";
  const changeNote=(o:typeof options[number])=>o.kind==="move"?person(o.studentId)+"’s "+lesson(o.placementId)+" moved "+o.direction+" "+lesson(o.relativeToId):o.changes.map(c=>person(c.studentId)).join(", ")+" now follow "+person(o.studentId)+"’s combined lesson order";
  const previewCard=(p:WeekdayPlacement,_sid:string,names?:string[])=><article className="sc-tile sc-review-preview-card" style={tint(p.key)}><div className="sc-tile-top"><strong>{lesson(p.id)}</strong></div><div className="sc-card-footer"><span className="sc-inline-pref">{duration(p.key)} min</span>{names&&<span className="sc-daily-shared-names" title={names.join(", ")}>· {names.join(", ")}</span>}</div></article>;
  const fallback=(period:string,sid:string)=>{
   const rows=preview.rows.filter(p=>p.section===period&&studentForKey(p.key)===sid);
   return <div key={sid} className="sc-day-zone"><div className="sc-section-total"><strong>{timeLabel(rows.reduce((sum,p)=>sum+duration(p.key),0))}</strong></div>{rows.map(p=><div key={p.id}>{previewCard(p,sid)}</div>)}</div>;
  };
  return <div className="sc-modal-shade sc-order-review-shade" onClick={closeOrderReview}><section role="dialog" aria-modal="true" aria-label="Review combined lesson order" className="sc-order-review-panel" onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key!=="Tab")return;const buttons=e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled),select:not(:disabled)");const first=buttons[0],last=buttons[buttons.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}>
   <div className="sc-view-heading"><h2>Combined lesson order</h2><button ref={orderReviewClose} type="button" aria-label="Close order review" onClick={closeOrderReview}>×</button></div>
   <p className="sc-preview">{day} · {section}</p>
    <div className="sc-review-preview-heading"><strong>{suggestion?"Suggested resolution":"Current order"}</strong><small>Only affected combined lessons shown</small></div>
    <DailyBoard previewSection={section} mode={dailyDensity} day={day} students={students} rows={preview.rows} batches={input.batches}
     duration={duration} timeLabel={timeLabel} tint={tint}
     heading={s=>columnHeading(s.displayName,day,s.id)}
     card={previewCard} fallback={fallback}
     reviewOrder={()=>null} hasHiddenOrderConflict={()=>false} add={()=>null} dropSlot={()=>null} gapDrop={()=>null} gapControl={()=>null} spacingControls={()=>null}/>
    {suggestion?<div className="sc-review-change-note" role="status"><strong>{changeNote(suggestion)}.</strong>{suggestion.remaining>0&&<small>This improves the order, but further review is needed.</small>}</div>:<p role="status">No verified automatic adjustment is available. Return to the schedule to reorder the affected lessons manually.</p>}
    {options.length>1&&<label className="sc-review-alternative">Other suggestions<select value={suggestion?.id??""} aria-label="Choose a suggested resolution" onChange={e=>setOrderReviewChoice(e.target.value)}>{options.map(o=><option key={o.id} value={o.id}>{describe(o)}</option>)}</select></label>}
    <div className="sc-review-actions"><button type="button" onClick={closeOrderReview}>Back to schedule</button>{suggestion&&<button type="button" className="sc-review-apply" onClick={()=>applyOrderReview(suggestion.id)}>Apply resolution</button>}</div>
  </section></div>;
 }
 function gapProjection(source:Pick<OpenSpaceSource,"day"|"section">){
  const key=JSON.stringify([source.day,source.section]);
  let projected=gapProjections.get(key);
  if(!projected){projected=projectGap(source,state);gapProjections.set(key,projected);}
  return projected;
 }
 // Dismiss only after the committed family projection confirms resolution.
 const orderReviewResolved=!!orderReview&&!gapProjection(orderReview).conflict;
 useEffect(()=>{if(orderReviewResolved)closeOrderReview();},[orderReviewResolved,orderReview,quickLook]);
 // Compare the full family even in a filtered view; show only pairs relevant
 // to the visible students. This notice never participates in drop validation.
 const teacherOverlapCache=new Map<string,ReturnType<typeof teacherGuidedOverlaps>>();
 function teacherOverlapsFor(day:string,section:string){
  const key=JSON.stringify([day,section]);
  let overlaps=teacherOverlapCache.get(key);
  if(!overlaps){
   const byId=new Map(state.weekday.map(p=>[p.id,p]));
   const projected=view==="Timetable"&&blocksAvailable?blockDay(day)[section==="Morning"?"Morning":"Afternoon"].groups.flatMap(g=>g.alignment?[g.alignment]:[]):[gapProjection({day,section})];
   overlaps=projected.flatMap(alignment=>teacherGuidedOverlaps(alignment,pid=>{
    const p=byId.get(pid);return p?effectiveGuidance(state.intentions[p.key],lookup.get(p.key)?.r.teacher):null;
   }));
   overlaps=overlaps.filter(o=>!dismissedTeacherOverlaps.has(teacherOverlapKey(day,section,o)));
   teacherOverlapCache.set(key,overlaps);
  }
  return overlaps;
 }
 function teacherOverlapNotice(day:string,section:string,visibleIds:string[],compact=false,surface?:"main"|"agenda"){
  if(!conflictsVisible)return null;
  const relevant=teacherOverlapsFor(day,section).filter(o=>[...o.first.studentIds,...o.second.studentIds].some(s=>visibleIds.includes(s)));
  if(!relevant.length)return null;
  const hiddenIds=new Set(relevant.flatMap(o=>[...o.first.studentIds,...o.second.studentIds]).filter(s=>!visibleIds.includes(s)));
  const hiddenNames=orderedStudents.filter(s=>hiddenIds.has(s.id)).map(s=>s.displayName);
  const minutes=teacherOverlapMinutes(relevant);
  const isOpen=!!surface&&crossLaneReview?.scope===surface&&crossLaneReview.day===day&&crossLaneReview.section===section&&crossLaneReview.studentId===visibleIds[0];
  return <details className={"sc-teacher-overlap"+(compact?" is-compact":"")} open={surface?isOpen:undefined}>
   <summary onClick={surface?e=>{e.preventDefault();setCrossLaneReview(isOpen?null:{scope:surface,day,section,studentId:visibleIds[0]});}:undefined}><span className="sc-guidance-glyph is-guided" aria-hidden="true">T</span><span>{compact?"Teacher overlap":"Possible teacher-guided overlap"}</span><span className="sc-teacher-overlap-action"><span>Review</span><ChevronDown size={14} aria-hidden="true"/></span></summary>
   <div className="sc-teacher-overlap-detail"><div className="sc-teacher-overlap-message"><strong>{minutes} min overlap</strong><p>Consider adjusting the outlined lessons if the same teacher is needed.{hiddenNames.length>0&&<> Other students involved: {hiddenNames.join(", ")}.</>}</p></div><button type="button" className="sc-teacher-dismiss" onClick={()=>dismissTeacherOverlaps(relevant.map(o=>teacherOverlapKey(day,section,o)))}>Dismiss</button></div>
  </details>;
 }
 const crossLaneReviewValid=!!crossLaneReview&&conflictsVisible&&weekdays.includes(crossLaneReview.day)&&teacherOverlapsFor(crossLaneReview.day,crossLaneReview.section).some(o=>[...o.first.studentIds,...o.second.studentIds].includes(crossLaneReview.studentId));
 useEffect(()=>{if(crossLaneReview&&!crossLaneReviewValid)setCrossLaneReview(null);},[crossLaneReview,crossLaneReviewValid]);
 function gapTargets(source:OpenSpaceSource){return openingMoveTargets(gapProjection(source),source);}
 function editGap(source:OpenSpaceSource){
  const targets=gapTargets(source);
  if(!targets.length)return;
  setGapEditor({source,target:targets[0]});
  setEditing(null);
 }
 function moveGap(source:OpenSpaceSource,target:string,minutes:number){
  const newId=id();
  setState(s=>{
   const gaps=s.dailySpacing??[],rows=s.weekday.filter(p=>lookup.has(p.key));
   const next=editBoundedOpenSpace(gaps,rows,projectGap(source,s),source,target,minutes,newId);
   return next===gaps?s:{...s,dailySpacing:next};
  });
 }
 function applyGapEditor(){
  if(!gapEditor)return;
  const {source,target}=gapEditor;
  if(!gapTargets(source).includes(target))return;
  moveGap(source,target,source.minutes);
  setGapEditor(null);setEditing(null);
 }
 function gapEditorPanel(){
  if(!gapEditor)return null;
  const {source,target}=gapEditor;
  const targets=gapTargets(source);
  const valid=targets.includes(target);
  const person=orderedStudents.find(s=>s.id===source.studentId)?.displayName??"Student";
  const rows=dayRows(state,source.day,source.section,source.studentId).filter(p=>targets.includes(p.id));
  return <div className="sc-modal-shade" onClick={()=>setGapEditor(null)}><section role="dialog" aria-modal="true" aria-label="Edit open time" className="sc-gap-editor" onClick={e=>e.stopPropagation()}>
   <div className="sc-view-heading"><h2>{"Move "+gapLabel(source)}</h2><button type="button" aria-label="Close open time editor" onClick={()=>setGapEditor(null)}>×</button></div>
   <small>{person} · {source.day} · {source.section}</small>
   <label>Position<select value={target} onChange={e=>setGapEditor(v=>v?{...v,target:e.target.value}:v)}>{rows.map(p=><option key={p.id} value={p.id}>Before {titleFor(p.key)}</option>)}</select></label>
   <small>Open time stays within the same stretch before or between combined lessons.</small>
   <button type="button" disabled={!valid} onClick={applyGapEditor}>Apply</button>
  </section></div>;
 }
 function gapControl(g:OpenSpaceSource,scope:string){
  const menuId="gap:"+scope+":"+gapKey(g),splitId="gap-split:"+scope+":"+gapKey(g),canMove=gapTargets(g).length>0,canRemove=!!(g.recordIds?.length||g.id);
  const split=openingSplitTargets(gapProjection(g),g),canSplit=!!(split.up||split.down),amount=Number(splitMinutes),validSplit=Number.isInteger(amount)&&amount>=1&&amount<g.minutes;
  const applySplit=(target:string)=>{if(!validSplit||![split.up,split.down].includes(target))return;moveGap(g,target,amount);setEditing(null);};
  const fill=()=>{setPickerSearch("");setPickerNotice("");setPicker({day:g.day,section:g.section,studentId:g.studentId,opening:g});setEditing(null);};
  return <><div className={"sc-gap-controls"+(canMove?" is-movable":"")} draggable={canMove} onDragStart={e=>{if(!canMove){e.preventDefault();return;}e.stopPropagation();gapDrag.current=g;setGapDragging(true);setEditing(null);e.dataTransfer.effectAllowed="move";e.dataTransfer.setData("text/plain",gapKey(g));}} onDragEnd={()=>{gapDrag.current=null;setGapDragging(false);setDropTarget("");}}>
   {canMove&&<span className="sc-grip sc-gap-grip" aria-hidden="true">⠿</span>}
   <button type="button" className="sc-inline-pref sc-gap-duration" draggable={canMove} disabled={!canMove&&!canRemove} title={canMove?"Drag or click to move open time":canRemove?"Open time options":"No other position before this combined lesson"} aria-label={gapLabel(g)+" open time"+(canMove?", move":canRemove?", options":"")} aria-expanded={canRemove?editing===menuId:undefined} onClick={e=>canRemove?showMenu(e,menuId):editGap(g)}><span>{gapLabel(g)}</span></button>
   <button type="button" className="sc-inline-pref sc-gap-action" draggable={false} title="Add activity here" aria-label={"Add activity in "+gapLabel(g)+" opening"} onClick={fill}><Plus size={11} aria-hidden="true"/></button>
   {canSplit&&<button type="button" className="sc-inline-pref sc-gap-action sc-gap-split-trigger" draggable={false} title="Split open time" aria-label={"Split "+gapLabel(g)+" opening"} aria-expanded={editing===splitId} onClick={e=>{setSplitMinutes(String(Math.max(1,Math.floor(g.minutes/2))));showMenu(e,splitId);}}><Split size={11} aria-hidden="true"/></button>}
  </div>
   {canSplit&&editing===splitId&&menu(<div className="sc-gap-split-popover" role="group" aria-label={"Split "+gapLabel(g)+" opening"}>
    <input autoFocus type="number" min={1} max={g.minutes-1} step={1} value={splitMinutes} aria-label="Minutes to move" onChange={e=>setSplitMinutes(e.target.value)}/><span>min</span>
    {split.up&&<button type="button" disabled={!validSplit} title="Move split time up" aria-label="Move split time up" onClick={()=>applySplit(split.up!)}><ArrowUp size={15} aria-hidden="true"/></button>}
    {split.down&&<button type="button" disabled={!validSplit} title="Move split time down" aria-label="Move split time down" onClick={()=>applySplit(split.down!)}><ArrowDown size={15} aria-hidden="true"/></button>}
   </div>)}
   {canRemove&&editing===menuId&&menu(<div className="sc-inline-menu"><strong>{gapLabel(g)}</strong>{canMove&&<button type="button" onClick={()=>editGap(g)}>Move open time</button>}<button type="button" onClick={()=>{setState(s=>({...s,dailySpacing:(s.dailySpacing??[]).filter(x=>!(g.recordIds??[g.id]).includes(x.id))}));setEditing(null);}}>Remove opening</button><small>Any time needed to align combined lessons will remain.</small></div>)}</>;
 }
 function spacingControls(day:string,section:string,sid:string,unresolved:DailySpacing[],scope:string){
  if(!unresolved.length)return null;
  const key="spacing:"+scope+":"+day+":"+section+":"+sid;
  return <><button className="sc-gap-add" type="button" title="Resolve displaced openings" onClick={e=>showMenu(e,key)}>Review open time</button>
   {editing===key&&menu(<div className="sc-inline-menu"><strong>Open time</strong>{unresolved.map(g=><button key={g.id} type="button" onClick={()=>{setState(s=>({...s,dailySpacing:(s.dailySpacing??[]).filter(x=>x.id!==g.id)}));setEditing(null);}}>Remove {gapLabel(g)} opening</button>)}<button type="button" onClick={()=>{setState(s=>({...s,dailySpacing:resetSpacing(s.dailySpacing??[],sid,day,section)}));setEditing(null);}}>Reset to automatic spacing</button></div>)}</>;
 }
 function dailySlot(day:string,section:string,sid:string,beforeId?:string,gap=false,scope="daily"){
  const target=scope+":"+day+":"+section+":"+sid+":"+(beforeId??"end")+(gap?":gap":"");
  const source=gapDrag.current;
  const validGap=!!source&&source.day===day&&source.section===section&&source.studentId===sid&&!!beforeId&&gapTargets(source).includes(beforeId);
  if(gapDragging)return <div aria-hidden="true" className={"sc-drop-slot"+(validGap?" sc-slot-ready":"")+(validGap&&dropTarget===target?" sc-slot-active":"")} onDragOver={e=>{if(validGap){e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect="move";setDropTarget(target);}}} onDragLeave={()=>setDropTarget(v=>v===target?"":v)} onDrop={e=>{
   if(!source||!validGap||!beforeId)return;
   e.preventDefault();e.stopPropagation();moveGap(source,beforeId,source.minutes);
   gapDrag.current=null;setGapDragging(false);setDropTarget("");
  }}/>;
  return slot(target,canDay(sid),e=>dropDay(e,day,section,sid,beforeId,gap));
 }
 // Both family-day surfaces share the exact alignment renderer and edit handlers.
 // Scope menu/drop identities so the covered main board cannot open duplicate popovers.
 function familyDailyBoard(d:string,students:typeof orderedStudents,scope:"daily"|"quick-day"){
  const batches=[...allGroups.values()].flatMap(group=>deskBatches(group,plan,choices,state));
  return <DailyBoard periodFilter={periodFilter} mode={dailyDensity} day={d} students={students} rows={state.weekday} batches={batches} spacing={state.dailySpacing}
   duration={duration} timeLabel={timeLabel} tint={tint}
   heading={s=>columnHeading(s.displayName,d,s.id,scope==="daily"?<button type="button" className="sc-look-button" title="Edit this student’s week" aria-label={"Quick look at "+s.displayName+"’s week"} onClick={e=>openQuickLook(e,{day:d,studentId:s.id,mode:"week"})}><Search size={14} aria-hidden="true"/></button>:undefined)}
   card={(p,sid,names)=>weekdayCard(p,sid,scope,names)}
   fallback={(section,sid)=>daySection(d,section,sid,scope)}
   reviewOrder={section=>orderReviewButton(d,section)}
   teacherReview={section=>teacherOverlapNotice(d,section,students.map(s=>s.id))}
   hasHiddenOrderConflict={section=>students.length!==orderedStudents.length&&gapProjection({day:d,section}).nodes.some(n=>n.shared&&n.studentIds.some(sid=>students.some(s=>s.id===sid))&&gapProjection({day:d,section}).conflict?.nodeIds.includes(n.id))}
   add={(section,sid)=><button type="button" className="sc-add-inline" onClick={()=>{setPickerSearch("");setPickerNotice("");setPicker({day:d,section,studentId:sid});}}>+ Add activity</button>}
   dropSlot={(section,sid,beforeId)=>dailySlot(d,section,sid,beforeId,false,scope)}
   gapDrop={(section,sid,beforeId)=>dailySlot(d,section,sid,beforeId,true,scope)}
   gapControl={g=>gapControl(g,scope)} spacingControls={(section,sid,unresolved)=>spacingControls(d,section,sid,unresolved,scope)}
  />;
 }
 function blockDay(day:string,s=practice){
  return resolveFamilyBlockDay(alignmentInput({day,section:"Morning"},s),alignmentInput({day,section:"Afternoon"},s),s.blocks,clockMorning,clockAfternoon);
 }
 function blockClock(g:BlockGroup|undefined){
  return g&&g.start!==null&&g.end!==null&&g.elapsed!==null?{start:g.start,end:g.end,elapsed:g.elapsed}:null;
 }
 function clockGroup(day:string,section:string,blockId:string|null,s=practice){
  return blockDay(day,s)[section==="Morning"?"Morning":"Afternoon"].groups.find(g=>(g.block?.id??null)===blockId);
 }
 function dayClock(day:string,s=state){
  const morning=projectGap({day,section:"Morning"},s),afternoon=projectGap({day,section:"Afternoon"},s);
  return {morning,afternoon,...timetablePeriods(morning,afternoon,clockMorning,clockAfternoon)};
 }
 function openTimeEditor(p:WeekdayPlacement){
  const timing=dayClock(p.day),period=p.section==="Morning"?timing.Morning:timing.Afternoon;
  const group=blocksAvailable?clockGroup(p.day,p.section,blockForPlacement(practice.blocks,p)?.id??null):undefined;
  const actual=group?blockClock(group):period;
  const node=(group?.alignment??(p.section==="Morning"?timing.morning:timing.afternoon)).nodes.find(n=>n.placementIds.includes(p.id));
  setEditing(null);if(!actual||node?.start==null){setDailyMoveNotice("Resolve lesson order and missing durations before setting a clock time.");return;}
  setTimeEditor({placementId:p.id,value:clockValue(actual.start+node.start),error:""});
 }
 function applyTimeEditor(){
  if(!timeEditor)return;
  const p=state.weekday.find(p=>p.id===timeEditor.placementId),target=clockMinute(timeEditor.value);
  if(!p||target===null)return;
  const timing=dayClock(p.day),group=blocksAvailable?clockGroup(p.day,p.section,blockForPlacement(practice.blocks,p)?.id??null):undefined;
  const period=group?blockClock(group):p.section==="Morning"?timing.Morning:timing.Afternoon;
  if(!period||target<period.start){setTimeEditor({...timeEditor,error:"Choose a time at or after the start of this period."});return;}
  const fullInput=alignmentInput(p,practice),input=group?scopedFamilyBlockInput(fullInput,practice.blocks,group.block?.id??null):fullInput,result=setTimetableStart(input,p.id,target-period.start,id());
  if(result.error){setTimeEditor({...timeEditor,error:result.error});return;}
  const updated=resolveDailyAlignment({...input,spacing:result.spacing}),elapsed=elapsedClock(updated);
  if(elapsed===null||period.start+elapsed>1440){setTimeEditor({...timeEditor,error:"This change would extend the schedule past midnight."});return;}
  if(!group&&p.section==="Morning"&&timing.Afternoon&&Math.max(period.start+elapsed,clockMinute(clockAfternoon)??0)+timing.Afternoon.elapsed>1440){setTimeEditor({...timeEditor,error:"This change would extend afternoon work past midnight."});return;}
  if(result.spacing!==input.spacing){
   const next={...practice,dailySpacing:group?replaceFamilyBlockSpacing(practice.dailySpacing,input.spacing??[],result.spacing):result.spacing};
   if(group&&blockDay(p.day,next).Afternoon.end===null){setTimeEditor({...timeEditor,error:"This change would make the block schedule unresolved or extend past midnight."});return;}
   setState(next);
  }
  setTimeEditor(null);
 }
 function clockDropInfo(sid:string){
  const item=drag.current;if(!item||!canDay(sid)||gapDragging)return null;
  const keys=item.kind==="weekday"?state.weekday.filter(p=>(item.keys??[item.id]).includes(p.id)).map(p=>p.key):item.kind==="group"?item.keys??[]:[item.id];
  const minutes=Math.max(0,...keys.map(duration));return minutes>0?minutes:null;
 }
 function dropAtClock(e:DragEvent,day:string,section:string,sid:string,minute:number,blockId?:string|null){
  const item=drag.current;if(!item||!clockDropInfo(sid))return;
  e.preventDefault();e.stopPropagation();
  const fail=(reason:string)=>{setDailyMoveNotice(reason);endDrag();};
  const timing=dayClock(day),group=blockId!==undefined?clockGroup(day,section,blockId):undefined,period=group?blockClock(group):section==="Morning"?timing.Morning:timing.Afternoon;
  if(!period)return fail("Resolve lesson order before placing at a clock time.");
  const fullInput=alignmentInput({day,section},state),input=blockId!==undefined?scopedFamilyBlockInput(fullInput,state.blocks,blockId):fullInput;
  const target=minute-period.start,aligned=resolveDailyAlignment(input);
  const moving=item.kind==="weekday"?state.weekday.find(p=>p.id===item.id):undefined;
  const ids=moving?occurrenceIds(moving):[];
  const keys=moving?state.weekday.filter(p=>ids.includes(p.id)).map(p=>p.key):item.kind==="group"?item.keys??[]:[item.id];
  const members=new Set(keys.map(studentForKey));
  const length=clockDropInfo(sid)!;
  if(target<0||minute+length>1440)return fail("Choose a time within this period.");
  const relevant=aligned.nodes.filter(n=>!n.placementIds.some(k=>ids.includes(k))&&n.studentIds.some(k=>members.has(k))&&n.start!==null&&n.end!==null).sort((a,b)=>a.start!-b.start!);
  const hit=relevant.find(n=>n.start!<=target&&n.end!>target);
  const boundary=hit?(target>hit.start!+(hit.end!-hit.start!)/2?hit.end!:hit.start!):target;
  const desired=hit?boundary:target;
  const anchor=relevant.find(n=>n.start!>=boundary)?.placementIds[0];
  let next=state,placedId:string;
  if(moving){
   const result=moveDailyOccurrence(state,{ids,day,section,beforeId:anchor,studentIds:fullInput.studentIds,batches:fullInput.batches,duration});
   if(result.reason)return fail(result.reason);
   next=result.state;placedId=moving.id;
  }else{
   if(keys.some(k=>{const row=lookup.get(k)?.r;return !row||!available(k,row);}))return fail("An activity has reached its placement target.");
   const added=keys.map(key=>({key,id:id()}));
   for(const p of added){const member=studentForKey(p.key);if(!member)return fail("A participating student is missing.");next=addWeekday(next,p.id,p.key,day,section);const lane=aligned.lanes.find(l=>l.studentId===member);const before=lane?.activities.find(a=>a.start!==null&&a.start>=boundary)?.placementId;next=dropWeekday(next,p.id,day,section,member,before);}
   placedId=added.find(p=>studentForKey(p.key)===sid)!.id;
  }
  if(blockId!==undefined){
   const full=alignmentInput({day,section},next);
   const occurrence=resolveDailyAlignment(full).nodes.find(n=>n.placementIds.includes(placedId));
   if(!occurrence)return fail("That occurrence is no longer available.");
   if(occurrence.placementIds.some(pid=>(blockForPlacement(next.blocks,next.weekday.find(p=>p.id===pid)!)?.id??null)!==blockId)){
    const assigned=moveFamilyBlockOccurrence(next,full,placedId,blockId,anchor);
    if(assigned.error)return fail(assigned.error);
    next=assigned.state;
   }
  }
  const scoped=(s:typeof practice)=>{const full=alignmentInput({day,section},s);return blockId!==undefined?scopedFamilyBlockInput(full,s.blocks,blockId):full;};
  // Rebuild destination spacing in sequence order. Original starts are lower
  // bounds; the moved lesson takes its requested time, and downstream nodes
  // consume available gaps before propagating delays across combined lanes.
  const originalStarts=new Map(aligned.nodes.flatMap(n=>n.placementIds.map(pid=>[pid,n.start] as const)));
  const prior=scoped(next).spacing??[];
  next={...next,dailySpacing:blockId!==undefined?replaceFamilyBlockSpacing(next.dailySpacing,prior,prior.filter(g=>g.beforePlacementId===null)):(next.dailySpacing??[]).filter(g=>g.day!==day||g.section!==section||g.beforePlacementId===null)};
  const ordered=resolveDailyAlignment(scoped(next));
  if(ordered.conflict)return fail("This move would create conflicting combined lesson orders.");
  for(const n of [...ordered.nodes].sort((a,b)=>(a.start??0)-(b.start??0))){
   const adjusted=scoped(next);
   const current=resolveDailyAlignment(adjusted).nodes.find(v=>v.placementIds.includes(n.placementIds[0]));
   if(!current||current.start===null)return fail("Resolve lesson durations first.");
   const wanted=n.placementIds.includes(placedId)?desired:Math.max(0,...n.placementIds.map(pid=>originalStarts.get(pid)??0));
   const at=Math.max(current.start,wanted);
   const result=setTimetableStart(adjusted,n.placementIds[0],at,id());
   if(result.error)return fail(result.error);
   next={...next,dailySpacing:blockId!==undefined?replaceFamilyBlockSpacing(next.dailySpacing,adjusted.spacing??[],result.spacing):result.spacing};
  }
  const final=resolveDailyAlignment(scoped(next));
  if(elapsedClock(final)===null||period.start+elapsedClock(final)!>1440)return fail("That placement would extend the schedule past midnight.");
  if(blockId!==undefined?(blockDay(day,next).Morning.end===null||blockDay(day,next).Afternoon.end===null):(!dayClock(day,next).Morning||!dayClock(day,next).Afternoon))return fail("That placement would make the schedule unresolved or extend past midnight.");
  setState({...next,weekday:[...next.weekday,...practice.weekday.filter(p=>!lookup.has(p.key))]});setDailyMoveNotice("");endDrag();
 }
 function saveFamilyBlocks(draft:FamilyBlock[]){
  if(!blocksAvailable)return "Block editing is unavailable.";
  const pair=foundationalPeriodBlocks(draft);
  if(pair){
   const morning=pair.morning.startGoal??"",afternoon=pair.afternoon.startGoal??"";
   const m=clockMinute(morning),a=clockMinute(afternoon);
   if(m===null||a===null||m>=a)return "Morning must start before Afternoon.";
   const validation=validateFamilyBlockPlan(draft,afternoon);
   if(validation.error)return validation.error;
   // Keep period membership unchanged when editing the foundational pair.
   // Both views use the same target preferences and block definitions.
   if(draft.length>2){
    const result=applyFamilyBlockPlan(practice,draft,afternoon,alignmentInput);
    if(result.error)return result.error;
    setState(linkFoundationalPeriods(result.state,morning,afternoon));
   }else setState(linkFoundationalPeriods({...practice,blocks:draft},morning,afternoon));
   setClockMorning(morning);setClockAfternoon(afternoon);setDailyMoveNotice("");return null;
  }
  const result=applyFamilyBlockPlan(practice,draft,clockAfternoon,alignmentInput);
  if(result.error)return result.error;
  setState(result.state);setDailyMoveNotice("");return null;
 }
 function changeFoundationStart(morning:string,afternoon:string){
  const m=clockMinute(morning),a=clockMinute(afternoon);
  if(m===null||a===null||m>=a){setDailyMoveNotice("Morning must start before Afternoon.");return;}
  const pair=foundationalPeriodBlocks(practice.blocks);
  if(pair&&(practice.blocks?.length??0)>2){
   const drafts=(practice.blocks??[]).map(b=>b.id===pair.morning.id?{...b,startGoal:morning}:b.id===pair.afternoon.id?{...b,startGoal:afternoon}:b);
   const result=applyFamilyBlockPlan(practice,drafts,afternoon,alignmentInput);
   if(result.error){setDailyMoveNotice(result.error);return;}
   setState(linkFoundationalPeriods(result.state,morning,afternoon));
  }else setState(s=>linkFoundationalPeriods(s,morning,afternoon));
  setClockMorning(morning);setClockAfternoon(afternoon);setDailyMoveNotice("");
 }
 function changeTimetableMorning(value:string){
  if(blocksAvailable&&foundationalPeriodBlocks(practice.blocks)){changeFoundationStart(value,clockAfternoon);return;}
  setClockMorning(value);
 }
 function changeTimetableAfternoon(value:string){
  if(blocksAvailable&&foundationalPeriodBlocks(practice.blocks)){changeFoundationStart(clockMorning,value);return;}
  // The afternoon target is the section boundary. Reclassify configured
  // blocks atomically when this preference changes, just as in the editor.
  const blocks=practice.blocks??[];
  if(blocks.length&&!validateFamilyBlockPlan(blocks,value).error){
   const result=applyFamilyBlockPlan(practice,blocks,value,alignmentInput);
   if(result.error){setDailyMoveNotice(result.error);return;}
   setState(result.state);
  }
  setClockAfternoon(value);setDailyMoveNotice("");
 }
 function moveBlockCard(p:WeekdayPlacement,blockId:string|null,before?:string){
  const result=moveFamilyBlockOccurrence(practice,alignmentInput(p,practice),p.id,blockId,before);
  setDailyMoveNotice(result.error??"");if(!result.error)setState(result.state);
 }
 function nudgeBlockCard(p:WeekdayPlacement,delta:number){
  const blockId=blockForPlacement(practice.blocks,p)?.id??null;
  const lane=dayRows(state,p.day,p.section,studentForKey(p.key)??undefined).filter(q=>(blockForPlacement(practice.blocks,q)?.id??null)===blockId);
  const index=lane.findIndex(q=>q.id===p.id);
  if(delta<0&&index>0)moveBlockCard(p,blockId,lane[index-1].id);
  if(delta>0&&index>=0&&index<lane.length-1)moveBlockCard(p,blockId,lane[index+2]?.id);
 }
 function canBlock(day:string,section:string,sid:string,allowCross=false){
  if(!canDay(sid)||gapDragging)return false;
  const item=drag.current;
  if(item?.kind==="weekday"){const source=state.weekday.find(p=>p.id===item.id);return !!source&&(allowCross||source.day===day&&source.section===section);}
  return true;
 }
 function dropBlock(e:DragEvent,day:string,section:string,sid:string,blockId:string|null,before?:string,allowCross=false){
  const item=drag.current;if(!item||!canBlock(day,section,sid,allowCross)){endDrag();return;}
  e.preventDefault();e.stopPropagation();
  if(item.kind==="weekday"){
   const p=state.weekday.find(q=>q.id===item.id);
   if(p&&allowCross&&(p.day!==day||p.section!==section)){
    const result=moveFamilyBlockDayOccurrence(state,alignmentInput,p.id,day,section,blockId,before);
    setDailyMoveNotice(result.error??"");
    if(!result.error)setState({...result.state,weekday:[...result.state.weekday,...practice.weekday.filter(q=>!lookup.has(q.key))]});
   }else if(p)moveBlockCard(p,blockId,before);
  }else if(item.kind==="group"||item.kind==="activity"){
   const keys=item.kind==="group"?item.keys??[]:cardKeys(item.id);
   const unique=[...new Set(keys.flatMap(cardKeys))];
   if(!unique.length||unique.some(k=>{const r=lookup.get(k)?.r;return !r||!available(k,r);})){setDailyMoveNotice("A participating student has reached the placement target.");endDrag();return;}
   const uneven=unique.some(key=>{const partners=cardKeys(key);return partners.length>1&&new Set(partners.map(k=>practice.weekday.filter(p=>p.key===k&&p.day===day&&p.section===section).length)).size>1;});
   if(uneven){setDailyMoveNotice("Review the combined lesson’s scheduled days before adding it to a block.");endDrag();return;}
   let next=practice;const added:string[]=[];
   for(const key of unique){const pid=id();next=addWeekday(next,pid,key,day,section);added.push(pid);}
   const handled=new Set<string>();let error:string|null=null;
   for(const pid of added){
    if(handled.has(pid))continue;
    const input=alignmentInput({day,section},next);
    const node=resolveDailyAlignment(input).nodes.find(n=>n.placementIds.includes(pid));
    if(!node){error="This activity could not be placed.";break;}
    node.placementIds.forEach(x=>handled.add(x));
    const result=moveFamilyBlockOccurrence(next,input,pid,blockId,before);
    if(result.error){error=result.error;break;}next=result.state;
   }
   setDailyMoveNotice(error??"");if(!error)setState(next);
  }
  endDrag();
 }
 function blocksView(){
  const day=weekdays.includes(timetableDay)?timetableDay:weekdays[0];
  if(!day)return null;
  return <section className="sc-student-week sc-blocks">
   {editing==="timetable-day"&&menu(<div className="sc-inline-menu sc-timetable-day-menu" aria-label="Choose schedule day">{weekdays.map(d=><button key={d} type="button" aria-pressed={d===day} onClick={()=>{setTimetableDay(d);setEditing(null);setDailyMoveNotice("");requestAnimationFrame(()=>timetableMenuAnchor.current?.focus({preventScroll:true}));}}>{d}</button>)}</div>)}
   {renderBlocksDay(day,shownStudents,false,<h3 tabIndex={-1} id={"sc-day-"+day}><button type="button" className="sc-timetable-day-trigger" aria-label={"Schedule day: "+day} aria-expanded={editing==="timetable-day"} onClick={e=>showMenu(e,"timetable-day")}>{day}<ChevronDown size={17} aria-hidden="true"/></button></h3>)}
  </section>;
 }
 function renderBlocksDay(day:string,students:typeof shownStudents,quick:boolean,dayHeading:ReactNode=null,weekly?:{section:"Morning"|"Afternoon";group:BlockGroup}){
  const {Morning:morning,Afternoon:afternoon}=blockDay(day);
  const visibleStudents=new Set(students.map(s=>s.id));
  const visiblePlacementIds=new Set(state.weekday.filter(p=>visibleStudents.has(studentForKey(p.key)??"")).map(p=>p.id));
  const periods=weekly?[{section:weekly.section,groups:[weekly.group],issue:false}]: (["Morning","Afternoon"] as const).filter(section=>periodFilter==="Both"||periodFilter===section).map(section=>{
   const projected=section==="Morning"?morning:afternoon;
   // Empty unassigned groups are an editing affordance only while dragging.
   // Retain actual unassigned work and intentional openings in visible lanes.
   const populated=projected.groups.filter(g=>g.block||dragging||g.placementIds.some(pid=>visiblePlacementIds.has(pid))||g.alignment?.lanes.some(l=>visibleStudents.has(l.studentId)&&l.intentionalGaps.length>0));
   const groups=!dragging||populated.some(g=>!g.block)||foundationalPeriodBlocks(practice.blocks)&&activeFamilyBlocks(practice.blocks,day,section).length===1&&populated.some(g=>g.block)?populated:[...populated,{block:null,placementIds:[],alignment:resolveDailyAlignment({...alignmentInput({day,section},practice),rows:[],spacing:[]}),elapsed:0,target:null,start:null,end:null,lateBy:null,gapBefore:null}];
   return {section,groups,issue:projected.issues.length>0};
  }).filter(period=>period.groups.length||period.issue);
  return <>{quick&&!periods.length&&students[0]&&<button type="button" className="sc-add-inline sc-block-add-activity" aria-label="Add activity" title="Add activity" onClick={()=>{setPickerSearch("");setPickerNotice("");setPicker({day,section:showMorning?"Morning":"Afternoon",studentId:students[0].id,blockId:null});}}><Plus size={14} aria-hidden="true"/></button>}<FamilyBlocksBoard day={day} dayHeading={dayHeading} embedded={quick} contentOnly={!!weekly} headingAction={quick?undefined:s=>weekQuickLookAction(day,s,"Blocks")} headingTotals={s=>timetableHeadingTotals(day,s.id)} sectionPreference={sectionPreference} days={[...new Set([...schoolDays,...(practice.blocks??[]).flatMap(b=>b.days)])].sort((a,b)=>allDays.indexOf(a)-allDays.indexOf(b))} students={students} allStudents={orderedStudents} rows={state.weekday} periods={periods} duration={duration} timeLabel={timeLabel} tint={tint}
    card={(p,sid,names)=>weekdayCard(p,sid,quick?"quick-blocks":"blocks",names)}
    drop={(section,sid,bid,before)=>slot((quick?"quick-blocks:":"blocks:")+day+":"+section+":"+(bid??"unassigned")+":"+sid+":"+(before??"end"),canBlock(day,section,sid,quick),e=>dropBlock(e,day,section,sid,bid,before,quick))}
    add={(section,sid,bid,chooseStudent)=>{setPickerSearch("");setPickerNotice("");setPicker({day,section,studentId:sid,blockId:bid,chooseStudent});}}
    blocks={practice.blocks??[]} palette={loopPalette} afternoonGoal={clockAfternoon} save={saveFamilyBlocks} notice={quick?"":dailyMoveNotice} dismiss={()=>setDailyMoveNotice("")}/></>;
 }
 const timetableBlockEditor=useFamilyBlockEditor({day:weekdays.includes(timetableDay)?timetableDay:weekdays[0]??"",days:[...new Set([...schoolDays,...(practice.blocks??[]).flatMap(b=>b.days)])].sort((a,b)=>allDays.indexOf(a)-allDays.indexOf(b)),blocks:practice.blocks??[],palette:loopPalette,afternoonGoal:clockAfternoon,save:saveFamilyBlocks,sectionPreference});
 function timetableView(){
  const day=weekdays.includes(timetableDay)?timetableDay:weekdays[0];
  if(!day)return null;
  const closeTimetableMenu=()=>{setEditing(null);requestAnimationFrame(()=>timetableMenuAnchor.current?.focus({preventScroll:true}));};
  const dayHeading=<h3 tabIndex={-1} id={"sc-day-"+day}><button type="button" className="sc-timetable-day-trigger" aria-label={"Schedule day: "+day} aria-expanded={editing==="timetable-day"} onClick={e=>showMenu(e,"timetable-day")}>{day}<ChevronDown size={17} aria-hidden="true"/></button></h3>;
  return <section className="sc-student-week sc-timetable">
   {editing==="timetable-day"&&menu(<div className="sc-inline-menu sc-timetable-day-menu" aria-label="Choose schedule day">{weekdays.map(d=><button key={d} type="button" aria-pressed={d===day} onClick={()=>{setTimetableDay(d);setDailyMoveNotice("");closeTimetableMenu();}}>{d}</button>)}</div>)}
   {dailyMoveNotice&&<div role="status" className="sc-daily-layout-note">{dailyMoveNotice} <button type="button" onClick={()=>setDailyMoveNotice("")}>Dismiss</button></div>}
   <TimetableDayFrame students={shownStudents} headingAction={s=>weekQuickLookAction(day,s,"Timetable")} headingTotals={s=>timetableHeadingTotals(day,s.id)} topControls={<div className="sc-block-day-bar">{dayHeading}{blocksAvailable&&<button type="button" ref={timetableBlockEditor.addButton} className="sc-timetable-period-add" onClick={e=>timetableBlockEditor.open(e)}><Plus size={15}/> Section</button>}</div>}>
   {timetableDaySections(day,shownStudents,"timetable")}
   </TimetableDayFrame>
  </section>;
 }
 function printClockFor(p:WeekdayPlacement){
  const timing=dayClock(p.day),section=p.section==="Morning"?"Morning":"Afternoon";
  const group=blocksAvailable?clockGroup(p.day,section,blockForPlacement(practice.blocks,p)?.id??null):undefined;
  const clock=group?blockClock(group):timing[section];
  const node=(group?.alignment??(section==="Morning"?timing.morning:timing.afternoon)).nodes.find(n=>n.placementIds.includes(p.id));
  return clock&&node?.start!=null&&node.end!=null?{clockStart:clock.start+node.start,clockEnd:clock.start+node.start+duration(p.key)}:{};
 }
 function totalGroupId(p:WeekdayPlacement){
  const block=blocksAvailable?blockForPlacement(practice.blocks,p):null;
  return block?"block:"+block.id:"period:"+p.section;
 }
 function totalOptions(){
  const options:{id:string;title:string;color?:string}[]=(blocksAvailable?practice.blocks??[]:[]).map(b=>({id:"block:"+b.id,title:b.title,color:b.color}));
  for(const section of ["Morning","Afternoon"] as const){
   const id="period:"+section;
   if(!options.length||!blocksAvailable||!(practice.blocks??[]).some(b=>b.section===section)||state.weekday.some(p=>p.section===section&&totalGroupId(p)===id))
    options.push({id,title:(practice.blocks??[]).some(b=>b.section===section)&&blocksAvailable?"Not in a block · "+section:section==="Morning"?"Morning":"Afternoon Work"});
  }
  return options;
 }
 function lessonMinutes(rows:WeekdayPlacement[]){
  return rows.some(p=>duration(p.key)<=0)?null:rows.reduce((sum,p)=>sum+duration(p.key),0);
 }
 function timetableHeadingTotals(day:string,studentId:string){
  const rows=(["Morning","Afternoon"] as const).filter(section=>periodFilter==="Both"||periodFilter===section).flatMap(section=>dayRows(state,day,section,studentId)).filter(p=>!totalPreference.excluded.includes(totalGroupId(p)));
  return <DailyTotal label={day+" · "+(orderedStudents.find(s=>s.id===studentId)?.displayName??"Student")} minutes={lessonMinutes(rows)} options={totalOptions()} preference={totalPreference}/>;
 }
 function timetableDaySections(day:string,students:typeof shownStudents,scope:"timetable"|"quick-timetable",weekly?:{section:"Morning"|"Afternoon";group:BlockGroup|undefined;window?:WeeklyClockWindow}){
  const timing=dayClock(day),projected=blocksAvailable?blockDay(day):null;
  const openPicker=(section:string,studentId:string,startMinute?:number,blockId?:string|null)=>{
   if(!studentId)return;setEditing(null);setPickerSearch("");setPickerNotice("");setPicker({day,section,studentId,startMinute,blockId});
  };
  return <>{(["Morning","Afternoon"] as const).filter(section=>weekly?section===weekly.section:periodFilter==="Both"||periodFilter===section).map(section=>{
    const ordinary=section==="Morning"?timing.morning:timing.afternoon;
    const projection=projected?.[section],groups=projection?.groups??[];
    const named=groups.some(g=>g.block),multi=groups.length>1;
    const render=(g:BlockGroup|undefined,index:number)=>{
     const bid=g?g.block?.id??null:undefined;
     const groupRows=g?state.weekday.filter(p=>g.placementIds.includes(p.id)):state.weekday;
     const alignment=g?.alignment??(g?resolveDailyAlignment(scopedFamilyBlockInput(alignmentInput({day,section},practice),practice.blocks,bid??null)):ordinary);
     const clock=g?blockClock(g):timing[section];
     const editStart=(value:string)=>{
      if(!g?.block){(section==="Morning"?changeTimetableMorning:changeTimetableAfternoon)(value);return;}
      const error=saveFamilyBlocks((practice.blocks??[]).map(b=>b.id===g.block?.id?{...b,startGoal:value}:b));
      if(error)setDailyMoveNotice(error);
     };
     const fallback=(sid:string)=>{
      if(!g)return daySection(day,section,sid,scope);
      const lane=groupRows.filter(p=>studentForKey(p.key)===sid);
      return <div className="sc-day-zone">{lane.map(p=><div key={p.id}>{slot(scope+":timed-block:"+p.id,canBlock(day,section,sid,scope==="quick-timetable"),e=>dropBlock(e,day,section,sid,bid??null,p.id,scope==="quick-timetable"))}{weekdayCard(p,sid,scope)}</div>)}{slot(scope+":timed-block:end:"+day+":"+section+":"+bid+":"+sid,canBlock(day,section,sid,scope==="quick-timetable"),e=>dropBlock(e,day,section,sid,bid??null,undefined,scope==="quick-timetable"))}<button type="button" className="sc-add-inline" onClick={()=>openPicker(section,sid,undefined,bid)}>+ Add activity</button></div>;
     };
     return <TimetableBoard weeklyLane={!!weekly} weeklyWindow={weekly?.window} key={section+":"+(bid??"unassigned")} label={g?.block?.title??(named?"Not in a block":undefined)} sectionPreference={sectionPreference} sectionId={g?.block?"block:"+g.block.id:"period:"+section} sectionTotals={students.map(s=>{const minutes=lessonMinutes(dayRows(state,day,section,s.id).filter(p=>!g||g.placementIds.includes(p.id)));return minutes===null?"—":timeLabel(minutes);})} onEditTitle={g?.block?anchor=>timetableBlockEditor.open(anchor,g.block!,"name",day):undefined} readOnlyStart={!!g&&!g.block&&named} compactTrack={multi||scope==="quick-timetable"} day={day} section={section} students={students} allStudents={orderedStudents} rows={groupRows} alignment={alignment} clock={clock}
      startGoal={g?.block?.startGoal??(section==="Morning"?clockMorning:clockAfternoon)} onStartChange={editStart}
      onAddAt={(sid,minute)=>openPicker(section,sid,minute,bid)} dragging={dragging||gapDragging} clockDropInfo={clockDropInfo} onClockDrop={(e,sid,minute)=>dropAtClock(e,day,section,sid,minute,bid)}
      review={<>{index===0&&<>{projection?.issues.length? <p role="status" className="sc-daily-layout-note">Some lessons are out of block order or combined across blocks. Move them into the same block to restore clock times.</p>:null}{ordinary.conflict&&orderReviewButton(day,section)}{teacherOverlapNotice(day,section,students.map(s=>s.id))}</>}</>}
      card={(p,sid,names)=>weekdayCard(p,sid,scope,names)} fallback={fallback} tint={tint}
      drop={(sid,before,opening)=>bid===undefined||gapDragging&&!multi?dailySlot(day,section,sid,before,opening,scope):slot(scope+":timed-block:"+day+":"+section+":"+bid+":"+sid+":"+(before??"end"),canBlock(day,section,sid,scope==="quick-timetable"),e=>dropBlock(e,day,section,sid,bid,before,scope==="quick-timetable"))}
      gap={g=>multi?<small className="sc-block-gap-label">{timeLabel(g.minutes)}</small>:gapControl(g,scope)} spacing={(sid,lane)=>multi?null:spacingControls(day,section,sid,lane.unresolvedSpacing,scope)}/>;
    };
    // Keep empty named blocks. A period without definitions still exposes an
    // add destination; a named period never renders a phantom empty group.
    return weekly?render(weekly.group,0):groups.length?groups.map(render):render(undefined,0);
   })}</>;
 }
 function timetableEditor(){
  if(!timeEditor)return null;
  const p=state.weekday.find(p=>p.id===timeEditor.placementId);if(!p)return null;
  return <div className="sc-modal-shade" onClick={()=>setTimeEditor(null)}><form role="dialog" aria-modal="true" aria-label="Set lesson start time" className="sc-gap-editor" onClick={e=>e.stopPropagation()} onSubmit={e=>{e.preventDefault();applyTimeEditor();}}><div className="sc-view-heading"><h2>Start time</h2><button type="button" aria-label="Close start time editor" onClick={()=>setTimeEditor(null)}>×</button></div><strong>{titleFor(p.key)}</strong><label>Start time<input autoFocus type="time" required value={timeEditor.value} onChange={e=>setTimeEditor({...timeEditor,value:e.target.value,error:""})}/></label><small>Adjusts open time before this lesson. Later lessons and combined students may shift.</small>{timeEditor.error&&<p role="alert">{timeEditor.error}</p>}<button type="submit">Apply</button></form></div>;
 }
 function periodFilterControls(){return <PeriodFilterControls value={periodFilter} onChange={value=>{setEditing(null);setPeriodFilter(value);}}/>;}
 function dailyDensityControls(){return <div className="sc-tabs sc-view-switch" role="group" aria-label="Daily card sizing">{(["compact","expanded"] as const).map(v=><button key={v} type="button" aria-pressed={dailyDensity===v} aria-label={v==="compact"?"Compact":"Expanded"} onClick={()=>setDailyDensity(v)} title={v==="compact"?"Compact — alignment with minimum spacing":"Expanded — relative duration sizing throughout the day"}>{v==="compact"?<AlignJustify size={14} aria-hidden="true"/>:<ListTree size={14} aria-hidden="true"/>}<span className="sc-toolbar-detail-label">{v==="compact"?"Compact":"Expanded"}</span></button>)}</div>;}
 function dayBoard(d:string){
  return <section key={d} id={"sc-day-"+d} className="sc-student-week"><h3 tabIndex={-1}>{d}{singlePeriodHeading()}</h3>{familyDailyBoard(d,shownStudents,"daily")}</section>;
 }
 function checklistActivityScope(sid:string,d:string,section:string){return "activity:checklist:"+sid+":"+section+":"+d;}
 function checklistLayoutControl(sid:string,studentName:string){
  const layout=checklistLayouts[sid]??defaultChecklistLayout,key="planning-layout:"+sid;
  const options:{value:ChecklistLayout["position"];label:string}[]=[{value:"auto",label:"Automatic"},{value:"right",label:"Right"},{value:"bottom",label:"Bottom"}];
  return <><button type="button" className="sc-more sc-loop-width-trigger" aria-label={"Checklist layout for "+studentName} aria-expanded={editing===key} title="Checklist layout" onClick={e=>showMenu(e,key)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M14 5v14"/></svg></button>
   {editing===key&&menu(<div className="sc-inline-menu sc-checklist-layout-menu"><strong className="sc-popup-title">Planning sections</strong>
    {options.map(({value,label})=><button type="button" key={value} aria-pressed={layout.position===value} title={value==="auto"?"Right when space allows; bottom on small screens":undefined} onClick={()=>{setChecklistLayouts(old=>({...old,[sid]:{position:value}}));setEditing(null);}}>
     <span className="sc-checklist-layout-sample" aria-hidden="true">{(value==="auto"?["right","bottom"]:[value]).map((position)=><svg key={position} viewBox="0 0 32 18" fill="none" stroke="currentColor"><rect x="1" y="1" width="30" height="16" rx="1.5" opacity=".45"/>{position==="right"?<><rect x="22" y="3" width="7" height="12" rx="1" fill="currentColor" stroke="none"/><path d="M4 5h15M4 9h15M4 13h15" opacity=".4"/></>:<><rect x="3" y="11" width="26" height="4" rx="1" fill="currentColor" stroke="none"/><path d="M4 4h24M4 7h24" opacity=".4"/></>}</svg>)}</span>{label}
    </button>)}
   </div>)}</>;
 }
 function agendaPeriodMeta(d:string,section:string,sid:string){
  const rows=dayRows(state,d,section,sid);
  return <div className="sc-agenda-period-meta" title={section==="Afternoon"?"Afternoon work":"Morning lessons"}><span className="sr-only">{section==="Afternoon"?"Afternoon work: ":"Morning lessons: "}</span><span>{timeLabel(rows.reduce((n,p)=>n+duration(p.key),0))}</span><button type="button" className="sc-more sc-activity-add-control" title="Add activity" aria-label={"Add activity to "+d+" "+section.toLowerCase()} onClick={()=>{setPickerSearch("");setPickerNotice("");setPicker({day:d,section,studentId:sid});}}><Plus size={15} aria-hidden="true"/></button></div>;
 }
 function plannerSection(d:string,section:string,sid:string,agenda=false){
  const rows=dayRows(state,d,section,sid),valid=canDay(sid),target="planner:"+d+":"+section+":"+sid;
  const activityScope=checklistActivityScope(sid,d,section),activityIds=rows.map(p=>p.id),columnCount=section==="Morning"?2:1;
  const initial=initialActivityLayout(activityIds,columnCount);
  const reorder=(id:string,next:ColumnLayout)=>{
   const order=next.flatMap(row=>row.flatMap(col=>col.ids)),before=order[order.indexOf(id)+1];
   setState(old=>reconcileDailySpacing(old,dropWeekday(old,id,d,section,sid,before),[id],duration));
  };
  const nudge=(id:string,delta:number)=>{
   const full=reconcileActivityLayout(boardLayouts[activityScope],activityIds,initial),order=full.flatMap(row=>row.flatMap(col=>col.ids)),peer=order[order.indexOf(id)+delta];
   if(!peer)return;
   const next=moveColumnLayoutItem(full,id,{kind:"stack",anchor:peer,after:delta>0});
   if(next!==full){setBoardLayouts(old=>({...old,[activityScope]:next}));reorder(id,next);}
  };
  return <div key={target} className={"sc-planner-section"+(agenda?" sc-agenda-period"+(section==="Afternoon"?" is-afternoon":" is-morning"):"")+(dragging&&valid?" sc-valid-zone":"")+(dropTarget===target?" sc-zone-target":"")} onDragOver={e=>targetOver(e,target,valid)} onDrop={e=>dropDay(e,d,section,sid)}>
   {agenda?<div className="sc-agenda-afternoon-heading"><span>{section==="Morning"?"Morning":"Afternoon Work"}</span>{agendaPeriodMeta(d,section,sid)}</div>:<div className="sc-checklist-period-meta" title={section==="Afternoon"?"Afternoon work":"Morning lessons"}>{section==="Afternoon"?<Sunset size={13} aria-hidden="true"/>:<Sun size={13} aria-hidden="true"/>}<span className="sr-only">{section==="Afternoon"?"Afternoon work: ":"Morning lessons: "}</span><strong>{timeLabel(rows.reduce((n,p)=>n+duration(p.key),0))}</strong><button type="button" className="sc-more sc-activity-add-control" title="Add activity" aria-label={"Add activity to "+d+" "+section.toLowerCase()} onClick={()=>{setPickerSearch("");setPickerNotice("");setPicker({day:d,section,studentId:sid});}}><Plus size={15} aria-hidden="true"/></button></div>}
   {agenda&&hasLaneOrderConflict(d,section,sid)&&<div className="sc-quick-order-review">{orderReviewButton(d,section,true)}</div>}
   {agenda&&teacherOverlapNotice(d,section,[sid],true,"agenda")}
   {agenda?rows.map(p=><div key={p.id}>{slot("planner:before:"+p.id,valid,e=>dropDay(e,d,section,sid,p.id))}<div className="sc-planner-row sc-tracking-row">{weekdayCard(p,sid,"agenda")}{agendaWeekGroups(false,titleFor(p.key))}</div></div>):layoutBoard(activityScope,activityIds,activityIds,1,(id,grip,_control,dragProps)=>{
    const p=rows.find(p=>p.id===id)!;
    return <>{panelDrag?.sid!==activityScope&&slot("planner:before:"+id,valid,e=>dropDay(e,d,section,sid,id))}<div className="sc-planner-row">{weekdayCard(p,sid,"planner",undefined,{grip,dragProps,nudge:delta=>nudge(id,delta)})}</div></>;
   },false,{initial,mode:boardLayouts[activityScope]?"custom":columnCount===2?"two":"one",start:(e,id)=>startDrag(e,"weekday",id),reorder})}
   {(agenda||panelDrag?.sid!==activityScope)&&slot("end:"+target,valid,e=>dropDay(e,d,section,sid))}
  </div>;
 }
 function checklistColorFor(day:string){return checklistDayColors[day]??checklistDayPalette[Math.max(0,allDays.indexOf(day))%checklistDayPalette.length];}
 function checklistDayHeading(day:string,sid:string){
  const color=checklistColorFor(day),key="day:checklist:"+sid+":"+day;
  return <header className="sc-checklist-day-heading" style={{"--sc-day-color":color==="#7b8b7f"?"color-mix(in srgb,#7b8b7f 80%,#fbfbf9)":color,"--sc-day-ink":checklistDayInk(color)} as CSSProperties}><h4><button type="button" className="sc-checklist-day-color" title={"Change "+day+" color"} aria-label={"Change "+day+" color"} aria-expanded={editing===key} onClick={e=>showMenu(e,key)}><span>{day}</span></button></h4>
   {editing===key&&menu(<div className="sc-inline-menu"><strong className="sc-popup-title">{day} color</strong>{loopPalette(color,next=>{setChecklistDayColors(old=>({...old,[day]:next}));setEditing(null);},true)}<button type="button" onClick={()=>{setChecklistDayColors(old=>{const next={...old};delete next[day];return next;});setEditing(null);}}>Restore default</button></div>)}
  </header>;
 }
 function agendaPlanningScope(sid:string,day?:string){return "agenda-planning:"+JSON.stringify([sid,day??null]);}
 function agendaPlanningRows(sid:string,day?:string){
  const panels=attachedPlanning("Agenda",day?agendaDayParent(sid,day):sid),ids=panels.map(p=>p.id);
  return reconcileColumnLayout(boardLayouts[agendaPlanningScope(sid,day)],ids,1).map(row=>row.map(col=>({width:col.width,sections:col.ids.map(id=>panels.find(p=>p.id===id)!)})));
 }
 function agendaPlanningPanels(sid:string,day?:string){
  const panels=attachedPlanning("Agenda",day?agendaDayParent(sid,day):sid),ids=panels.map(p=>p.id),scope=agendaPlanningScope(sid,day);
  return panels.length>0&&<div className="sc-agenda-planning-panels" aria-label={day?day+" planning sections":"Term planning sections"}>{layoutBoard(scope,ids,ids,1,(id,grip,control)=>planningPanel(panels.find(p=>p.id===id)!,scope,false,ids.length>1?grip:null,control))}</div>;
 }
 function plannerWeek(s:typeof shownStudents[number],agenda=false){
  const panels=agenda?[]:attachedPlanning("Checklist",s.id),panelIds=panels.map(p=>p.id),scope="checklist-planning:"+s.id;
  return <section key={s.id} className={"sc-student-week sc-planner-sheet"+(agenda?" sc-agenda-sheet":" sc-checklist-sheet")}>{agenda?<h3>{s.displayName}</h3>:<div className="sc-checklist-student-heading"><h3>{s.displayName}</h3>{checklistLayoutControl(s.id,s.displayName)}</div>}{agenda&&<p className="sc-planner-meta">Term ____</p>}<div className={"sc-planner-layout"+(agenda?" sc-agenda-layout":" sc-weekly-sidebar-layout")+(panels.length?" sc-checklist-with-planning sc-checklist-position-"+(checklistLayouts[s.id]??defaultChecklistLayout).position:"")}><div className="sc-planner-days">
   {agenda&&<div className="sc-agenda-weeks-caption">Weeks 1–12</div>}{weekdays.map(d=><section key={d} className={"sc-planner-day"+(agenda?" sc-agenda-day":" sc-weekly-sidebar-day"+(periodFilter==="Both"?"":" sc-checklist-single-period"))} style={agenda?{"--sc-agenda-day-color":checklistColorFor(d),...checklistDayTones(checklistColorFor(d))} as CSSProperties:undefined}>{agenda?<header className="sc-agenda-day-heading"><div className="sc-agenda-day-title"><h4>{d}</h4><button type="button" className="sc-look-button" onClick={e=>openQuickLook(e,{day:d,studentId:s.id})} aria-label="Quick look" title="Quick look"><Search size={14} aria-hidden="true"/></button></div>{agendaWeekGroups(true)}</header>:checklistDayHeading(d,s.id)}{agenda?<><ResponsiveActivityRow enabled className="sc-agenda-content"><div className="sc-layout-column">{showMorning&&plannerSection(d,"Morning",s.id,true)}{showAfternoon&&plannerSection(d,"Afternoon",s.id,true)}</div></ResponsiveActivityRow>{agendaPlanningPanels(s.id,d)}</>:<>{showMorning&&<div className="sc-weekly-morning">{plannerSection(d,"Morning",s.id)}</div>}{showAfternoon&&<div className="sc-weekly-afternoon">{plannerSection(d,"Afternoon",s.id)}</div>}</>}</section>)}</div>
   {agenda&&agendaPlanningPanels(s.id)}
   {!agenda&&panels.length>0&&<aside className="sc-checklist-planning" aria-label={s.displayName+" planning sections"}>{layoutBoard(scope,panelIds,panelIds,3,(id,grip)=>planningPanel(panels.find(p=>p.id===id)!,scope,false,grip))}</aside>}
   </div>
  </section>;
 }
 function loopPalette(color:string,onChoose:(c:string)=>void,coreOnly=false){
  return <div className="sc-loop-palette">{(coreOnly?brandPalette.filter(([family])=>family!=="Grey"):[...brandPalette,["Subject colors",[...new Set(Object.values(subjectColors))]] as [string,string[]]]).map(([family,colors])=><div key={family}><small>{family}</small><div className="sc-loop-swatches">{colors.map((c,i)=><button type="button" key={c} style={{background:c}} title={family==="Subject colors"?Object.keys(subjectColors).find(k=>subjectColor(k)===c)??c:family+" "+(i+1)+" · "+c} aria-label={family+" "+(i+1)+" "+c} aria-pressed={color.toLowerCase()===c.toLowerCase()} onClick={()=>onChoose(c)}/>)}</div></div>)}</div>;
 }
 function createLoopForm(){
  const key="all",name=loopNames[key]??"",color=loopDraftColors[key]??defaultLoopColors[state.loops.length%defaultLoopColors.length],open=creatingLoop===key;
  const close=()=>{setCreatingLoop(null);setCreatePaletteOpen(false);setLoopNames(v=>({...v,[key]:""}));setLoopDraftColors(v=>{const next={...v};delete next[key];return next;});};
  return <div className="sc-loop-create sc-loop-create-compact" onKeyDown={e=>{if(e.key==="Escape"&&open){e.stopPropagation();close();e.currentTarget.querySelector("button")?.focus();}}}>
   <button type="button" className="sc-loop-create-trigger" aria-expanded={open} aria-label="Add loop" onClick={()=>{if(open){close();return;}setCreatingLoop(key);setLoopDraftArrangement("Separate");setLoopDraftStudents(student?[student]:orderedStudents.map(s=>s.id));setCreatePaletteOpen(false);setLoopDraftStyles(v=>({...v,[key]:"header"}));setLoopDraftColors(v=>({...v,[key]:defaultLoopColors[state.loops.length%defaultLoopColors.length]}));}}>+ Loop</button>
   {open&&<form className="sc-loop-create-popover" onSubmit={e=>{e.preventDefault();if(!name.trim())return;const members=orderedStudents.filter(s=>loopDraftStudents.includes(s.id)).map(s=>s.id);if(!members.length)return;const combined=members.length>1&&loopDraftArrangement==="Combined";const loopId=id();setState(s=>combined?addCombinedLoop(s,loopId,name,members,color):addScopedLoop(s,loopId,name,members,color));if(student&&!members.includes(student))setStudent("");setLoopDefaultStyles(v=>({...v,[loopId]:loopDraftStyles[key]??"header"}));setLoopDraftStyles(v=>({...v,[key]:"header"}));close();}}>
    <div className="sc-loop-create-caption sc-popup-title">New loop</div>
    <label>Title<input autoFocus aria-label="Loop title" placeholder="e.g. Fine Arts" value={name} onChange={e=>setLoopNames(v=>({...v,[key]:e.target.value}))}/></label>
    {customStudentSelector(loopDraftStudents,[],ids=>{setLoopDraftStudents(ids);if(ids.length<2)setLoopDraftArrangement("Separate");},false)}{loopDraftStudents.length>1&&<><fieldset className="sc-custom-arrangement"><legend>Arrangement</legend>{(["Separate","Combined"] as const).map(value=><button key={value} type="button" aria-pressed={loopDraftArrangement===value} onClick={()=>setLoopDraftArrangement(value)}><ArrangementSymbol value={value} size={15}/> {value}</button>)}</fieldset><small>{loopDraftArrangement==="Combined"?"One shared rotation for the selected students.":"Each selected student has their own rotation."}</small></>}
    <div className="sc-loop-create-color"><span>Color</span><button type="button" className="sc-loop-current-swatch" style={{background:color}} aria-label={"Choose loop color, currently "+color} aria-expanded={createPaletteOpen} onClick={()=>setCreatePaletteOpen(v=>!v)}/><button type="button" className="sc-loop-change-color" onClick={()=>setCreatePaletteOpen(v=>!v)} aria-expanded={createPaletteOpen}>Change</button></div>
    {createPaletteOpen&&loopPalette(color,c=>{setLoopDraftColors(v=>({...v,[key]:c}));setCreatePaletteOpen(false);})}
    <label>Color style<select value={loopDraftStyles[key]??"header"} onChange={e=>{const style=e.target.value as "header"|"full";setLoopDraftStyles(v=>({...v,[key]:style}));}}><option value="header">Title</option><option value="full">Whole Loop</option></select></label><div className="sc-loop-create-actions"><button type="button" onClick={close}>Cancel</button><button type="submit" disabled={!name.trim()||!loopDraftStudents.some(s=>orderedStudents.some(x=>x.id===s))}>Create loop</button></div>
   </form>}
  </div>;
 }
 function planningRoot(section:PlanningSection){
  if(!section.parentId)return true;
  if(section.view==="Agenda")return !orderedStudents.some(s=>section.parentId===s.id||allDays.some(d=>section.parentId===agendaDayParent(s.id,d)));
  const valid=section.view!=="Loop"?orderedStudents.some(x=>x.id===section.parentId):section.parentId===dailyWorkId||state.loops.some(l=>l.id===section.parentId);
  return !valid&&!planningSections.some(x=>x.id===section.parentId&&x.view===section.view&&!x.parentId);
 }
 function planningTargets(view:PlanningView,exclude?:string){
  if(view==="Agenda")return shownStudents.flatMap(s=>[{id:s.id,title:s.displayName+" — Term planning"},...weekdays.map(d=>({id:agendaDayParent(s.id,d),title:s.displayName+" — "+d}))]);
  const scheduled=view!=="Loop"?shownStudents.map(s=>({id:s.id,title:s.displayName})):
   [{id:dailyWorkId,title:"Daily work"},...state.loops].filter(l=>shownStudents.some(s=>loopAllows(state,l.id,s.id)));
  return view==="Checklist"?scheduled:[...scheduled,...planningSections.filter(x=>x.view===view&&planningRoot(x)&&x.id!==exclude).map(x=>({id:x.id,title:x.title}))];
 }
 function attachedPlanning(view:PlanningView,parentId:string){
  return planningSections.filter(x=>x.view===view&&x.parentId===parentId&&!planningRoot(x));
 }
 function panelIds(sid:string){
  const byLoop=sid.startsWith("by-loop:"),own=sid.startsWith("planning-area:"),loopId=sid.slice(8),rootId=own?sid.slice(14):"";
  const root=own?planningSections.find(x=>x.id===rootId):undefined;
  return root?[root.id,...attachedPlanning(root.view,root.id).map(x=>x.id)]:byLoop?[...(combinedLoopMembers(state,loopId).length?["shared:"+loopId]:orderedStudents.filter(s=>loopAllows(state,loopId,s.id)).map(s=>s.id)),...attachedPlanning("Loop",loopId).map(x=>x.id)]:[...(loopAllows(state,dailyWorkId,sid)?[dailyWorkId]:[]),...state.loops.filter(l=>loopAllows(state,l.id,sid)).map(l=>l.id),...attachedPlanning("Student",sid).map(x=>x.id)];
 }
 function layoutBoard(scope:string,ids:string[],visible:string[],defaultColumns:number,renderItem:(id:string,grip:ReactNode,control:ReactNode,dragProps:LayoutDragProps)=>ReactNode,outer=false,activity?:{initial:ColumnLayout;mode:"auto"|"one"|"two"|"custom";start?:(e:DragEvent,id:string)=>void;reorder:(id:string,next:ColumnLayout)=>void;itemLabel?:string}){
  const full=activity?reconcileActivityLayout(boardLayouts[scope],ids,activity.initial):reconcileColumnLayout(boardLayouts[scope],ids,defaultColumns),rows=projectColumnLayout(full,visible),moving=panelDrag?.sid===scope&&visible.includes(panelDrag.id),source=moving?panelDrag.id:"";
  const commit=(next:ColumnLayout)=>{if(next!==full)setBoardLayouts(old=>({...old,[scope]:next}));};
  const finish=()=>{setPanelDrag(null);setPanelTarget("");if(activity?.start)endDrag();};
  const move=(from:string,target:ColumnLayoutTarget)=>{const next=moveColumnLayoutItem(full,from,target);if(next!==full){commit(next);activity?.reorder(from,next);}};
  const targetKey=(target:ColumnLayoutTarget)=>scope+":"+JSON.stringify(target);
  const canMove=(target:ColumnLayoutTarget)=>!!source&&moveColumnLayoutItem(full,source,target)!==full;
  function zone(target:ColumnLayoutTarget){
   const side=target.kind==="column";
   if(!moving||!canMove(target))return null;
   const key=targetKey(target);
   return <div key={key} title={side?"New column":undefined} className={"sc-panel-drop sc-layout-drop "+(side?"sc-layout-side":target.kind==="row"?"sc-panel-drop-row sc-layout-new-row":"sc-layout-stack-drop")+(panelTarget===key?" sc-panel-drop-active":"")}
    onDragOver={e=>{e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect="move";setPanelTarget(key);}}
    onDragLeave={()=>setPanelTarget(v=>v===key?"":v)}
    onDrop={e=>{e.preventDefault();e.stopPropagation();move(source,target);finish();}}>{target.kind==="row"?"New row":null}</div>;
  }
  function rowAnchor(row:ColumnLayout[number]){const flat=row.flatMap(col=>col.ids);return flat.find(id=>id!==source)??flat[0];}
  function columnBoundary(row:ColumnLayout[number],pos:number):ColumnLayoutTarget{
   const left=pos>0?row[pos-1].ids.find(id=>id!==source):undefined,right=pos<row.length?row[pos].ids.find(id=>id!==source):undefined;
   return left?{kind:"column",anchor:left,after:true}:right?{kind:"column",anchor:right,after:false}:{kind:"column",anchor:source,after:false};
  }
  function dragProps(id:string):LayoutDragProps{
   return {draggable:true,onKeyDown:(e:ReactKeyboardEvent<HTMLElement>)=>{if(e.key!=="ArrowUp"&&e.key!=="ArrowDown")return;e.preventDefault();const down=e.key==="ArrowDown",flat=rows.flatMap(row=>row.flatMap(col=>col.ids)),peer=flat[flat.indexOf(id)+(down?1:-1)];if(!peer)return;const sameColumn=rows.some(row=>row.some(col=>col.ids.includes(id)&&col.ids.includes(peer)));move(id,{kind:sameColumn||activity?"stack":"row",anchor:peer,after:down});},
    onDragStart:(e:DragEvent<HTMLElement>)=>{e.stopPropagation();if(activity?.start)activity.start(e,id);else{e.dataTransfer.setData("text/plain",id);e.dataTransfer.effectAllowed="move";}setPanelDrag({sid:scope,id});setPanelTarget("");},onDragEnd:finish};
  }
  function grip(id:string){
   return <span className="sc-panel-grip" {...dragProps(id)} tabIndex={0} aria-label={activity?"Reorder "+(activity.itemLabel??"activity")+" with up or down arrow keys":"Reorder with up or down arrow keys"} title="Drag to rearrange, or use up and down arrow keys">⠿</span>;
  }
  function control(id:string,width:number,count:number){
   const menuId="layout-width:"+scope+":"+id;
   return <><button type="button" className="sc-more sc-loop-width-trigger" aria-label="Column width" title={"Column width · "+sectionWidths.find(x=>x.value===width)?.label} aria-expanded={editing===menuId} onClick={e=>showMenu(e,menuId)}>
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M14 5v14"/></svg>
   </button>{editing===menuId&&menu(<div className="sc-inline-menu"><strong>Column width</strong>{count>1&&<small>Changes the width of all panels in this column.</small>}{sectionWidths.map(w=><button type="button" key={w.value} aria-pressed={width===w.value} onClick={()=>{commit(resizeLayoutColumn(full,id,w.value));setEditing(null);}}><span className="sc-section-width-sample"><span style={{width:(w.value/6*100)+"%"}}/></span>{w.label}</button>)}</div>)}</>;
  }
  return <div className={"sc-layout-board"+(outer?" sc-layout-outer":" sc-layout-inner")+(activity?" sc-layout-activities sc-layout-activities-"+activity.mode:"")}><div className="sc-layout-rows">
   {rows.length>0&&zone({kind:"row",anchor:rowAnchor(rows[0]),after:false})}
   {rows.map(row=><div className="sc-layout-row-wrap" key={row[0].ids[0]}><ResponsiveActivityRow enabled={!!activity?.start} className={"sc-layout-row"+(row.every(col=>col.ids.length===1)?" sc-layout-single-row":"")}>
    {row.map((col,ci)=><div className="sc-layout-column" key={col.ids[0]} style={{"--sc-layout-span":col.width} as CSSProperties}>
     {ci===0&&<div className="sc-layout-side-leading">{zone(columnBoundary(row,ci))}</div>}
     {col.ids.map((id,pi)=>{
      const before:ColumnLayoutTarget=pi>0?{kind:"stack",anchor:col.ids[pi-1],after:true}:{kind:"stack",anchor:id,after:false},after:ColumnLayoutTarget={kind:"stack",anchor:id,after:true};
      function hoverTarget(e:DragEvent<HTMLElement>):ColumnLayoutTarget{
       const rect=e.currentTarget.getBoundingClientRect(),board=e.currentTarget.closest(".sc-layout-board")?.getBoundingClientRect(),x=(e.clientX-rect.left)/Math.max(1,rect.width);
       const side=columnBoundary(row,ci+(x>.5?1:0));
       if(board&&!e.currentTarget.closest(".sc-layout-content-stacked")&&board.width>(activity?(activity.mode==="auto"?569:420):550)&&(x<.12||x>.88)&&canMove(side))return side;
       return e.clientY>rect.top+rect.height/2?after:before;
      }
      return <div className="sc-layout-item-wrap" key={id}>
       {pi===0&&zone(before)}
       <div className="sc-layout-item"
        onDragOverCapture={e=>{if(!moving)return;e.stopPropagation();const target=hoverTarget(e);if(!canMove(target)){setPanelTarget("");return;}e.preventDefault();e.dataTransfer.dropEffect="move";setPanelTarget(targetKey(target));}}
        onDragLeave={e=>{if(moving&&!e.currentTarget.contains(e.relatedTarget as Node|null))setPanelTarget("");}}
        onDropCapture={e=>{if(!moving)return;e.preventDefault();e.stopPropagation();const target=hoverTarget(e);if(canMove(target))move(source,target);finish();}}>
        {renderItem(id,grip(id),activity?null:control(id,col.width,full.flat().find(c=>c.ids.includes(id))?.ids.length??col.ids.length),dragProps(id))}
       </div>{zone(after)}
      </div>;
     })}
     <div className="sc-layout-side-trailing">{zone(columnBoundary(row,ci+1))}</div>
    </div>)}
   </ResponsiveActivityRow>{zone({kind:"row",anchor:rowAnchor(row),after:true})}</div>)}
  </div></div>;
 }
 function studentPanels(sid:string){
  const byLoop=sid.startsWith("by-loop:"),own=sid.startsWith("planning-area:"),loopId=sid.slice(8),rootId=own?sid.slice(14):"";
  const ids=panelIds(sid),visible=byLoop?ids.filter(id=>id==="shared:"+loopId||planningSections.some(x=>x.id===id)||shownStudents.some(s=>s.id===id)):ids;
  return layoutBoard("panel:"+sid,ids,visible,byLoop?3:2,(groupId,grip,control)=>{
   const custom=planningSections.find(x=>x.id===groupId);
   if(custom)return planningPanel(custom,sid,groupId===rootId,ids.length>1?grip:null,ids.length>1||groupId!==rootId?control:null);
   if(groupId==="shared:"+loopId)return loopGroup(loopId,sharedLoopLabel(combinedLoopMembers(state,loopId)),undefined,grip,control);
   return byLoop?loopGroup(loopId,(orderedStudents.find(s=>s.id===groupId)?.displayName??"")+(loopId===dailyWorkId&&dailyTitle(groupId)!=="Daily work"?" · "+dailyTitle(groupId):""),groupId,grip,control):loopGroup(groupId,groupId===dailyWorkId?dailyTitle(sid):state.loops.find(l=>l.id===groupId)?.title??"",sid,grip,control);
  });
 }
 function sharedLoopCard(loopId:string,session:{id:string;entries:LoopEntry[]},studentId:string|undefined,dragProps:LayoutDragProps,nudge:(delta:number)=>void){
  const entries=session.entries,keys=entries.map(e=>e.key),key=keys.find(k=>lookup.has(k))??keys[0],title=titleFor(key);
  const times=[...new Set(keys.map(duration).filter(n=>n>0))].sort((a,b)=>a-b);
  const minutes=times.length===1?times[0]+"m":times.length?times[0]+"–"+times[times.length-1]+"m":"—";
  const menuId="shared-loop:"+session.id+":"+(studentId??"all"),open=editing===menuId;
  const valid=canLoop(studentId,loopId),complete=keys.every(k=>lookup.has(k))&&combinedLoopMembers(state,loopId).every(s=>entries.some(e=>studentForKey(e.key)===s));
  return <article className={"sc-tile sc-activity-list-row sc-loop-completion-activity"+(dropTarget==="shared:"+session.id?" sc-card-target":"")} {...dragProps} draggable={!open} tabIndex={0} aria-label={title+"; use up or down arrow keys to reorder"} onKeyDown={e=>{if(e.target===e.currentTarget)dragProps.onKeyDown?.(e);}} onDragOver={e=>targetOver(e,"shared:"+session.id,valid)} onDrop={e=>dropLoop(e,loopId,session.id,studentId)}>
   <LoopActivityLine><div className="sc-loop-lesson-info"><strong><span className="sc-loop-minutes">{minutes}</span><span className="sc-activity-title" title={title}>{title}</span></strong>{compactActivityDetails(key,menuId,true)}</div><div className="sc-loop-checks"><input type="checkbox" title="Practice checkmark — not recorded in a tracker" aria-label={title+" complete for all participants (practice)"} checked={!!loopChecks[session.id]} onChange={e=>setLoopChecks(old=>({...old,[session.id]:e.target.checked}))}/></div><div className="sc-activity-actions"><div className="sc-activity-edit-controls"><button type="button" className="sc-more" aria-label={"Edit "+title} aria-expanded={open} onClick={e=>showMenu(e,menuId)}>⋯</button><button type="button" className="sc-remove" aria-label={"Remove "+title+" for everyone"} title="Remove for everyone" onClick={()=>{setState(s=>removeCombinedLoopSession(s,loopId,session.id));setEditing(null);}}>×</button></div></div></LoopActivityLine>
   {!complete&&<small className="sc-shared-loop-note">One or more student assignments are unavailable.</small>}
   {open&&menu(loopMenuStage==="guidance"?guidanceChoices(key,()=>setLoopMenuStage("main"),true):<div className="sc-card-actions"><button type="button" onClick={()=>setLoopMenuStage("guidance")}>Guidance <ChevronRight size={15}/></button><button type="button" onClick={()=>{nudge(-1);setEditing(null);}}><ArrowUp size={15}/> Move earlier</button><button type="button" onClick={()=>{nudge(1);setEditing(null);}}><ArrowDown size={15}/> Move later</button><button type="button" onClick={()=>{setState(s=>removeCombinedLoopSession(s,loopId,session.id));setEditing(null);}}><Trash2 size={15}/> Remove for everyone</button></div>)}
  </article>;
 }
 function instructionAction(key:string){
  return <button type="button" className="sc-loop-instructions-action" onClick={()=>setInstructionDraft({key,text:loopInstructions[key]??""})}>{loopInstructions[key]?"Edit instructions":"+ Instructions"}</button>;
 }
 function instructions(key:string,location=key){
  const text=loopInstructions[key];
  if(instructionDraft?.key===key&&(instructionDraft.location??key)===location)return <form className="sc-loop-instructions" onSubmit={e=>{e.preventDefault();const value=instructionDraft.text.trim();setLoopInstructions(old=>({...old,[key]:value}));setInstructionDraft(null);}}>
   <label>Instructions<textarea autoFocus rows={3} value={instructionDraft.text} placeholder="e.g. Work down the list, then pick up where you left off." onChange={e=>setInstructionDraft({...instructionDraft,text:e.target.value})}/></label>
   <div><button type="button" onClick={()=>{setLoopInstructions(old=>({...old,[key]:""}));setInstructionDraft(null);}}>Remove</button><button type="button" onClick={()=>setInstructionDraft(null)}>Cancel</button><button type="submit">Save</button></div>
  </form>;
  return text?<div className="sc-loop-instructions"><p>{text}</p></div>:null;
 }
 function sharedLoopLabel(members:string[]){
  const everyone=members.length>0&&members.length===orderedStudents.length&&orderedStudents.every(s=>members.includes(s.id));
  return everyone?"Everyone":members.map(s=>orderedStudents.find(x=>x.id===s)?.displayName??"Unavailable student").join(" · ");
 }
 function updatePlanning(id:string,patch:Partial<PlanningSection>){
  setPlanningSections(old=>old.map(x=>x.id===id?{...x,...patch}:x));
 }
 function planningSectionForm(section?:PlanningSection){
  const key=section?"planning-edit:"+section.id:"planning-create",draft=planningDraft,targets=planningTargets(draft.view,section?.id).filter(x=>!section||!planningSections.some(p=>p.id===x.id&&p.parentId===section.id));
  const patch=(p:Partial<PlanningDraft>)=>setPlanningDraft(v=>({...v,...p}));
  const agendaStudent=draft.view==="Agenda"?shownStudents.find(s=>draft.parentId===s.id||weekdays.some(d=>draft.parentId===agendaDayParent(s.id,d))):undefined;
  const agendaDay=agendaStudent?weekdays.find(d=>draft.parentId===agendaDayParent(agendaStudent.id,d))??"":"";
  return editing===key&&menu(<form className="sc-inline-menu sc-planning-form" onSubmit={e=>{e.preventDefault();if(!draft.title.trim()||(draft.view==="Checklist"||draft.view==="Agenda")&&!draft.parentId||draft.parentId&&!targets.some(x=>x.id===draft.parentId))return;
   const id=section?.id??crypto.randomUUID();
   setPlanningSections(v=>{
    const next=v.map(x=>x.id===draft.parentId&&planningRoot(x)?{...x,parentId:null}:x.id===id&&section?{...x,title:draft.title.trim(),kind:draft.kind,color:draft.color,parentId:draft.parentId}:section&&draft.parentId&&x.parentId===id?{...x,parentId:null}:x);
    return section?next:[...next,{title:draft.title.trim(),kind:draft.kind,view:draft.view,parentId:draft.parentId,color:draft.color,id,notes:"",items:[]}];
   });
   if(section&&draft.view==="Checklist"&&draft.instructions!==undefined)setLoopInstructions(old=>({...old,["section:"+section.id]:draft.instructions!.trim()}));
   setPlanningPaletteOpen(false);
   setEditing(null);
  }}>
   <strong className="sc-popup-title">{section?"Edit section":"New section"}</strong>
   <label>Title<input autoFocus value={draft.title} onChange={e=>patch({title:e.target.value})} placeholder="e.g. Weekly goals"/></label>
   {(!section||section.kind!=="notes")&&<label>Type<select value={draft.kind} onChange={e=>patch({kind:e.target.value as PlanningKind})}>{!section&&<option value="notes">Free writing</option>}<option value="checklist">Checklist</option><option value="bullets">Bulleted list</option></select></label>}
   {draft.view==="Agenda"?<>
    <label>Location<select value={agendaStudent?.id??""} onChange={e=>patch({parentId:e.target.value?(agendaDay?agendaDayParent(e.target.value,agendaDay):e.target.value):null})}>{!agendaStudent&&<option value="">Choose student</option>}{shownStudents.map(s=><option key={s.id} value={s.id}>{s.displayName}</option>)}</select></label>
    <label>Assignment<select value={agendaDay} disabled={!agendaStudent} onChange={e=>{if(agendaStudent)patch({parentId:e.target.value?agendaDayParent(agendaStudent.id,e.target.value):agendaStudent.id});}}><option value="">Term planning</option>{weekdays.map(d=><option key={d} value={d}>{d}</option>)}</select></label>
   </>:<label>Location<select value={draft.parentId??""} onChange={e=>patch({parentId:e.target.value||null})}>{draft.view!=="Checklist"&&<option value="">Own section</option>}{targets.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>}
   <div className="sc-loop-create-color"><span>Color</span><button type="button" className="sc-loop-current-swatch" style={{background:draft.color}} aria-label="Choose section color" aria-expanded={planningPaletteOpen} onClick={()=>setPlanningPaletteOpen(v=>!v)}/><button type="button" className="sc-loop-change-color" aria-expanded={planningPaletteOpen} onClick={()=>setPlanningPaletteOpen(v=>!v)}>Change</button></div>
   {planningPaletteOpen&&loopPalette(draft.color,color=>{patch({color});setPlanningPaletteOpen(false);})}
   {section&&draft.view==="Checklist"&&(draft.instructions===undefined?<button type="button" onClick={()=>patch({instructions:loopInstructions["section:"+section.id]??""})}>{loopInstructions["section:"+section.id]?"Edit instructions":"+ Instructions"}</button>:<label>Instructions<textarea rows={3} value={draft.instructions} onChange={e=>patch({instructions:e.target.value})}/></label>)}
   <div className="sc-loop-create-actions"><button type="button" onClick={()=>setEditing(null)}>Cancel</button><button type="submit" disabled={!draft.title.trim()||(draft.view==="Checklist"||draft.view==="Agenda")&&!draft.parentId||!!draft.parentId&&!targets.some(x=>x.id===draft.parentId)}>{section?"Save":"Add section"}</button></div>
   {section&&<button type="button" onClick={()=>{setEditing(null);setConfirmation({title:"Remove "+section.title+"?",message:"This removes only this planning section and its contents, not any scheduled activities.",action:"Remove section",apply:()=>{setPlanningSections(v=>v.filter(x=>x.id!==section.id).map(x=>x.parentId===section.id?{...x,parentId:null}:x));setPlanningContentDraft(v=>v?.sectionId===section.id?null:v);}});}}>Remove section</button>}
  </form>);
 }
 function createPlanningSection(){
  return <><button type="button" className="sc-more sc-planning-create-trigger" aria-expanded={editing==="planning-create"} disabled={(view==="Weekly Planner"||view==="Term Agenda")&&!shownStudents.length} onClick={e=>{setPlanningDraft({title:"",kind:"notes",view:view==="Term Agenda"?"Agenda":view==="Weekly Planner"?"Checklist":loopOrientation,parentId:view==="Weekly Planner"||view==="Term Agenda"?shownStudents[0]?.id??null:loopOrientation==="Student"&&shownStudents.length===1?shownStudents[0].id:null,color:view==="Weekly Planner"||view==="Term Agenda"?checklistSectionNeutral:"#babbac"});setPlanningPaletteOpen(false);showMenu(e,"planning-create");}}>+ Section</button>{planningSectionForm()}</>;
 }
 function planningEdit(section:PlanningSection){
  return <><button type="button" className="sc-more sc-planning-pencil" title="Edit section" aria-label={"Edit "+section.title} onClick={e=>{setPlanningDraft({title:section.title,kind:section.kind,view:section.view,parentId:planningRoot(section)?null:section.parentId,color:section.color});setPlanningPaletteOpen(false);showMenu(e,"planning-edit:"+section.id);}}><Pencil size={15}/></button>{planningSectionForm(section)}</>;
 }
 function planningPanel(section:PlanningSection,panelScope:string,root=false,grip?:ReactNode,control?:ReactNode){
  const draft=planningContentDraft?.sectionId===section.id?planningContentDraft:null,scope="section:"+section.id;
  const checklistScope="checklist:"+section.id,checklistIds=section.items.map(item=>item.id);
  const reorderChecklist=(_id:string,next:ColumnLayout)=>{
   const order=next.flatMap(row=>row.flatMap(col=>col.ids));
   setPlanningSections(old=>old.map(s=>{
    if(s.id!==section.id)return s;
    const byId=new Map(s.items.map(item=>[item.id,item]));
    const ordered=order.flatMap(id=>{const item=byId.get(id);if(!item)return [];byId.delete(id);return [item];});
    return {...s,items:[...ordered,...byId.values()]};
   }));
  };
  const addChecklistItem=(keepAdding:boolean)=>{
   const text=draft?.text.trim();
   if(text){
    const item={id:crypto.randomUUID(),text,done:false};
    setPlanningSections(old=>old.map(s=>s.id===section.id?{...s,items:[...s.items,item]}:s));
   }
   setPlanningContentDraft(keepAdding?{sectionId:section.id,text:""}:null);
  };
  return <section className={"sc-planning-panel"+(section.kind==="bullets"?" sc-planning-bullets":"")+((section.view==="Checklist"||section.view==="Agenda")&&section.color===checklistSectionNeutral?" sc-checklist-neutral":"")} style={{"--sc-planning-color":section.color} as CSSProperties}>
   {(!root||grip||control)&&<div className="sc-view-heading">{grip}{!root&&<><h3>{section.title}</h3>{section.view!=="Checklist"&&section.view!=="Agenda"&&instructionAction(scope)}</>}{control}{!root&&planningEdit(section)}</div>}
   {!root&&panelScope&&instructions(scope)}
   {section.kind==="notes"?<>{draft?<PlanningNotesEditor key={section.id} initialText={draft.text} onSave={text=>{updatePlanning(section.id,{notes:text});setPlanningContentDraft(null);}} onCancel={()=>setPlanningContentDraft(null)}/>:<>{section.notes&&<p className="sc-planning-note">{section.notes}</p>}<button type="button" className="sc-add-inline" onClick={()=>setPlanningContentDraft({sectionId:section.id,text:section.notes})}>{section.notes?"Edit notes":"+ Add notes"}</button></>}</>:<>
   <div className="sc-planning-checklist">{layoutBoard(checklistScope,checklistIds,checklistIds,1,(id,grip,_,dragProps)=>{const item=section.items.find(x=>x.id===id)!;return <div className="sc-planning-item">{section.kind!=="bullets"&&grip}{draft?.itemId===item.id?<form className="sc-planning-item-form" onSubmit={e=>{e.preventDefault();if(!draft.text.trim())return;updatePlanning(section.id,{items:section.items.map(x=>x.id===item.id?{...x,text:draft.text.trim()}:x)});setPlanningContentDraft(null);}}><input autoFocus aria-label={section.kind==="bullets"?"List item":"Checklist item"} value={draft.text} onChange={e=>setPlanningContentDraft({...draft,text:e.target.value})}/><button type="submit" disabled={!draft.text.trim()}>Save</button><button type="button" onClick={()=>setPlanningContentDraft(null)}>Cancel</button><button type="button" aria-label="Remove item" onClick={()=>{updatePlanning(section.id,{items:section.items.filter(x=>x.id!==item.id)});setPlanningContentDraft(null);}}>×</button></form>:<>{section.kind==="bullets"?<span className="sc-planning-bullet" aria-hidden="true">•</span>:<input type="checkbox" checked={item.done} aria-label={item.text} onChange={e=>updatePlanning(section.id,{items:section.items.map(x=>x.id===item.id?{...x,done:e.target.checked}:x)})}/>}<button type="button" className={"sc-planning-item-text"+(section.kind==="checklist"&&item.done?" is-done":"")} title={section.kind==="bullets"?"Edit item · drag to rearrange or use up and down arrow keys":"Edit item"} {...(section.kind==="bullets"?dragProps:{})} onClick={()=>setPlanningContentDraft({sectionId:section.id,itemId:item.id,text:item.text})}>{item.text}</button></>}</div>;},false,{initial:initialActivityLayout(checklistIds,1),mode:boardLayouts[checklistScope]?"custom":"one",itemLabel:section.kind==="bullets"?"list item":"checklist item",reorder:reorderChecklist})}</div>
   {draft&&!draft.itemId?<form className="sc-planning-item-form" onSubmit={e=>{e.preventDefault();if(!draft.text.trim())return;addChecklistItem(true);const input=e.currentTarget.querySelector("input");input?.focus({preventScroll:true});requestAnimationFrame(()=>{if(input?.isConnected&&document.activeElement===input)input.scrollIntoView({block:"nearest"});});}}><input autoFocus aria-label={section.kind==="bullets"?"New list item":"New checklist item"} placeholder="Add item" value={draft.text} onChange={e=>setPlanningContentDraft({...draft,text:e.target.value})} onKeyDown={e=>{if(e.nativeEvent.isComposing)return;if(e.key==="Escape"||(e.key==="Enter"&&!draft.text.trim())){e.preventDefault();e.stopPropagation();setPlanningContentDraft(null);}}}/><button type="submit" disabled={!draft.text.trim()}>Add</button><button type="button" onClick={()=>addChecklistItem(false)}>Done</button></form>:<button type="button" className="sc-add-inline" onClick={()=>setPlanningContentDraft({sectionId:section.id,text:""})}>+ Add item</button>}
   </>}
  </section>;
 }
 function loopSections(){
  const byStudent=loopOrientation==="Student";
  const all:{id:string;title:string;studentId?:string;custom?:PlanningSection}[]=[
   ...(byStudent?orderedStudents.map(s=>({id:"student:"+s.id,title:s.displayName,studentId:s.id})):
    [{id:dailyWorkId,title:"Daily work"},...state.loops.filter(l=>combinedLoopMembers(state,l.id).length),...state.loops.filter(l=>!combinedLoopMembers(state,l.id).length)]),
   ...planningSections.filter(x=>x.view===loopOrientation&&planningRoot(x)).map(x=>({id:x.id,title:x.title,custom:x}))
  ];
  const visible=all.filter(l=>l.custom||(byStudent?shownStudents.some(s=>s.id===l.studentId):shownStudents.some(s=>loopAllows(state,l.id,s.id)))).map(l=>l.id);
  return layoutBoard("board:"+loopOrientation,all.map(l=>l.id),visible,1,(id,grip,control)=>{
   const l=all.find(l=>l.id===id)!,key=l.studentId?"student:"+l.studentId:"section:"+id;
   return <section className="sc-agenda-group sc-loop-section" data-section-id={id}>
    <div className="sc-loop-student-heading"><div className="sc-loop-section-title">{grip}<h3>{l.title}</h3></div><div className="sc-loop-student-actions">
     {l.studentId&&!loopAllows(state,dailyWorkId,l.studentId)&&<button type="button" className="sc-loop-create-trigger" onClick={()=>setState(v=>toggleDailyWork(v,l.studentId!,true))}>+ Daily Work</button>}
     {instructionAction(key)}{control}{l.custom&&planningEdit(l.custom)}</div></div>
    {instructions(key)}
    {l.custom?studentPanels("planning-area:"+id):studentPanels(l.studentId??"by-loop:"+id)}
   </section>;
  },true);
 }
 function loopGroup(groupId:string,title:string,studentId?:string,grip?:ReactNode,control?:ReactNode){
  const members=combinedLoopMembers(state,groupId),shared=members.length>1,sessionRows=shared?combinedLoopSessions(practice,groupId):[];
  const rows=shared?sessionRows.map(s=>s.entries.find(e=>lookup.has(e.key))??s.entries[0]):loopRows(state,groupId).filter(p=>allowed(p.key)&&(!studentId||studentForKey(p.key)===studentId)),valid=canLoop(studentId,groupId),target="loop:"+groupId+":"+(shared?"combined":studentId);
  const activityScope="activity:"+target,columnMode=panelColumns[target]??"auto",groups=shared?[]:groupedRows(rows,groupId,studentId),activityIds=shared?sessionRows.map(s=>s.id):groups.map(g=>g[0].id);
  const initialActivities=initialActivityLayout(activityIds,columnMode==="one"?1:2);
  const reorderActivity=(id:string,next:ColumnLayout)=>{
   const order=next.flatMap(row=>row.flatMap(col=>col.ids)),before=order[order.indexOf(id)+1];
   setState(s=>shared?moveCombinedLoopSession(s,groupId,id,before):moveLoopInstances(s,groups.find(g=>g[0].id===id)?.map(entry=>entry.id)??[id],groupId,before));
  };
  const nudgeActivity=(id:string,delta:number)=>{
   const layout=reconcileActivityLayout(boardLayouts[activityScope],activityIds,initialActivities),order=layout.flatMap(row=>row.flatMap(col=>col.ids)),peer=order[order.indexOf(id)+delta];
   if(!peer)return;
   const next=moveColumnLayoutItem(layout,id,{kind:"stack",anchor:peer,after:delta>0});
   if(next!==layout){setBoardLayouts(old=>({...old,[activityScope]:next}));reorderActivity(id,next);}
  };
  const loop=state.loops.find(l=>l.id===groupId);
  const editId="loop-edit:"+target+":"+studentId;
  const daily=groupId===dailyWorkId,appearance=panelAppearance[target]??{},color=appearance.color??loop?.color??"#596e5e",full=(appearance.style??loopDefaultStyles[groupId]??(daily?"full":"header"))==="full";
  const timing=loopTiming[target]??{mode:"none" as const,minutes:30};
  const durations=(shared?sessionRows.flatMap(s=>s.entries):rows).map(p=>duration(p.key)).filter(n=>n>0);
  const timingLabel=timing.mode==="average"?timeLabel(Math.round(rows.reduce((n,p)=>n+duration(p.key),0)/Math.max(1,schoolDays.length)))+" avg/day":timing.mode==="budget"?timeLabel(timing.minutes)+" / day":timing.mode==="range"?(durations.length?(Math.min(...durations)===Math.max(...durations)?timeLabel(durations[0]):timeLabel(Math.min(...durations))+"–"+timeLabel(Math.max(...durations))):"No activities yet"):"";
  return <section style={{"--sc-loop-color":color} as CSSProperties} className={"sc-list-section sc-loop-zone"+(daily?" sc-loop-daily":"")+(daily&&full&&!appearance.color?" sc-loop-default-daily":"")+(full?" sc-loop-full-color":" sc-loop-header-color")+(dragging&&valid?" sc-valid-zone":"")+(dropTarget===target?" sc-zone-target":"")} key={target} onDragOver={e=>{if(!panelDrag||panelDrag.sid.startsWith("activity:"))targetOver(e,target,valid);}} onDrop={e=>{if(!panelDrag||panelDrag.sid.startsWith("activity:"))dropLoop(e,groupId,undefined,studentId);}}>
   <div className="sc-view-heading">{grip}<div className="sc-loop-heading-main"><h3>{title}</h3>{shared&&<ArrangementSymbol value="Combined" size={16}/>} {timingLabel&&<span className="sc-loop-time-value">{timingLabel}</span>}</div><div className="sc-loop-heading-controls">{activityIds.length>0&&(studentId||shared)&&<button type="button" className="sc-more sc-activity-add-control" title="Add activity" aria-label={"Add activity to "+title} disabled={shared&&members.some(s=>!orderedStudents.some(x=>x.id===s))} onClick={()=>{setPickerSearch("");setPickerNotice("");setPicker({loopId:groupId,studentId:shared?members[0]:studentId!});}}><Plus size={15} aria-hidden="true"/></button>}{control}{(loop||daily)&&<button type="button" className="sc-more sc-loop-edit-trigger" aria-label={"Edit "+title} title="Edit loop" aria-expanded={editing===editId} onClick={e=>{setEditPalette(null);showMenu(e,editId);}}><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m4 16-1 5 5-1L20 8l-4-4zM14 6l4 4"/></svg></button>}</div>{editing===editId&&menu(<div className="sc-loop-timing-options sc-loop-edit-fields"><strong className="sc-popup-title">Edit loop</strong><label>Title <input key={target} defaultValue={daily?dailyTitle(studentId):loop?.title} onBlur={e=>{const title=e.target.value.trim();if(title){if(daily)setPanelAppearance(v=>({...v,[target]:{...v[target],title}}));else setState(s=>({...s,loops:s.loops.map(l=>l.id===groupId?{...l,title}:l)}));}else e.target.value=daily?dailyTitle(studentId):loop?.title??"";}} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();}}/></label><div className="sc-loop-create-color"><span>Color</span><button type="button" className="sc-loop-current-swatch" style={{background:color}} aria-label={"Choose loop color, currently "+color} aria-expanded={editPalette===target} onClick={()=>setEditPalette(v=>v===target?null:target)}/><button type="button" className="sc-loop-change-color" aria-expanded={editPalette===target} onClick={()=>setEditPalette(v=>v===target?null:target)}>Change</button></div>{editPalette===target&&loopPalette(color,c=>{if(daily)setPanelAppearance(v=>({...v,[target]:{...v[target],color:c}}));else setState(s=>colorLoop(s,groupId,c));setEditPalette(null);})}<label>Color style <select value={full?"full":"header"} onChange={e=>{const style=e.target.value as "full"|"header";setPanelAppearance(v=>({...v,[target]:{...v[target],style}}));}}><option value="header">Title</option><option value="full">Whole Loop</option></select></label>{loopOrientation==="Loop"&&!shared&&studentId&&shownStudents.length===orderedStudents.length&&panelIds("by-loop:"+groupId).length>1&&<div className="sc-loop-reorder-actions">{[-1,1].map(delta=>{const sid="by-loop:"+groupId,scope="panel:"+sid,layout=reconcileColumnLayout(boardLayouts[scope],panelIds(sid),3),flat=layout.flatMap(row=>row.flatMap(col=>col.ids)),i=flat.indexOf(studentId),peer=flat[i+delta];return <button type="button" key={delta} disabled={!peer} onClick={()=>{if(!peer)return;const sameColumn=layout.some(row=>row.some(col=>col.ids.includes(studentId)&&col.ids.includes(peer))),sameRow=layout.some(row=>row.some(col=>col.ids.includes(studentId))&&row.some(col=>col.ids.includes(peer)));const next=moveColumnLayoutItem(layout,studentId,{kind:sameColumn?"stack":sameRow?"column":"row",anchor:peer,after:delta>0});setBoardLayouts(old=>({...old,[scope]:next}));}}>{delta<0?"Move earlier":"Move later"}</button>;})}</div>}<label>Timing <select aria-label="Timing" value={timing.mode} onChange={e=>{const mode=e.target.value as "none"|"budget"|"range"|"average";setLoopTiming(old=>({...old,[target]:{...timing,mode}}));}}><option value="none">No time target</option>{daily&&<option value="average">Average per school day</option>}<option value="budget">Daily time budget</option><option value="range">One activity at a time</option></select></label>{timing.mode==="budget"&&<label>Minutes per day <input type="number" min={1} max={1440} value={timing.minutes} onChange={e=>{const minutes=Number(e.target.value);if(Number.isFinite(minutes)&&minutes>=1&&minutes<=1440)setLoopTiming(old=>({...old,[target]:{...timing,minutes:Math.round(minutes)}}));}}/></label>}{timing.mode==="range"&&<small>Shortest to longest activity in this loop. Actual time varies by activity.</small>}<label>Activity columns <select value={boardLayouts[activityScope]?"custom":panelColumns[target]??"auto"} onChange={e=>{const value=e.target.value;if(value==="custom")return;setPanelColumns(v=>({...v,[target]:value as "auto"|"one"|"two"}));setBoardLayouts(old=>{const next={...old};delete next[activityScope];return next;});}}>{boardLayouts[activityScope]&&<option value="custom">Custom arrangement</option>}<option value="auto">Auto</option><option value="one">One column</option><option value="two">Two columns</option></select></label><button type="button" onClick={()=>{setInstructionDraft({key:target,text:loopInstructions[target]??"",location:target+":"+studentId});setEditing(null);setEditPalette(null);}}>{loopInstructions[target]?"Edit instructions":"+ Instructions"}</button><button type="button" onClick={()=>{if(daily&&studentId){setConfirmation({title:"Remove Daily Work?",message:"Activities for this student will return to the Scheduling Desk.",action:"Remove Daily Work",apply:()=>setState(s=>toggleDailyWork(s,studentId,false))});}else if(loop){setConfirmation({title:"Remove "+loop.title+"?",message:"Activities "+(loop.studentId?"for this student":"for all participating students")+" will return to the Scheduling Desk.",action:"Remove loop",apply:()=>setState(s=>({...s,loops:s.loops.filter(l=>l.id!==groupId),entries:s.entries.filter(e=>e.loopId!==groupId)}))});}setEditing(null);setEditPalette(null);}}>{daily?"Remove Daily Work":"Remove loop"}</button></div>)}</div>
   
   {shared&&loopOrientation==="Student"&&<div className="sc-shared-loop-members">{sharedLoopLabel(members)}</div>}
   {instructions(target,target+":"+studentId)}
   <div className="sc-loop-activity-list">{layoutBoard(activityScope,activityIds,activityIds,1,(id,_grip,_control,dragProps)=>{
    const group=groups.find(g=>g[0].id===id),session=sessionRows.find(s=>s.id===id);
    return <>{(!panelDrag||panelDrag.sid!==activityScope)&&slot("before:"+id,valid,e=>dropLoop(e,groupId,id,studentId))}{session?sharedLoopCard(groupId,session,studentId,dragProps,delta=>nudgeActivity(id,delta)):group?loopCard(group,studentId,dragProps,delta=>nudgeActivity(id,delta)):null}</>;
   },false,{initial:initialActivities,mode:boardLayouts[activityScope]?"custom":columnMode,start:(e,id)=>startDrag(e,"loop",id,groups.find(g=>g[0].id===id)?.map(entry=>entry.id)),reorder:reorderActivity})}
   {(!panelDrag||panelDrag.sid!==activityScope)&&slot("end:"+target,valid,e=>dropLoop(e,groupId,undefined,studentId))}</div>
   {!rows.length&&dragging&&valid&&<p className="sc-empty">Drop activity here</p>}
   {!activityIds.length&&(studentId||shared)&&<button type="button" className="sc-add-inline" disabled={shared&&members.some(s=>!orderedStudents.some(x=>x.id===s))} onClick={()=>{setPickerSearch("");setPickerNotice("");setPicker({loopId:groupId,studentId:shared?members[0]:studentId!});}}>+ Add activity</button>}
  </section>;
 }
 return <div ref={pageRef} data-schedule-appearance={scheduleAppearance} className={"sc-page"+" sc-compact"+(dragging?" sc-dragging":"")}>
  <div className="sc-counterpart-heading"><h1>Schedule Builder</h1></div>
  <p className="sc-builder-intro">Choose a style and view. Drag activities from the Scheduling Desk, use Quick Add, or select + on the board.{!workingStore&&<> Practice schedules and time edits reset when you leave or refresh.</>}</p>
  <div ref={toolbarRef} className="sc-toolbar sc-editor-toolbar">
   <div className="sc-schedule-style-controls sc-editor-navigation">
   <ScheduleFormatSelector scheduleStyle={scheduleStyle} chooseStyle={chooseStyle} formatMenuRef={formatMenuRef}/>
    {scheduleStyle==="Loops"?<EditorChoice label="Loop organization" value={loopOrientation} options={[{value:"Student",label:"By Student"},{value:"Loop",label:"By Loop"}]} onChange={v=>{setEditing(null);setLoopOrientation(v as "Student"|"Loop");}}/>:<EditorChoice label="Schedule view" value={view} options={styleViews[scheduleStyle].map(option=>({...option,disabled:option.value==="Blocks"&&!blocksAvailable,label:option.value==="Blocks"&&!blocksAvailable?"Blocks — schedule service update required":option.label}))} onChange={v=>chooseScheduleView(v as View)}/>}
    <EditorChoice label="Visible student" value={student} options={[{value:"",label:"All students"},...orderedStudents.map(s=>({value:s.id,label:s.displayName}))]} onChange={v=>{setReviewOnly(false);setStudent(v);}}/>
    <div className="sc-editor-samples"><ScheduleCounterpartLink view={view} destination="samples" beforeNavigate={workingStore?undefined:()=>window.confirm("Practice schedules and time edits reset when you leave. View sample schedules anyway?")}/></div>
   </div>
   <div className="sc-editor-tools">
    {(view==="Weekly"||view==="Daily"||view==="Timetable")&&<ScheduleAppearanceToggle value={scheduleAppearance} onChange={setScheduleAppearance}/>}
   <div className="sc-view-switch"><button type="button" className="sc-desk-toggle" aria-expanded={desk} aria-controls="sc-scheduling-desk" aria-label={desk?"Hide Scheduling Desk":"Show Scheduling Desk"} title={desk?"Hide Scheduling Desk":"Show Scheduling Desk"} onClick={()=>setDesk(v=>!v)}><PanelLeft size={15} aria-hidden="true"/><span className="sc-toolbar-action-label">Scheduling Desk</span></button></div>
   {view!=="Loop"&&periodFilterControls()}
   {view==="Daily"&&dailyDensityControls()}
   {view==="Loop"&&createLoopForm()}
   {(view==="Loop"||view==="Weekly Planner"||view==="Term Agenda")&&createPlanningSection()}
  {reviewIds.size>0&&<div className="sc-review-strip" role="status">
   <TriangleAlert size={15} aria-hidden="true"/>
   <button type="button" aria-pressed={reviewOnly} onClick={()=>{
    if(!reviewOnly){
     setDesk(true);setStudent("");setDeskClosed([]);setPeriodFilter("Both");
     if(view==="Loop"&&hasDayConflict)chooseScheduleView("Weekly");
     requestAnimationFrame(()=>{
      const list=document.querySelector(".sc-desk-list");
      list?.scrollTo(0,0);
      list?.scrollIntoView({block:"nearest"});
     });
    }
    setReviewOnly(!reviewOnly);
   }}>{reviewOnly?"Show all activities":"Review activities ("+reviewIds.size+")"}</button>
  </div>}
   <div className="sc-editor-settings" role="group" aria-label="Schedule settings">
   {([{key:"days",label:"Schedule Days",Icon:CalendarDays},{key:"students",label:"Student Order",Icon:UsersRound},{key:"cards",label:"Card Details",Icon:ListChecks}] as const).map(({key,label,Icon})=><button key={key} type="button" className="sc-more sc-settings-trigger" aria-label={label} title={label} aria-expanded={editing==="settings:"+key} onClick={e=>{setSettingsPage(key);showMenu(e,"settings:"+key);}}><Icon size={16}/></button>)}
   {supportsConflicts&&<button type="button" className="sc-more sc-settings-trigger" aria-label="Show conflicts" title="Show conflicts" aria-pressed={showConflicts} onClick={()=>setShowConflicts(v=>!v)}><TriangleAlert size={16}/></button>}
   </div>
   {editing?.startsWith("settings:")&&menu(<div className="sc-inline-menu">{settingsPage==="menu"?<><strong>Settings</strong>{workingStore&&<small>Your schedule saves automatically. Checkmarks are for practice until you create a tracker.</small>}<button type="button" onClick={()=>setSettingsPage("days")}>Schedule Days</button><button type="button" onClick={()=>setSettingsPage("students")}>Student Order</button><button type="button" onClick={()=>setSettingsPage("cards")}>Card Details</button>{supportsConflicts&&<label className="sc-settings-option"><input type="checkbox" checked={showConflicts} onChange={e=>setShowConflicts(e.target.checked)}/><TriangleAlert size={15} aria-hidden="true"/> Show conflicts</label>}</>:<>{settingsPage==="students"?studentOrderSettings():settingsPage==="days"?<><strong>Schedule Days</strong><small>Hide days without changing your schedule. Disable a day to remove it from your school week.</small><div className="sc-school-days">{allDays.map(d=>{const enabled=enabledDays.includes(d),visible=enabled&&!hiddenDays.includes(d),count=state.weekday.filter(p=>p.day===d).length;return <div className="sc-school-day" key={d}><button className="sc-day-visibility" type="button" title={visible?"Hide "+d:"Show "+d} aria-label={visible?"Hide "+d:"Show "+d} disabled={!enabled||(visible&&weekdays.length===1)} onClick={()=>{setHiddenDays(v=>visible?[...v,d]:v.filter(x=>x!==d));setQuickLook(null);}}><strong>{d}</strong><span>{visible?<Eye size={15}/>:<EyeOff size={15}/>} {enabled?(visible?"Hide":"Show"):"Disabled"}</span></button><button type="button" className={enabled?"sc-disable-day":""} disabled={enabled&&schoolDays.length===1} onClick={()=>{if(!enabled){setEnabledDays(v=>[...v,d]);setHiddenDays(v=>v.filter(x=>x!==d));return;}setConfirmation({title:"Disable "+d+"?",message:count?count+" scheduled activities will return to the Scheduling Desk. Your course choices will not change.":"This day will no longer be available for scheduling.",action:"Disable "+d,apply:()=>{setState(s=>({...s,weekday:s.weekday.filter(p=>p.day!==d)}));setEnabledDays(v=>v.filter(x=>x!==d));setHiddenDays(v=>{const next=v.filter(x=>x!==d);const remaining=schoolDays.filter(x=>x!==d);return remaining.every(x=>next.includes(x))?next.filter(x=>x!==remaining[0]):next;});setQuickLook(null);}});}}>{enabled?"Disable":"Enable"}</button></div>;})}</div></>:<><strong>Card Details</strong><label className="sc-settings-option"><input type="checkbox" checked={cardDetails.guidance} onChange={e=>{const guidance=e.target.checked;setCardDetails(v=>({...v,guidance}));}}/>{guidanceGlyph("Guided")} Guidance</label><label className="sc-settings-option"><input type="checkbox" checked={cardDetails.arrangement} onChange={e=>{const arrangement=e.target.checked;setCardDetails(v=>({...v,arrangement}));}}/><ArrangementSymbol value="Combined" size={17}/> Arrangement</label></>}</>}</div>)}
   <div className="sc-toolbar-right">
   {(view==="Daily"||view==="Term Agenda"||view==="Weekly"||view==="Weekly Planner"||view==="Timetable"||view==="Blocks"||view==="Loop")&&<button ref={printTrigger} type="button" aria-label="Print" title="Print" onClick={()=>{setEditing(null);setShowPrint(true);}}><Printer size={15} aria-hidden="true"/><span className="sc-toolbar-action-label">Print</span></button>}
   <button ref={timeSummaryTrigger} type="button" aria-label="Time Summary" title="Time Summary" aria-expanded={showTotals} onClick={()=>setShowTotals(v=>!v)}><ChartNoAxesColumn size={15} aria-hidden="true"/><span className="sc-toolbar-action-label">Time Summary</span></button>
   </div>
   </div>
  </div>
  {issues.filter(i=>!student||i.studentId===student).map((i,n)=><p className="sc-preview" key={n}>{catalog.courses.find(c=>c.id===i.courseId)?.title??i.courseId}: {i.message}</p>)}
  {editing&&roster&&rosterScreen(roster)}
  {notices.map(n=><div className="sc-review-strip" key={n.identity+n.studentId}>
   <span>{n.title} · {plan.students.find(s=>s.id===n.studentId)?.displayName} · {n.reason}</span>
   <button type="button" onClick={()=>setNotices(old=>old.filter(x=>x!==n))}>Dismiss</button>
  </div>)}
  {plan.error&&<p role="alert">{plan.error}</p>}
  {held>0&&<p className="sc-preview" role="status">{held} practice placement{held===1?" is":"s are"} set aside. Restoring the assignment during this visit brings matching placements back.</p>}
  <div className={"sc-layout"+(desk?"":" sc-no-desk")}>
  {desk&&<aside id="sc-scheduling-desk" className="sc-desk" aria-label="Scheduling Desk">
   <div className="sc-desk-tools"><div className="sc-desk-heading"><h2>Scheduling Desk</h2><button type="button" className="sc-hide-desk" aria-label="Hide Scheduling Desk" title="Hide Scheduling Desk" aria-expanded={true} onClick={()=>setDesk(false)}>×</button></div>
   <label className="sc-filter">Student <select value={student} onChange={e=>{setReviewOnly(false);setStudent(e.target.value);}}><option value="">All students</option>{orderedStudents.map(s=><option key={s.id} value={s.id}>{s.displayName} · Grade {s.gradeLevel??"not set"}</option>)}</select></label>
   <div className="sc-desk-toggles"><label className="sc-completed-toggle"><input type="checkbox" checked={showCompleted} onChange={e=>setShowCompleted(e.target.checked)}/> Show completed</label>{supportsConflicts&&<label className="sc-completed-toggle"><input type="checkbox" checked={showConflicts} onChange={e=>setShowConflicts(e.target.checked)}/> Show conflicts</label>}</div>{!reviewOnly&&<button type="button" className="sc-custom-trigger sc-desk-custom-trigger" disabled={!orderedStudents.length} onClick={openDeskCustomActivity}><Plus size={15} aria-hidden="true"/><span>Add custom activity</span></button>}</div><div className="sc-desk-list">
   {!deskSubjects.size&&!reviewOnly&&<p className="sc-empty">No remaining activities match this view. Show completed to review intentions.</p>}
   {[...deskSubjects].sort(([a],[b])=>compareSubjects(a,b)).map(([subject,groups])=><section key={subject} style={{"--sc-subject":subjectColor(subject)} as CSSProperties}><button type="button" className="sc-picker-subject" aria-expanded={!deskClosed.includes(subject)} onClick={()=>setDeskClosed(v=>v.includes(subject)?v.filter(x=>x!==subject):[...v,subject])}><ChevronDown size={13} aria-hidden="true" style={{transform:deskClosed.includes(subject)?"rotate(-90deg)":undefined}}/><strong>{subject}</strong><span>{groups.size}</span></button>{(!deskClosed.includes(subject))&&[...groups].map(([identity,group])=>{
    const sources=pinned?.[0].identity===identity?pinned:byActivity.get(identity)!;
    const batches=batchesById.get(identity)!;
    const keys=group.flatMap(a=>{const rr=selectedRows(a);return rr.length===1&&!(a.method==="Choose one"&&!choices[a.key])&&readyRow(a,rr[0])&&available(intentKey(a.key,rr[0].id),rr[0])?[intentKey(a.key,rr[0].id)]:[];});return <div className={"sc-desk-group"+(dragging&&drag.current?.kind==="group"&&drag.current.id===identity?" sc-group-dragging":"")} key={identity}><div className="sc-shared-heading"><strong title={sources[0].title}>{sources[0].title}</strong>
    {sources[0].scheduleOnly?<button type="button" className="sc-more sc-inline-pref sc-custom-desk-edit" title="Edit custom activity" aria-label={"Edit custom activity "+sources[0].title} onClick={()=>openCustomRoster(intentKey(sources[0].key,sources[0].recommendations[0].id))}><Pencil size={14} aria-hidden="true"/></button>:<DeskPlanTools activities={sources} pin={active=>setPinned(active?sources:null)}/>}
    {view!=="Loop"&&keys.length>1&&batches.length>1&&<span className="sc-group-drag" draggable onDragStart={e=>startDrag(e,"group",identity,keys)} onDragEnd={endDrag} title="Drag to add one placement for each eligible student">⠿ All ({keys.length})</span>}</div>
    {batches.map(batch=>{
     const individual=batch.members.map(a=>{
    const selected=choices[a.key]??"";
    const rows=rowsFor(a);
    return <article className="sc-activity" key={a.key}>
     {(a.method==="Choose one"&&!selected)&&<small>{a.studentName}</small>}
     {a.method==="Choose one"&&!selected&&<label className="sc-choice">Recommendation<select value={selected} onChange={e=>setChoices(c=>({...c,[a.key]:e.target.value}))}><option value="">Choose a recommendation…</option>{rows.map(r=><option key={r.id} value={r.id}>{r.gradeBand?"Grades "+r.gradeBand+" · ":""}{r.text}{a.recommendedIds.includes(r.id)?" · Recommended":""}</option>)}</select></label>}
     {rows.filter(r=>(a.method!=="Choose one"||r.id===selected)&&(showCompleted||reviewOnly||batch.members.length>1||editing==="day:"+intentKey(a.key,r.id)||deskAvailable(intentKey(a.key,r.id),r))).map(r=>{
      const key=intentKey(a.key,r.id),intent=state.intentions[key],minutes=intent?.minutes??r.minutes,weekly=intent?.weekly??r.weekly;
      const section=intent?.section??(r.period==="_"?"Afternoon":"Morning");
      const count=(view==="Loop"?state.entries:state.weekday).filter(p=>p.key===key).length;
      const complete=!deskAvailable(key,r);
      const guidance=effectiveGuidance(intent,r.teacher);
      const ready=readyRow(a,r)&&!complete;
      return <div key={r.id} className={"sc-recommendation"+(complete?" sc-completed":"")} style={{"--sc-subject":subjectColor(a.subject)} as CSSProperties} >
       <div className={"sc-desk-line sc-scheduling-row"+(view==="Loop"?" sc-scheduling-loop-row":"")}><div className="sc-summary sc-row-student" draggable={ready} onDragStart={e=>startDrag(e,"activity",key)} onDragEnd={endDrag}>{complete?<span className="sc-complete-mark" title="Placement target met" aria-label="Placement target met">✓</span>:ready?<span className="sc-grip" title="Drag activity" aria-hidden="true">⠿</span>:<span className="sc-grip" aria-hidden="true">·</span>}<span className="sc-student-intent"><span className="sc-desk-name-note" title={a.studentName+(r.note?" · "+r.note:"")}><strong>{a.studentName}</strong>{r.note&&<span className="sc-desk-note">{r.note}</span>}</span></span></div><button type="button" className="sc-more sc-inline-pref sc-row-time" aria-label="Edit frequency and duration" onClick={e=>showMenu(e,"time:"+key)}>{weekly??"—"}×{minutes??"—"}m</button><button type="button" className="sc-more sc-inline-pref sc-row-period" title={section} aria-label={"Preferred section: "+section} onClick={e=>showMenu(e,"section:"+key)}>{section==="Morning"?<Sun size={13} aria-hidden="true"/>:<Sunset size={13} aria-hidden="true"/>}</button><button type="button" className="sc-more sc-inline-pref sc-row-guidance" title={guidance??"Choose guidance"} aria-label={"Guidance: "+(guidance??"Not specified")} onClick={e=>showMenu(e,"guidance:"+key)}>{guidanceGlyph(guidance)}</button>{view!=="Loop"?<button type="button" className="sc-more sc-inline-pref sc-row-placement" aria-label={"Edit scheduled days for "+a.studentName+": "+count+" of "+(weekly??"unlimited")+" scheduled"} title={complete?"Placement target met — edit scheduled days":"Edit scheduled days"} aria-expanded={editing==="day:"+key} onClick={e=>showMenu(e,"day:"+key)}>{count}/{weekly??"—"} +</button>:<small className={"sc-placement-count sc-row-placement"+(complete?" sc-count-complete":"")} title={complete?"Placement target met":"Placed so far"}>{count}{weekly?"/"+weekly:""}</small>}
       {ready&&view==="Loop"&&<div className="sc-quick sc-compact-quick"><><button type="button" className="sc-more sc-desk-loop-trigger" aria-expanded={editing==="desk-loop:"+key} aria-label={"Add "+a.title+" for "+a.studentName+" to loop"} onClick={e=>showMenu(e,"desk-loop:"+key)}>+</button>{editing==="desk-loop:"+key&&menu(<div className="sc-desk-loop-options">{loopDestinations(key,r).map(l=><button key={l.id} type="button" onClick={()=>{add(key,r,l.id);setEditing(null);}}>{l.title}{combinedLoopMembers(state,l.id).length>1&&<ArrangementSymbol value="Combined" size={14}/>}</button>)}{!loopDestinations(key,r).length&&<small>No available destinations</small>}</div>)}</></div>}</div>
       {editing==="day:"+key&&menu(<WeekdayQuickAdd title={a.title} names={a.studentName} keys={[key]} minutes={minutes} weekly={weekly} unlimited={weekly==null||(r.weeklyPlus&&intent?.weekly==null)} section={section} days={weekdays} state={state} setState={setState} onDone={()=>setEditing(null)}/>)} 
       {intentMenus(key,[key],a,r)}


      </div>;
     })}
     {!rowsFor(a).length&&<small>{a.status}</small>}
    </article>;
     });
     if(view==="Loop"||batch.members.length===1)return individual;
     const first=batch.members[0].key;
     const pattern=signature(batch.keys);
     return <CombinedRow controls={groupControls(batch)} acknowledged={accepted.has(pattern)} onKeep={()=>setAccepted(old=>new Set(old).add(pattern))} key={first} batch={batch} state={state} setState={setState}
       onOpen={open=>setActiveBatch(open?first:"")} days={weekdays}
       start={e=>startDrag(e,"group",identity,batch.keys)} end={endDrag}>{individual}</CombinedRow>;
    })}</div>;})}</section>)}
  </div></aside>}
  <section className="sc-workspace">
   {view==="Weekly"&&<><h2 className="sr-only">Weekly rhythm</h2>{shownStudents.map(studentWeek)}</>}
   {view==="Timetable"&&timetableView()}
   {view==="Blocks"&&blocksAvailable&&blocksView()}
   {view==="Daily"&&<><h2 className="sr-only">Daily rhythm</h2>{dailyMoveNotice&&<div role="status" className="sc-daily-layout-note">{dailyMoveNotice} <button type="button" onClick={()=>setDailyMoveNotice("")}>Dismiss</button></div>}{weekdays.map(dayBoard)}</>}
   {view==="Weekly Planner"&&shownStudents.map(s=>plannerWeek(s))}
   {view==="Term Agenda"&&shownStudents.map(s=>plannerWeek(s,true))}
   {view==="Loop"&&<><h2 className="sr-only">Daily work &amp; loops</h2>

    {loopSections()}
   </>}
  </section></div>
  {showTotals&&<div className="sc-modal-shade" onClick={()=>setShowTotals(false)}><section role="dialog" aria-modal="true" aria-label="Time Summary" className="sc-quick-look" onClick={e=>e.stopPropagation()}><div className="sc-view-heading"><h2>Time Summary</h2><button type="button" aria-label="Close Time Summary" title="Close" onClick={()=>setShowTotals(false)}>×</button></div><p className="sc-preview">Weekday placements only · loop rotations are separate.</p>{weekTotals()}</section></div>}
  {quickLookPanel()}{timetableEditor()}{timetableBlockEditor.form()}{activityPicker()}{deskCustomPanel()}{customRosterPanel()}{gapEditorPanel()}{orderReviewPanel()}
  {showPrint&&(view==="Weekly"||view==="Weekly Planner"||view==="Timetable"||view==="Blocks"||view==="Loop")&&<BuilderWeeklyPrint view={view} loopAppearance={(id,sid)=>({...panelAppearance[panelKey(id,sid)],style:panelAppearance[panelKey(id,sid)]?.style??loopDefaultStyles[id]})} clockFor={view==="Timetable"?printClockFor:undefined} students={shownStudents} days={weekdays as Day[]} schedule={state} period={periodFilter} duration={duration} titleFor={titleFor} subjectFor={key=>lookup.get(key)?.a.subject??null} minutesPlusFor={key=>!!lookup.get(key)?.r.minutesPlus&&state.intentions[key]?.minutes==null} guidanceFor={key=>effectiveGuidance(state.intentions[key],lookup.get(key)?.r.teacher)} sharedFor={p=>lookup.get(p.key)?.a.arrangement==="Combined"||occurrenceIds(p).length>1} groupFor={totalGroupId} totalGroups={totalOptions()} dayColor={checklistColorFor} preference={totalPreference} sectionPreference={sectionPreference} details={cardDetails} onClose={closePrint}/>}
   {showPrint&&view==="Term Agenda"&&<AgendaPrintPreview days={weekdays as Day[]} students={shownStudents} schedule={state} initialPeriod={periodFilter} duration={duration} titleFor={titleFor} guidanceFor={key=>commonGuidance(cardKeys(key))} combinedFor={p=>lookup.get(p.key)?.a.arrangement==="Combined"||occurrenceIds(p).length>1} minutesPlusFor={key=>!!lookup.get(key)?.r.minutesPlus&&state.intentions[key]?.minutes==null} preference={totalPreference} sectionPreference={sectionPreference} details={cardDetails} planningFor={agendaPlanningRows} colorForDay={checklistColorFor} onClose={closePrint}/>}
  {showPrint&&view==="Daily"&&<DailyPrintPreview days={weekdays} students={shownStudents} rows={state.weekday} batches={[...allGroups.values()].flatMap(group=>deskBatches(group,plan,choices,state))} spacing={state.dailySpacing} duration={duration} titleFor={titleFor} colorFor={k=>subjectColor(lookup.get(k)?.a.subject)} timeLabel={timeLabel} initialPeriod={periodFilter} guidanceFor={key=>effectiveGuidance(state.intentions[key],lookup.get(key)?.r.teacher)} details={cardDetails} onClose={closePrint}/>}
{confirmation&&<div className="sc-confirm-overlay" onClick={()=>setConfirmation(null)}><section role="alertdialog" aria-modal="true" aria-label={confirmation.title} className="sc-confirm-dialog" onClick={e=>e.stopPropagation()}><h3>{confirmation.title}</h3><p>{confirmation.message}</p><div><button type="button" autoFocus onClick={()=>setConfirmation(null)}>Cancel</button><button type="button" className="sc-confirm-action" onClick={()=>{confirmation.apply();setConfirmation(null);}}>{confirmation.action}</button></div></section></div>}
 </div>;
}
