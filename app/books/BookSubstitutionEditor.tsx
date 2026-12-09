"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {X,Replace} from "lucide-react";
import {useDemoPlan} from "../components/DemoPlanContext";
import {buildBookCourseGroups,bookContextsFromGroups} from "./book-course-groups.mjs";
import catalog from "./catalog-resources-preview.json";
import curriculum from "../courses/catalog-preview.json";
import type {ResourceBook} from "./book-relationships.mjs";
import {smartPreparationDefault} from "./book-smart-preparation.mjs";
import BookAcquisitionChoices from "./BookAcquisitionChoices";
import ResourceCover from "./ResourceCover";
export type SubstitutionTarget={resourceId:string;courseId?:string;topicId?:string|null};
export default function BookSubstitutionEditor({target,onClose}:{target:SubstitutionTarget;onClose:()=>void}){
 const plan=useDemoPlan(),dialog=useRef<HTMLDialogElement>(null);
 const [creating,setCreating]=useState(false);
 const [draft,setDraft]=useState({title:"",author:"",isbn:"",notes:""});
 const [requestId]=useState(()=>crypto.randomUUID());
 const [acquisition,setAcquisition]=useState<"need"|"have"|"borrow"|"use">("use");
 const [query,setQuery]=useState(""),[selected,setSelected]=useState(""),[saving,setSaving]=useState(false),[error,setError]=useState("");
 useEffect(()=>{const el=dialog.current;el?.showModal();return()=>el?.close();},[]);
 const resources=useMemo(()=>[...catalog.resources,...(plan.privateBooks?.definitions??[])],[plan.privateBooks?.definitions]);
 const contexts=useMemo(()=>bookContextsFromGroups(buildBookCourseGroups(catalog,curriculum,{scope:"school",savedCourses:plan.courses,students:plan.students,privateBooks:plan.privateBooks,customCourses:plan.customCourses,bookDecisions:plan.bookDecisions})),[plan.courses,plan.students,plan.privateBooks,plan.customCourses,plan.bookDecisions]);
 const forward=Boolean(target.courseId);
 const originals=[...contexts.values()].flat().filter(c=>!c.courseId.startsWith("custom:")&&c.book.uses.some(u=>!u.privateUse)&&c.book.id!==target.resourceId&&!c.book.replacedBy?.length);
 const rows=forward?resources.filter(b=>b.id!==target.resourceId).map(b=>({key:b.id,book:b,path:plan.privateBooks?.library.includes(b.id)?"My Library":b.id.startsWith("custom-")?"Custom book":"Alveary",courseId:target.courseId!,topicId:target.topicId??null})):originals.map(c=>({key:JSON.stringify([c.courseId,c.topicId,c.book.id]),book:c.book,path:c.path,courseId:c.courseId,topicId:c.topicId}));
 const visible=rows.filter(r=>[r.book.title,r.book.author,r.book.isbn,r.path].join(" ").toLowerCase().includes(query.trim().toLowerCase())).slice(0,60);
 const chosen=rows.find(r=>r.key===selected),source=resources.find(r=>r.id===target.resourceId);
 async function save(){if((!chosen&&!creating)||saving)return;const courseId=creating?target.courseId!:chosen!.courseId,topicId=creating?target.topicId??null:chosen!.topicId;const choice=plan.privateBooks?.courseChoices.find(c=>c.courseId===courseId);if(!choice){setError("The course connection is no longer available.");return;}setSaving(true);setError("");try{const definition={title:draft.title.trim(),author:draft.author.trim()||null,isbn:draft.isbn.trim()||null,notes:draft.notes.trim()||null,links:[]};const ok=await plan.savePrivateBook(creating?{action:"create_custom_substitution",requestId,definition,courseChoiceId:choice.courseChoiceId,topicId,originalId:target.resourceId}:{action:"substitute_book",courseChoiceId:choice.courseChoiceId,topicId,originalId:forward?target.resourceId:chosen!.book.id,replacementId:forward?chosen!.book.id:target.resourceId});if(ok){const replacementId=creating?"custom-"+requestId:forward?chosen!.book.id:target.resourceId;const replacement=creating?{...definition,id:replacementId}:resources.find(r=>r.id===replacementId);if(acquisition!=="use"){plan.setBookDecision(courseId,topicId,replacementId,acquisition);if(replacement&&plan.bookPreparation){const initial=smartPreparationDefault({...replacement,type:"type" in replacement?replacement.type:null,rationale:"rationale" in replacement?replacement.rationale:null,memberOnly:"memberOnly" in replacement?replacement.memberOnly:false,links:replacement.links??[],uses:[]} as ResourceBook,acquisition);if(initial)plan.setBookPreparation(replacementId,{action:"ensure_smart",formatId:crypto.randomUUID(),...initial});}}onClose();}else setError("The substitution was not saved. Please review the selection and try again.");}catch{setError("The substitution was not saved. Please try again.");}finally{setSaving(false);}}
 return <dialog ref={dialog} className="custom-course-editor custom-book-editor" aria-labelledby="substitution-heading" onCancel={e=>{e.preventDefault();if(!saving)onClose();}}>
 <header><h2 id="substitution-heading"><Replace size={18}/> {forward?"Choose a substitute":"Choose a book to replace"}</h2><button type="button" aria-label="Close" disabled={saving} onClick={onClose}><X size={17}/></button></header>
 <div className="custom-course-body"><div className="custom-book-summary"><ResourceCover book={source??{id:target.resourceId,title:"Book",author:null}} mini/><span><small>{forward?"Original recommendation":"Replacement book"}</small><strong>{source?.title??"Book"}</strong></span></div>
 {!creating&&<><label>{forward?"Find a replacement":"Find a recommended book in My Plan"}<input autoFocus type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search title, author, ISBN or course"/></label>
 <div className="custom-book-picker-list custom-book-search-results">{visible.map(r=><button type="button" key={r.key} aria-pressed={selected===r.key} disabled={saving} onClick={()=>setSelected(r.key)}><ResourceCover book={r.book} mini/><span><strong>{r.book.title}</strong><small>{r.book.author} · {r.path}</small></span></button>)}{!visible.length&&<p className="custom-course-note">No matching books.</p>}</div>{forward&&<button type="button" className="custom-add-option" onClick={()=>{setCreating(true);setSelected("");setDraft(d=>({...d,title:query}));}}>+ Create a custom replacement book</button>}</>}
 {creating&&<><button type="button" className="custom-add-option" onClick={()=>setCreating(false)}>← Find an existing book</button><label>Book title *<input required maxLength={300} value={draft.title} onChange={e=>setDraft(d=>({...d,title:e.target.value}))}/></label><label>Author<input maxLength={300} value={draft.author} onChange={e=>setDraft(d=>({...d,author:e.target.value}))}/></label><label>ISBN (optional)<input maxLength={80} value={draft.isbn} onChange={e=>setDraft(d=>({...d,isbn:e.target.value}))}/></label><label>Notes (optional)<textarea maxLength={20000} rows={3} value={draft.notes} onChange={e=>setDraft(d=>({...d,notes:e.target.value}))}/></label></>}
 {(chosen||creating)&&<><p className="custom-course-note">The replacement inherits the original course, students and terms.</p><div className="bk-acquisition-field"><span>Replacement book status</span><BookAcquisitionChoices value={acquisition} onChange={setAcquisition} disabled={saving}/></div></>}{error&&<p role="alert" className="custom-course-error">{error}</p>}</div>
 <footer><button type="button" disabled={saving} onClick={onClose}>Cancel</button><button type="button" className="custom-primary" disabled={saving||(creating?!draft.title.trim():!chosen)} onClick={()=>void save()}>{saving?"Saving…":"Save substitution"}</button></footer></dialog>;
}
