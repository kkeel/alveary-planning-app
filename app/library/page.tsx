"use client";
import {Fragment,useMemo,useState} from "react";
import {BookOpen,Library,List,Search,X,Pencil,ExternalLink,Heart,Trash2} from "lucide-react";
import {useDemoPlan,type LibraryStatus} from "../components/DemoPlanContext";
import {useCustomBookEditor,AddBookIcon} from "../books/CustomBookEditor";
import BookStatusEditor from "../books/BookStatusEditor";
import {useMemberResources} from "../books/MemberResourceProvider";
import ResourceCover from "../books/ResourceCover";
import {BookPreparationLines} from "../books/BookPreparationEditor";
import type {PreparationCommand} from "../books/book-preparation.mjs";
import {useCurriculum} from "../components/CurriculumProvider";
import {buildBookCourseGroups,bookContextsFromGroups} from "../books/book-course-groups.mjs";
import {sharedBookConnections} from "../books/book-student-groups.mjs";
import {subjectColor} from "../courses/legacy-subject-colors.mjs";
import "../books/book-planning.css";
import "../courses/course-explorer.css";
import "./library.css";

type GroupMode="all"|"subject"|"student";
type LibraryBook={id:string;title:string;author:string|null;isbn:string|null;notes:string|null;links:{label:string;url:string}[];subjects:string[];students:string[];custom:boolean;status:LibraryStatus};
const statusLabels:Record<LibraryStatus,string>={owned:"Owned",borrowed:"Borrowed",wish:"Wish List"};
export default function LibraryPage(){
 const {courses:curriculum,books:catalog}=useCurriculum();
 const published=new Map(catalog.resources.map(r=>[r.id,r]));
const byCourse=new Map(curriculum.courses.map(c=>[c.id,c]));

 const plan=useDemoPlan(),editor=useCustomBookEditor();
 const protectedResources=useMemberResources();
 const [view,setView]=useState<"shelf"|"list">("shelf"),[group,setGroup]=useState<GroupMode>("subject"),[query,setQuery]=useState(""),[selected,setSelected]=useState<string|null>(null);
 const [removing,setRemoving]=useState(false);
 const [filter,setFilter]=useState<"all"|LibraryStatus>("all"),[error,setError]=useState("");
 const books=useMemo(()=>{
  if(!plan.privateBooks)return [];
  const connections=buildBookCourseGroups(catalog,curriculum,{scope:"school",savedCourses:plan.courses,students:plan.students,privateBooks:plan.privateBooks,customCourses:plan.customCourses,bookDecisions:plan.bookDecisions});
  const contexts=bookContextsFromGroups(connections),sharing=sharedBookConnections(connections,plan.courses,plan.students);
  const definitions=new Map(plan.privateBooks.definitions.map(d=>[d.id,d]));
  const result:LibraryBook[]=[];
  for(const id of new Set(plan.privateBooks.library)){
   const custom=definitions.get(id),resource=custom??published.get(id);
   if(!resource)continue;
   const subjects=[...new Set((contexts.get(id)??[]).map(c=>byCourse.get(c.courseId)?.subject??plan.customCourses.find(d=>"custom:"+d.id===c.courseId)?.subject).filter((s):s is string=>Boolean(s)))].sort();
   result.push({id,title:resource.title,author:resource.author??null,isbn:resource.isbn??null,notes:custom?.notes??null,links:custom?.links??(published.get(id)?.memberOnly?[]:published.get(id)?.links??[]),subjects,students:sharing.get(id)?.students.map(s=>s.id)??[],custom:Boolean(custom),status:plan.privateBooks.libraryStatuses?.find(s=>s.resourceId===id)?.status??"wish"});
  }
  return result.sort((a,b)=>a.title.localeCompare(b.title));
 },[plan.privateBooks,plan.courses,plan.students,plan.customCourses,plan.bookDecisions]);
 const filtered=books.filter(b=>(filter==="all"||b.status===filter)&&[b.title,b.author,b.isbn].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 const groups=new Map<string,LibraryBook[]>();
 for(const b of filtered){
  const keys=group==="subject"?(b.subjects.length?b.subjects:["General"]):group==="student"?(b.students.length?b.students:["General"]):["All books"];
  for(const k of keys){const rows=groups.get(k)??[];rows.push(b);groups.set(k,rows);}
 }
 const active=books.find(b=>b.id===selected);
 async function changeStatus(id:string,status:LibraryStatus){setError("");try{if(!await plan.savePrivateBook({action:"set_library_status",resourceId:id,status}))setError("Status was not saved. Please try again.");}catch{setError("Status was not saved. Please try again.");}}
 async function removeLibraryBook(book:LibraryBook){if(removing||!window.confirm("Remove "+book.title+" from My Library? School connections and preparation records will be kept."))return;setRemoving(true);setError("");try{if(await plan.savePrivateBook({action:"library_remove_book",resourceId:book.id}))setSelected(null);else setError("Removal was not confirmed. Please try again.");}catch{setError("Removal was not confirmed. Please try again.");}finally{setRemoving(false);}}
 function renderDetail(book:LibraryBook){const details=book.custom?undefined:protectedResources.get(book.id);const links=[...new Map([...book.links,...(details?.links??[])].map(l=>[l.url,l])).values()];return <section className="library-detail bk-book-row" aria-label="Selected library book"><div className="library-detail-heading"><ResourceCover book={book} subject={book.subjects[0]}/><div className="bk-book-heading-text"><span className="bk-book-title-line"><strong>{book.title}</strong></span>{(book.author||book.isbn)&&<span className="bk-book-byline">{book.author?"by "+book.author:""}{book.author&&book.isbn?" · ":""}{book.isbn?"ISBN/ASIN: "+book.isbn:""}</span>}</div><div className="library-detail-actions"><BookStatusEditor title={book.title} status="unreviewed" onChange={()=>{}} eligible={false} libraryOnly defaultArea="library" libraryStatus={book.status} onLibraryChange={value=>void changeStatus(book.id,value)}/><button type="button" className="planning-icon-control pd-row-tool pd-mini-info-action library-detail-close" aria-label="Close book details" onClick={()=>setSelected(null)}><X size={15}/></button></div></div>{error&&<p role="alert">{error}</p>}{book.notes&&<p>{book.notes}</p>}{(details?.discount||details?.discountCode)&&<div className="bk-book-guidance-line bk-book-discount">{details.discount&&<span>{details.discount}</span>}{details.discountCode&&<span><strong>Code:</strong> {details.discountCode}</span>}</div>}{links.length>0&&<div className="bk-book-links">{links.map((l,i)=><a key={i} href={l.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={12}/>{l.label}</a>)}</div>}{plan.bookPreparation&&<section className="library-acquisition"><BookPreparationLines record={plan.bookPreparation.find(r=>r.resourceId===book.id)} title={book.title} onChange={(command:PreparationCommand)=>plan.setBookPreparation(book.id,command)} onAdd={()=>plan.setBookPreparation(book.id,{action:"add_smart",formatId:crypto.randomUUID(),format:"physical",method:book.status==="owned"?"have":book.status==="borrowed"?"borrow":"purchase"})} showCosts/></section>}<button type="button" disabled={removing} onClick={()=>void removeLibraryBook(book)} className="planning-icon-control pd-row-tool pd-mini-info-action"><Trash2 size={14}/> Remove from My Library</button>{book.custom&&editor.available&&<button type="button" onClick={()=>editor.open(book.id)} className="planning-icon-control pd-row-tool pd-mini-info-action" title="Edit book & connections"><Pencil size={14}/> Edit book &amp; connections</button>}</section>;}
 if(!plan.ready||!plan.privateBooks)return <section className="bk-notice"><h1>My Library</h1><p>Your private library is not available yet.</p></section>;
 return <section className="library-page">
 <header className="cx-heading bk-list-heading"><h1>My Library</h1><p className="cx-lead">Books for your family, your school and future years.</p></header>
 <div className="cx-toolbar-sticky bk-list-toolbar"><div className="cx-toolbar library-toolbar">
 {editor.available&&<button type="button" className="cx-print" title="Add Book" aria-label="Add Book" onClick={()=>editor.open(undefined,"library")}><AddBookIcon/></button>}
 <div className="cx-mode-switch" aria-label="Library display"><button type="button" className={view==="shelf"?"is-current":""} aria-pressed={view==="shelf"} onClick={()=>setView("shelf")}><Library size={16}/>Shelf</button><button type="button" className={view==="list"?"is-current":""} aria-pressed={view==="list"} onClick={()=>setView("list")}><List size={16}/>List</button></div>
 <label className="cx-search"><Search size={16}/><input type="search" placeholder="Find a book" aria-label="Find a library book" value={query} onChange={e=>setQuery(e.target.value)}/></label>
 <label><span className="sr-only">Organize books</span><select className="cx-subject-select" value={group} onChange={e=>setGroup(e.target.value as GroupMode)}><option value="subject">By subject</option><option value="student">By student</option><option value="all">All books</option></select></label>
 <label><span className="sr-only">Collection status</span><select className="cx-subject-select" value={filter} onChange={e=>setFilter(e.target.value as "all"|LibraryStatus)}><option value="all">All books</option>{Object.entries(statusLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
 </div></div>
 <div className={"library-content"+(active&&view==="shelf"?" has-detail":"")}>
 {!filtered.length?<div className="library-empty"><BookOpen size={30} strokeWidth={1.2}/><h2>{query||filter!=="all"?"No matching books":"Your library awaits"}</h2><p>{query||filter!=="all"?"Try a different search or collection filter.":"Books saved to your family library will appear here."}</p></div>:<div className={"library-groups "+(view==="shelf"?"is-shelf":"is-list")}>
 {[...groups.entries()].sort(([a],[b])=>a==="General"?1:b==="General"?-1:a.localeCompare(b)).map(([key,rows])=><section className="library-group" key={key}><header>{group==="subject"&&key!=="General"&&<span className="library-dot" style={{backgroundColor:subjectColor(key)}}/>}<h2>{group==="student"?(plan.students.find(s=>s.id===key)?.displayName??key):key}</h2><small>{rows.length} {rows.length===1?"book":"books"}</small></header>
 <div className="library-books">{rows.map(b=><Fragment key={b.id}><button type="button" className="library-book" aria-expanded={selected===b.id} onClick={()=>setSelected(selected===b.id?null:b.id)} aria-label={"View "+b.title+", "+statusLabels[b.status]}><span className="library-cover-status-wrap"><ResourceCover book={b} subject={b.subjects[0]} shelf={view==="shelf"}/>{b.status!=="owned"&&<span className="library-cover-status" data-book-status={b.status==="wish"?"need":"borrow"} title={statusLabels[b.status]}>{b.status==="wish"?<Heart size={13} aria-hidden="true"/>:<Library size={13} aria-hidden="true"/>}<span className="sr-only">{statusLabels[b.status]}</span></span>}</span><span className="library-book-label"><strong>{b.title}</strong>{b.author&&<small>{b.author}</small>}<small>{statusLabels[b.status]}</small></span></button>{view==="list"&&selected===b.id&&renderDetail(b)}</Fragment>)}</div></section>)}
 </div>}
 {active&&view==="shelf"&&<aside className="library-side-detail">{renderDetail(active)}</aside>}
 </div>
 </section>;
}
