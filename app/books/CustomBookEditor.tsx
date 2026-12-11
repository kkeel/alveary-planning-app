"use client";
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from "react";
import {X,Check,Trash2} from "lucide-react";
import {smartPreparationDefault} from "./book-smart-preparation.mjs";
import type {ResourceBook} from "./book-relationships.mjs";
import BookAcquisitionChoices from "./BookAcquisitionChoices";
import ResourceCover from "./ResourceCover";
import {useDemoPlan,type PrivateBookDraft,type PrivateBookCommand,type PrivateBookDefinition} from "../components/DemoPlanContext";
import {topicHasAssignedStudent} from "../components/topic-assignment.mjs";
import {useCurriculum} from "../components/CurriculumProvider";
import {useCustomCourseEditor} from "../components/CustomCourseEditor";
import "../components/custom-course-editor.css";

export function AddBookIcon(){return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 6v15"/><polygon points="9 3 2 3 2 18 9 18 12 21 15 18 22 18 22 3 15 3 12 6 9 3"/><path d="M5 10h5M7.5 7.5v5"/></svg>;}
export function BookDestinationIcon({area}:{area:"school"|"library"}){return <span aria-hidden="true" className="book-destination-icon" style={{maskImage:`url(/brand/navigation/${area==="school"?"courses":"library"}.svg)`,WebkitMaskImage:`url(/brand/navigation/${area==="school"?"courses":"library"}.svg)`}}/>;}
type Acquisition="use"|"need"|"have"|"borrow";
type BookSave={command:PrivateBookCommand;acquisition:Acquisition};
type BookEditorAccess={available:boolean;open:(id?:string,scope?:"school"|"library")=>void;connect:(resourceId:string)=>void};
const BookEditorContext=createContext<BookEditorAccess>({available:false,open:()=>{},connect:()=>{}});
export function useCustomBookEditor(){return useContext(BookEditorContext);}
export function CustomBookEditorProvider({children}:{children:ReactNode}){
 const {books}=useCurriculum();
 const plan=useDemoPlan();
 const [preselected,setPreselected]=useState<string|null>(null);
 const [scope,setScope]=useState<"school"|"library">("school");
 const [target,setTarget]=useState<string|null>(null),[recovery,setRecovery]=useState<BookSave|null>(null),[pending,setPending]=useState(false);
 const busy=useRef(false),active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const available=plan.ready&&Boolean(plan.privateBooks);
 async function submit(command:PrivateBookCommand,acquisition:Acquisition="use"){
  if(busy.current)return;
  busy.current=true;setPending(true);setTarget(null);setRecovery(null);
  let ok=false;try{
   ok=await plan.savePrivateBook(command);
   if(ok&&acquisition!=="use"&&(command.action==="connect_book"||command.action==="create_connected_book")&&command.courseChoiceId){
    const choice=plan.privateBooks?.courseChoices.find(c=>c.courseChoiceId===command.courseChoiceId);
    const id=command.action==="create_connected_book"?"custom-"+command.requestId:command.resourceId;
    const resource=command.action==="create_connected_book"?{...command.definition,id}:[...books.resources,...(plan.privateBooks?.definitions??[])].find(b=>b.id===id);
    if(choice&&resource){
     plan.setBookDecision(choice.courseId,command.topicId??null,id,acquisition);
     if(plan.bookPreparation){const initial=smartPreparationDefault({...resource,type:"type" in resource?resource.type:null,rationale:"rationale" in resource?resource.rationale:null,memberOnly:"memberOnly" in resource?resource.memberOnly:false,links:resource.links??[],uses:[]} as ResourceBook,acquisition);if(initial)plan.setBookPreparation(id,{action:"ensure_smart",formatId:crypto.randomUUID(),...initial});}
    }
   }
  }catch{}
  if(!active.current)return;
  busy.current=false;setPending(false);if(!ok)setRecovery({command,acquisition});
 }
 const definition=target&&target!=="new"?plan.privateBooks?.definitions.find(d=>d.id===target):undefined;
 return <BookEditorContext.Provider value={{available:available&&!pending&&!recovery,open:(id,scope="school")=>{if(available&&!busy.current&&!recovery){setPreselected(null);setScope(scope);setTarget(id??"new");}},connect:resourceId=>{if(available&&!busy.current&&!recovery){setPreselected(resourceId);setScope("school");setTarget("new");}}}}>
  {children}
  {available&&recovery&&<div className="custom-save-recovery" role="alert"><strong>{recovery.command.action==="delete_custom_book"?"Book deletion not confirmed":"Book save not confirmed"}</strong><p>{recovery.command.action==="delete_custom_book"?"The last confirmed book state is restored. You can retry the deletion.":"Your changes were kept for retry. Retrying uses the same request."}</p><div><button type="button" onClick={()=>setRecovery(null)}>Dismiss</button><button type="button" onClick={()=>void submit(recovery.command,recovery.acquisition)}>Retry save</button></div></div>}
  {available&&target&&(target==="new"||definition)&&<CustomBookEditor key={target} definition={definition} initialScope={scope} preselected={preselected} onClose={()=>setTarget(null)} onSubmit={submit}/>}
 </BookEditorContext.Provider>;
}
function CustomBookEditor({onClose,onSubmit,definition,initialScope,preselected}:{preselected?:string|null;initialScope:"school"|"library";onClose:()=>void;onSubmit:(command:PrivateBookCommand,acquisition?:Acquisition)=>void;definition?:PrivateBookDefinition}){
 const {courses,books}=useCurriculum();
 const catalog=new Map(courses.courses.map(c=>[c.id,c]));

 const plan=useDemoPlan();
 const dialog=useRef<HTMLDialogElement>(null);
 const [draft,setDraft]=useState<PrivateBookDraft>(()=>definition?{title:definition.title,author:definition.author,isbn:definition.isbn,notes:definition.notes,links:definition.links??[]}:{title:"",author:null,isbn:null,notes:null,links:[]});
 const [school,setSchool]=useState(initialScope==="school"),[library,setLibrary]=useState(initialScope==="library"),[destination,setDestination]=useState(""),[terms,setTerms]=useState<number[]>([]);
 const [search,setSearch]=useState("");
 const [subject,setSubject]=useState(""),[courseChoice,setCourseChoice]=useState(""),[detailsOpen,setDetailsOpen]=useState(Boolean(definition)||initialScope==="library");
 const [bookQuery,setBookQuery]=useState(""),[existingId,setExistingId]=useState(preselected??""),[createNew,setCreateNew]=useState(Boolean(definition));
 const [acquisition,setAcquisition]=useState<Acquisition>("use");
 const [libraryStatus,setLibraryStatus]=useState<"owned"|"borrowed"|"wish">("wish");
 const courseEditor=useCustomCourseEditor();
 const [addingCourse,setAddingCourse]=useState(false);
 const [newCourse,setNewCourse]=useState<{title:string;subject:string;before:string[]}|null>(null);
 const matches=[...books.resources,...(plan.privateBooks?.definitions??[])].filter(b=>bookQuery.trim().length>=2&&[b.title,b.author,b.isbn].join(" ").toLowerCase().includes(bookQuery.trim().toLowerCase())).slice(0,30);
 const existing=[...books.resources,...(plan.privateBooks?.definitions??[])].find(b=>b.id===existingId);
 const isbnKey=(v:string|null|undefined)=>(v??"").replace(/[^0-9X]/gi,"").toUpperCase();
 const titleKey=(v:string|null|undefined)=>(v??"").normalize("NFKD").replace(/[^a-z0-9]/gi,"").toLowerCase();
 const duplicate=!definition&&createNew&&[...books.resources,...(plan.privateBooks?.definitions??[])].find(b=>(isbnKey(draft.isbn)&&isbnKey(b.isbn)===isbnKey(draft.isbn))||(titleKey(draft.title)&&titleKey(b.title)===titleKey(draft.title)&&titleKey(b.author)===titleKey(draft.author)&&(!isbnKey(draft.isbn)||!isbnKey(b.isbn))));
 const [discard,setDiscard]=useState(false);
 const existingUses=definition?plan.privateBooks?.uses.filter(u=>u.resourceId===definition.id)??[]:[];
 const [manage,setManage]=useState(false);
 const [connectionBusy,setConnectionBusy]=useState(false);
 const [connectionError,setConnectionError]=useState("");
 const [confirmDelete,setConfirmDelete]=useState(false);
 function deleteBook(){if(!definition||connectionBusy)return;onSubmit({action:"delete_custom_book",resourceId:definition.id});}
 async function changeConnection(command:PrivateBookCommand){if(connectionBusy)return false;setConnectionBusy(true);setConnectionError("");let ok=false;try{ok=await plan.savePrivateBook(command);}catch{}setConnectionBusy(false);if(!ok)setConnectionError("Connection change was not confirmed. Please try again.");return ok;}
 useEffect(()=>{const el=dialog.current;el?.showModal();return()=>el?.close();},[]);
 const options=plan.courses.filter(c=>c.stage==="planned"&&c.courseId.startsWith("custom:")).flatMap(c=>{
  const choice=plan.privateBooks?.courseChoices.find(x=>x.courseId===c.courseId);
  const published=catalog.get(c.courseId),custom=plan.customCourses.find(d=>"custom:"+d.id===c.courseId);
  if(!choice||(!published&&!custom))return [];
  const name=published?.title??custom?.title??"Course";
  const subject=published?.subject??custom?.subject??"Other";
  const studentNames=(ids:string[])=>plan.students.filter(s=>ids.includes(s.id)).map(s=>s.displayName).join(", ");
  const root={key:choice.courseChoiceId,courseChoiceId:choice.courseChoiceId,topicId:null,label:name,subject,parent:name,students:studentNames(c.studentIds),custom:Boolean(custom)};
  const assigned=c.topics.filter(t=>topicHasAssignedStudent(c,t.topicId,plan.students));
  // A single-topic catalog course uses its actual topic edition, not a duplicate root.
  const single=published?.type==="Single-Topic Course"&&assigned.length===1;
  return [
    ...(!assigned.length&&c.studentIds.some(id=>plan.students.some(s=>s.id===id))?[{...root,label:published?.type==="Combined Course"?"Course resources":name}]:[]),
    ...assigned.map(t=>({...root,key:choice.courseChoiceId+":"+t.topicId,topicId:t.topicId,label:single?name:(catalog.get(t.topicId)?.title??"Topic"),students:studentNames(plan.students.filter(s=>topicHasAssignedStudent(c,t.topicId,[s])).map(s=>s.id))})),
  ];
 }).sort((a,b)=>a.subject.localeCompare(b.subject)||a.parent.localeCompare(b.parent));
 useEffect(()=>{if(!newCourse)return;const matches=options.filter(o=>o.custom&&o.parent===newCourse.title&&o.subject===newCourse.subject&&!newCourse.before.includes(o.courseChoiceId));if(matches.length===1){setSubject(matches[0].subject);setCourseChoice(matches[0].courseChoiceId);setDestination(matches[0].key);setDetailsOpen(true);setNewCourse(null);setAddingCourse(false);}},[newCourse,options]);
 const visible=options.filter(o=>[o.subject,o.parent,o.label,o.students].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
 const subjects=[...new Set(visible.map(o=>o.subject))];
 const selected=options.find(o=>o.key===destination);
 const linksValid=(draft.links??[]).every(l=>{try{return Boolean(l.label.trim())&&/^https?:\/\//.test(l.url.trim())&&["http:","https:"].includes(new URL(l.url.trim()).protocol);}catch{return false;}});
 const valid=linksValid&&Boolean((definition?draft.title.trim():existing||createNew&&draft.title.trim()&&!duplicate)&&(definition||(school?selected:library))&&(definition||detailsOpen));
 const dirty=definition?JSON.stringify(draft)!==JSON.stringify({title:definition.title,author:definition.author,isbn:definition.isbn,notes:definition.notes,links:definition.links??[]}):Boolean(draft.title||draft.author||draft.isbn||draft.notes||draft.links?.length||destination||library||terms.length);
 function dismiss(){if(connectionBusy)return;if(dirty)setDiscard(true);else onClose();}
 async function save(){
  if(!valid||connectionBusy)return;
  const normalized={title:draft.title.trim(),author:draft.author?.trim()||null,isbn:draft.isbn?.trim()||null,notes:draft.notes?.trim()||null,links:(draft.links??[]).map(l=>({label:l.label.trim(),url:l.url.trim()}))};
  if(!definition&&existing){
   onSubmit(school&&selected?{action:"connect_book",resourceId:existing.id,courseChoiceId:selected.courseChoiceId,topicId:selected.topicId,terms}:{action:"set_library_status",resourceId:existing.id,status:libraryStatus},school?acquisition:"use");
   return;
  }
  if(definition)onSubmit({action:"edit_book",resourceId:definition.id,definition:normalized});
  else onSubmit({action:"create_connected_book",requestId:crypto.randomUUID(),definition:normalized,courseChoiceId:school?selected!.courseChoiceId:null,topicId:school?selected!.topicId:null,terms:school?terms:[],library,...(library?{libraryStatus}:{})},school?acquisition:"use");
 }
 return <dialog ref={dialog} className="custom-course-editor custom-book-editor" aria-labelledby="custom-book-heading" onCancel={e=>{e.preventDefault();dismiss();}}>
  <header><h2 id="custom-book-heading">{definition?"Edit Custom Book":"Add Book"}</h2><button type="button" aria-label="Close" onClick={dismiss}><X size={17}/></button></header>
  <div className="custom-course-body">
   {addingCourse?<div className="bk-course-adding" role="status" aria-live="polite"><span className="bk-course-adding-spinner" aria-hidden="true"/><strong>Adding your course…</strong><p>Your book details will be ready in a moment.</p></div>:<fieldset style={{border:0,padding:0,margin:0,display:"grid",gap:12,minWidth:0}}>
    {!definition&&<>
      <div className="custom-book-destinations" role="group" aria-label="Book destination">
       <button type="button" aria-pressed={school} onClick={()=>{setSchool(true);setLibrary(false);setDetailsOpen(Boolean(destination));}}><span><BookDestinationIcon area="school"/>{school&&<Check size={16}/>}</span><strong>School Plan</strong><small>Connect to a course</small></button>
       <button type="button" aria-pressed={library} onClick={()=>{setSchool(false);setLibrary(true);setDetailsOpen(true);}}><span><BookDestinationIcon area="library"/>{library&&<Check size={16}/>}</span><strong>My Library</strong><small>Save to your collection</small></button>
      </div>
      {school&&(!detailsOpen?<><h3>Choose a course</h3><label>Subject<select value={subject} onChange={e=>{setSubject(e.target.value);setCourseChoice("");setDestination("");}}><option value="">Choose subject</option>{[...new Set(options.map(o=>o.subject))].map(s=><option key={s}>{s}</option>)}</select></label>
      {subject&&<label>Course<select value={courseChoice} onChange={e=>{const id=e.target.value;setCourseChoice(id);const rows=options.filter(o=>o.courseChoiceId===id);setDestination(rows.length===1?rows[0].key:"");}}><option value="">Choose course</option>{[...new Map(options.filter(o=>o.subject===subject).map(o=>[o.courseChoiceId,o.parent]))].map(([id,name])=><option value={id} key={id}>{name}</option>)}</select></label>}
      {courseChoice&&options.filter(o=>o.courseChoiceId===courseChoice).length>1&&<label>Topic<select value={destination} onChange={e=>setDestination(e.target.value)}><option value="">Choose topic</option>{options.filter(o=>o.courseChoiceId===courseChoice).map(o=><option key={o.key} value={o.key}>{o.label}</option>)}</select></label>}
      {courseEditor.available&&<button type="button" className="custom-add-option" onClick={()=>{const before=options.map(o=>o.courseChoiceId);courseEditor.open(undefined,(title,subject)=>setNewCourse({title,subject,before}),{onSaving:()=>setAddingCourse(true),onSettled:success=>{if(!success)setAddingCourse(false);}});}}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polygon points="5.5 20 18 20 19.5 18.5 19.5 3.5 18 2 5.5 2 5.5 20"/><path d="M9 20v2.5M15 2v18M10.25 8.5v5M7.75 11h5"/></svg> Add Custom Course</button>}
      {selected&&<p className="custom-course-note">{selected.students}</p>}
      <button type="button" disabled={!selected} className="custom-primary" onClick={()=>setDetailsOpen(true)}>Add Book Details</button></>:<div className="custom-course-note">{selected?.parent}{selected&&selected.label!==selected.parent?" › "+selected.label:""} <button type="button" onClick={()=>setDetailsOpen(false)}>Edit</button></div>)}
      {detailsOpen&&<>{!existing&&!createNew?<><h3>Find a book</h3><label>Title, author or ISBN<input value={bookQuery} onChange={e=>{setBookQuery(e.target.value);setExistingId("");setCreateNew(false);}} placeholder="Search Alveary and your books"/></label>
      {matches.length>0&&<div className="custom-book-picker-list custom-book-search-results">{matches.map(b=><button type="button" key={b.id} aria-pressed={existingId===b.id} onClick={()=>{setExistingId(b.id);setLibraryStatus(plan.privateBooks?.libraryStatuses?.find(s=>s.resourceId===b.id)?.status??"wish");setCreateNew(false);}}><ResourceCover book={b} mini/><span><strong>{b.title}</strong><small>{b.author} · {b.id.startsWith("custom-")?"Your book":"Alveary"}</small></span></button>)}</div>}
      {bookQuery.trim().length>=2&&<button type="button" className="custom-add-option" onClick={()=>{setCreateNew(true);setExistingId("");setDraft(d=>({...d,title:d.title||bookQuery}));}}>+ Create a custom book</button>}</>:<div className="custom-book-summary"><span><strong>{existing?.title??"New custom book"}</strong>{existing?.author&&<small>{existing.author}</small>}</span><button type="button" onClick={()=>{setExistingId("");setCreateNew(false);}}>Edit selection</button></div>}
      {library&&(existing||createNew)&&<label>Collection status<select value={libraryStatus} onChange={e=>setLibraryStatus(e.target.value as typeof libraryStatus)}><option value="owned">Owned</option><option value="borrowed">Borrowed</option><option value="wish">Wish List</option></select></label>}
      {school&&<><div className="bk-acquisition-field"><span>Book status</span><BookAcquisitionChoices value={acquisition} onChange={setAcquisition}/></div><label>Terms (optional)</label><div className="custom-grade-options">{[1,2,3].map(t=><button type="button" key={t} aria-pressed={terms.includes(t)} onClick={()=>setTerms(v=>v.includes(t)?v.filter(x=>x!==t):[...v,t])}>Term {t}</button>)}</div></>}
      </>}
    </>}
    {(definition||detailsOpen&&createNew)&&<>    <label>Book title *<input autoFocus maxLength={300} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
    <label>Author<input maxLength={300} value={draft.author??""} onChange={e=>setDraft({...draft,author:e.target.value})}/></label>
    <label>ISBN (optional)<input maxLength={80} value={draft.isbn??""} onChange={e=>setDraft({...draft,isbn:e.target.value})}/></label>
    <details><summary>Notes</summary><label><span className="sr-only">Notes</span><textarea rows={3} maxLength={20000} value={draft.notes??""} onChange={e=>setDraft({...draft,notes:e.target.value})}/></label></details>
    <details open={draft.links?.length?true:undefined}><summary>Resource links {Boolean(draft.links?.length)&&<small> · {draft.links?.length}</small>}</summary>
      <p className="custom-course-note">Optional publisher, purchase or digital resource links.</p>
      {(draft.links??[]).map((link,i)=><div key={i} className="custom-book-link">
        <label>Link label<input maxLength={100} placeholder="Publisher, purchase option…" value={link.label} onChange={e=>setDraft(d=>({...d,links:(d.links??[]).map((l,j)=>j===i?{...l,label:e.target.value}:l)}))}/></label>
        <label>Web address<input type="url" maxLength={2048} placeholder="https://" value={link.url} onChange={e=>setDraft(d=>({...d,links:(d.links??[]).map((l,j)=>j===i?{...l,url:e.target.value}:l)}))}/></label>
        <button type="button" onClick={()=>setDraft(d=>({...d,links:(d.links??[]).filter((_,j)=>j!==i)}))}>Remove link</button>
      </div>)}
      <button type="button" className="custom-add-option" disabled={(draft.links?.length??0)>=10} onClick={()=>setDraft(d=>({...d,links:[...(d.links??[]),{label:"",url:""}]}))}>+ Add link</button>
      {!linksValid&&<p className="custom-course-note" role="status">Each link needs a label and a valid http or https address.</p>}
    </details>
{duplicate&&<p role="alert">This book already exists: {duplicate.title}. Select the existing book instead.</p>}</>}
    {definition&&<div className="custom-book-delete"><button type="button" disabled={connectionBusy} onClick={()=>setConfirmDelete(v=>!v)}><Trash2 size={14}/> Delete custom book</button>{confirmDelete&&<div role="alert"><p>Permanently delete {definition.title} from your workspace? This removes {existingUses.length} course connection(s), any library entry, book decisions, preparation and budget records for this year. Original recommendations replaced by this book will return. This cannot be undone.</p><button type="button" disabled={connectionBusy} onClick={()=>setConfirmDelete(false)}>Keep book</button><button type="button" disabled={connectionBusy} onClick={()=>void deleteBook()}>Delete permanently</button></div>}</div>}
    {definition&&<details open={manage} onToggle={e=>setManage(e.currentTarget.open)}><summary>Course connections &amp; Family Library</summary>
      <div className="custom-book-picker">
      {existingUses.map(u=>{const o=options.find(o=>o.courseChoiceId===u.courseChoiceId&&o.topicId===u.topicId);return <div key={u.id} className="custom-book-picker-course"><strong>{o?o.parent+(o.label!==o.parent?" › "+o.label:""):(catalog.get(u.courseId)?.title??plan.customCourses.find(c=>"custom:"+c.id===u.courseId)?.title??"Saved course")+(u.topicId?" › "+(catalog.get(u.topicId)?.title??"Topic"):"")}</strong>
      {u.replacesResourceId?<small>Substitution connection</small>:<><div className="custom-grade-options">{[1,2,3].map(t=><button key={t} type="button" disabled={connectionBusy||!o} aria-pressed={u.terms.includes(t)} onClick={()=>void changeConnection({action:"connect_book",resourceId:definition.id,courseChoiceId:u.courseChoiceId,topicId:u.topicId,terms:u.terms.includes(t)?u.terms.filter(n=>n!==t):[...u.terms,t]})}>Term {t}</button>)}</div><button type="button" disabled={connectionBusy} onClick={()=>{if(window.confirm("Remove this course connection? The book and its preparation history will be retained."))void changeConnection({action:"disconnect_book",resourceId:definition.id,courseChoiceId:u.courseChoiceId,topicId:u.topicId});}}>Remove connection</button></>}</div>})}
      <label>Add another course or topic<input type="search" placeholder="Search courses, topics or students" value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <div className="custom-book-picker-list" role="group" aria-label="Additional course connections">{subjects.map(subject=><section key={subject}><h3>{subject}</h3>{visible.filter(o=>o.subject===subject&&!existingUses.some(u=>u.courseChoiceId===o.courseChoiceId&&u.topicId===o.topicId)).map(o=><button type="button" key={o.key} aria-pressed={destination===o.key} onClick={()=>setDestination(o.key)}>{o.parent}{o.label!==o.parent?" › "+o.label:""} · {o.students}</button>)}</section>)}</div>
      <div className="custom-grade-options">{[1,2,3].map(t=><button type="button" key={t} aria-pressed={terms.includes(t)} onClick={()=>setTerms(v=>v.includes(t)?v.filter(x=>x!==t):[...v,t])}>Term {t}</button>)}</div>
      <button type="button" disabled={connectionBusy||!selected||existingUses.some(u=>u.courseChoiceId===selected.courseChoiceId&&u.topicId===selected.topicId)} onClick={()=>{if(selected)void changeConnection({action:"connect_book",resourceId:definition.id,courseChoiceId:selected.courseChoiceId,topicId:selected.topicId,terms});}}>Add connection</button>
      <div className="custom-student-selection"><label><input type="checkbox" disabled={connectionBusy} checked={Boolean(plan.privateBooks?.library.includes(definition.id))} onChange={e=>void changeConnection({action:e.target.checked?"library_add_book":"library_remove_book",resourceId:definition.id})}/> Family Library</label></div>
      <p className="custom-course-note">Connection and library changes save separately from book details.</p>{connectionError&&<p role="alert" className="custom-course-error">{connectionError}</p>}</div></details>}
    {!definition&&connectionError&&<p role="alert">{connectionError}</p>}
   </fieldset>}
  </div>
  {discard?<div className="custom-discard-confirm"><strong>Close this draft?</strong><p>Unsaved changes will be discarded.</p><div><button type="button" onClick={()=>setDiscard(false)}>Keep editing</button><button type="button" onClick={onClose}>Close draft</button></div></div>:<footer><button type="button" onClick={dismiss}>Cancel</button><button className="custom-primary" type="button" disabled={addingCourse||!valid||connectionBusy} onClick={()=>void save()}>Save Book</button></footer>}
 </dialog>;
}
