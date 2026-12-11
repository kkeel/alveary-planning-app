"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, LibraryBig, BookOpen, DollarSign, ListChecks, ChevronDown, List, NotebookPen, Search, SlidersHorizontal, X } from "lucide-react";
import {useCurriculum} from "../components/CurriculumProvider";
import { buildBookCourseGroups } from "./book-course-groups.mjs";
import {useCustomBookEditor,AddBookIcon} from "./CustomBookEditor";
import BookPersonalFilter from "./BookPersonalFilter";
import {effectiveBookFilters,filterPersonalBookGroups,personalFilterCount,emptyBookFilters} from "./book-personal-filters.mjs";
import BookTermPicker from "./BookTermPicker";
import {bookTermLabel,type BookTerm} from "./book-term-filter.mjs";
import BookCourseHierarchy from "./BookCourseHierarchy";
import PlanningDesk from "../components/PlanningDesk";
import { usePlanningDesk } from "../components/PlanningDeskContext";
import { usePlannerAuth } from "../components/PlannerAuthProvider";
import { useDemoPlan } from "../components/DemoPlanContext";
import DetailViewSwitch from "../components/DetailViewSwitch";
import { curriculumSubjects } from "../courses/curriculum-order.mjs";
import { useListPosition } from "../components/useListPosition";
import "../courses/course-explorer.css";
import "./book-planning.css";

function BookListContent() {
  const {courses,books:resources}=useCurriculum();
const coursesById = new Map(courses.courses.map(c => [c.id,c]));
const coursesByEdition = new Map(courses.courses.map(c => [c.editionId,c]));
const linkedTopics = new Map<string, (typeof courses.courses)[number][]>();
for (const link of courses.topicLinks) {
  const topic = coursesByEdition.get(link.childEditionId);
  if (!topic) continue;
  const siblings = linkedTopics.get(link.parentEditionId) ?? [];
  if (!siblings.some(candidate => candidate.id === topic.id)) siblings.push(topic);
  linkedTopics.set(link.parentEditionId,siblings);
}
const courseSubjects = curriculumSubjects(courses.courses.filter(c=>c.type!=="Topic"));

  const desk = usePlanningDesk();
  const plan = useDemoPlan();
  const {status} = usePlannerAuth();
  const signedIn = status === "signed-in";
  const params = useSearchParams();
  const router = useRouter();
  const query=desk.bookSearch;
  const setQuery=desk.setBookSearch;
  const bookEditor=useCustomBookEditor();
  const [gradesOpen,setGradesOpen] = useState(false);
  const [mobileFiltersOpen,setMobileFiltersOpen] = useState(false);
  const [detailRevision,setDetailRevision] = useState(0);
  const gradeButtonRef=useRef<HTMLButtonElement>(null);
  const gradePanelRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if (!gradesOpen) return;
    function closeOutside(event:PointerEvent) {
      const target=event.target;
      if (target instanceof Node && !gradeButtonRef.current?.contains(target) &&
          !gradePanelRef.current?.contains(target)) setGradesOpen(false);
    }
    function closeEscape(event:KeyboardEvent) {
      if (event.key==="Escape") { setGradesOpen(false); gradeButtonRef.current?.focus(); }
    }
    document.addEventListener("pointerdown",closeOutside);
    document.addEventListener("keydown",closeEscape);
    return ()=>{
      document.removeEventListener("pointerdown",closeOutside);
      document.removeEventListener("keydown",closeEscape);
    };
  },[gradesOpen]);
  const subject=desk.subjectFilter;
  const setSubject=desk.setSubjectFilter;
  const [term,setTerm] = useState<BookTerm>("all");
  // Public Explore starts with the complete book details regardless of any
  // member preference previously stored in this browser.
  const [publicDensity,setPublicDensity] = useState<"compact"|"topics"|"detailed">("detailed");
  const mode = signedIn ? desk.bookMode : "browse";
  const requestedId = params.get("course");
  const requestedTopicId = params.get("topic");
  const lastFocus=useRef<string|null>(null);
  const scopeDestinationRef=useRef<HTMLButtonElement>(null);
  const [showStickyScope,setShowStickyScope]=useState(false);
  useEffect(()=>{
    const button=scopeDestinationRef.current;
    setShowStickyScope(false);
    if(!button||!signedIn||mode!=="browse"||requestedId)return;
    // The fixed breadcrumb bar can cover the heading before it leaves the viewport.
    // Compare its actual lower edge instead of a hard-coded scroll offset.
    const topbar=document.querySelector<HTMLElement>(".shell-topbar");
    let frame=0;
    const measure=()=>{
      frame=0;
      const top=Math.max(0,topbar?.getBoundingClientRect().bottom??0);
      setShowStickyScope(button.getBoundingClientRect().bottom<=top);
    };
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure);};
    measure();
    window.addEventListener("scroll",schedule,true);
    window.addEventListener("resize",schedule);
    const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(schedule):null;
    observer?.observe(button);
    if(topbar)observer?.observe(topbar);
    return()=>{
      window.removeEventListener("scroll",schedule,true);
      window.removeEventListener("resize",schedule);
      observer?.disconnect();
      if(frame)cancelAnimationFrame(frame);
    };
  },[signedIn,mode,requestedId,desk.bookScope]);

  useEffect(() => {
    const key=requestedId ? requestedId+":"+(requestedTopicId??"") : null;
    if(key && lastFocus.current!==key && signedIn) {
      lastFocus.current=key;
      desk.setBookMode("browse");
    }
    if(!key)lastFocus.current=null;
  },[requestedId,requestedTopicId,signedIn,desk]);

  const requested=requestedId ? coursesById.get(requestedId) : undefined;
  const parent=requested && requested.type!=="Topic" ? requested : undefined;
  const topicOnly=requested && requested.type==="Topic" ? requested : undefined;
  const childTopics=parent ? (linkedTopics.get(parent.editionId)??[]) : [];
  const validTopic=requestedTopicId && childTopics.some(t=>t.id===requestedTopicId)
    ? childTopics.find(t=>t.id===requestedTopicId) : undefined;
  const focusError=Boolean((requestedId&&!requested)||(requestedTopicId&&!validTopic));
  const focus=focusError ? undefined : validTopic??parent??topicOnly;
  const signedInScope = signedIn && desk.bookScope==="school" ? "school" : "all";
  const plannedCount=plan.courses.filter(choice=>choice.stage==="planned").length;
  // Browsing the catalog is an explicit request for every book, not just
  // the current filtered selection. Remember the prior filters for a return
  // to My Books during this visit; do not alter curriculum selections.
  const myBooksFilters=useRef<{
    grades:number[]; country:typeof desk.country; subject:string;
    query:string; term:typeof term;
  }|null>(null);
  function browseBookList() {
    myBooksFilters.current={grades:[...desk.grades],country:desk.country,subject,query,term};
    desk.setGrades([]);
    desk.setCountry("all");
    setSubject("");
    setQuery("");
    setTerm("all");
    setGradesOpen(false);
    desk.setBookScope("all");
  }
  function returnToMyBooks() {
    const previous=myBooksFilters.current;
    if(previous) {
      desk.setGrades(previous.grades);
      desk.setCountry(previous.country);
      setSubject(previous.subject);
      setQuery(previous.query);
      setTerm(previous.term);
      myBooksFilters.current=null;
    }
    setGradesOpen(false);
    desk.setBookScope("school");
  }


  // One course/topic-first view, filtering each assignment in its exact
  // edition context so that shared books and Choose One groups stay clear.
  const baseGrouped=useMemo(()=>buildBookCourseGroups(resources,courses,{
    scope:requestedId?"all":signedInScope,
    savedCourses:plan.courses,
    students:plan.students,bookDecisions:plan.bookDecisions,
    privateBooks:signedIn?plan.privateBooks:undefined,customCourses:signedIn?plan.customCourses:[],
    subject:requestedId?"":subject,grades:desk.grades,country:desk.country,query,term,
    focusCourseId:focusError?"unknown-course-focus":requestedId,
    focusTopicId:validTopic?.id??null,
  }),[signedIn,signedInScope,plan.courses,plan.students,plan.bookDecisions,plan.privateBooks,plan.customCourses,subject,desk.grades,
    desk.country,query,term,requestedId,validTopic?.id,focusError]);
  const personalEnabled=signedIn&&signedInScope==="school"&&!requestedId&&Boolean(plan.bookDecisions);
  const personalFilters=effectiveBookFilters(desk.bookListFilters,plan.students,false,Boolean(plan.bookPreparation));
  const grouped=personalEnabled?filterPersonalBookGroups(baseGrouped,personalFilters,plan.courses,plan.bookDecisions,plan.bookPreparation):baseGrouped;
  const density=signedIn ? desk.bookDetails : publicDensity;
  const captureListPosition=useListPosition(detailRevision,".bk-list-toolbar");
  const changeDensity=(next:typeof density)=>{
    captureListPosition();
    setDetailRevision(value=>value+1);
    if (signedIn) desk.setBookDetails(next);
    else setPublicDensity(next);
  };
  const hasCourseFilters=desk.grades.length>0||desk.country!=="all";
  const gradeSummary=desk.grades.length===0?"All grades":
    desk.grades.length===1?"Grade "+desk.grades[0]:"Grades "+desk.grades.join(", ");
  const countrySummary=desk.country==="all"?"":desk.country==="us"?"U.S.":"Canada";

  return <div className={"bk-page"+(mode==="plan"?" is-book-planning":"")}>
    <header className="cx-heading bk-list-heading">
      <div className="bk-list-heading-top">
        <div className="bk-heading-content">
          <div className="bk-heading-title-row">
          <div className="bk-heading-copy">
            <h1>{signedIn && mode==="plan" ? "Planning Desk" :
              requestedId ? "Course Books" :
              signedIn ? signedInScope==="school" ? "My Books" : "Book List" :
              "Explore Books"}</h1>


          <p className="cx-lead">{mode==="plan" ? "Organize your school books and budget in one place." :
            signedIn && !requestedId ? signedInScope==="school" ? "Books for the courses in your school plan." : "Explore all the books and resources used in Alveary." :
            signedIn ? "Explore and prepare the books for your school year." :
            "Browse the books and resources used in Alveary."}</p>

          </div>
            {signedIn && mode==="browse" && !requestedId && <button type="button" className="bk-scope-destination" ref={scopeDestinationRef}
              onClick={signedInScope==="school"?browseBookList:returnToMyBooks}>
              {signedInScope==="school"?<LibraryBig size={16} aria-hidden="true"/>:<BookOpen size={16} aria-hidden="true"/>}
              {signedInScope==="school" ? "View Full Book List" : "Return to My Books"}
              <ArrowRight size={15} aria-hidden="true"/>
            </button>}
          </div>
        </div>
      </div>
    </header>
    <div className="cx-toolbar-sticky bk-list-toolbar" id="bk-page-toolbar">
      <div className="cx-toolbar" aria-label="Book List tools">
        {signedIn && <div className="cx-mode-switch" role="group" aria-label="Book views">
          <button type="button" className={mode==="browse"?"is-current":""}
            aria-pressed={mode==="browse"} onClick={()=>desk.setBookMode("browse")}><List size={14}/> List</button>
          <button type="button" className={mode==="plan"?"is-current":""}
            aria-pressed={mode==="plan"} onClick={()=>{setGradesOpen(false);desk.setBookMode("plan");}}><NotebookPen size={14}/> Planning</button>
        </div>}
        {mode==="plan"&&<div className="bp-focus-tabs" role="group" aria-label="Book overview selection">{([{key:"books",label:"Books overview",Icon:BookOpen},{key:"preparation",label:"Preparation",Icon:ListChecks},{key:"budget",label:"Budget",Icon:DollarSign}] as const).map(({key,label,Icon})=><button key={key} type="button" className={desk.bookTab===key?"is-active":""} aria-pressed={desk.bookTab===key} onClick={()=>desk.setBookTab(key)}><Icon size={15} aria-hidden="true"/>{label}</button>)}</div>}
        {signedIn&&mode==="plan"&&bookEditor.available&&<button type="button" className="cx-print" title="Add Custom Book" aria-label="Add Custom Book" onClick={()=>bookEditor.open()}><AddBookIcon/></button>}
        {mode==="browse" && <>
          <div className="bk-detail-scope-controls">
            <DetailViewSwitch label="Book List" value={density} onChange={changeDensity} resourceMode/>
            {signedIn && !requestedId && showStickyScope && <button type="button" className="bk-browse-switch" onClick={signedInScope==="school"?browseBookList:returnToMyBooks}>{signedInScope==="school"?"View Full Book List":"Return to My Books"}</button>}

          </div>
          <button type="button" className="cx-mobile-filter-toggle"
            aria-controls="bk-toolbar-filter-tools" aria-expanded={mobileFiltersOpen}
            onClick={()=>{setMobileFiltersOpen(value=>!value);setGradesOpen(false);}}>
            <SlidersHorizontal size={15}/> Filters <ChevronDown size={13} aria-hidden="true"/>
          </button>
          <div className={"cx-toolbar-tools"+(mobileFiltersOpen?" is-mobile-expanded":"")} id="bk-toolbar-filter-tools">
            {!requestedId && <>
              <button type="button" className={"cx-filter-control"+(hasCourseFilters?" has-value":"")}
                ref={gradeButtonRef} onClick={()=>setGradesOpen(value=>!value)}
                aria-expanded={gradesOpen} aria-controls="bk-grade-options">
                <SlidersHorizontal size={14}/> {gradeSummary}{countrySummary?" · "+countrySummary:""} <ChevronDown size={13}/>
              </button>
              <label className="sr-only" htmlFor="bk-subject-filter">Filter by subject</label>
              <select id="bk-subject-filter" className={"cx-subject-select"+(subject?" has-value":"")}
                value={subject} onChange={e=>setSubject(e.target.value)}>
                <option value="">All subjects</option>
                {courseSubjects.map(item=><option key={item} value={item}>{item}</option>)}
              </select>
            </>}
            {personalEnabled?<BookPersonalFilter value={personalFilters} onChange={desk.setBookListFilters} students={plan.students} preparationAvailable={Boolean(plan.bookPreparation)} term={term} onTermChange={setTerm}/>:<BookTermPicker value={term} onChange={setTerm}/>}
            {signedIn&&signedInScope==="school"&&!requestedId&&bookEditor.available&&<button type="button" className="cx-print" title="Add Custom Book" aria-label="Add Custom Book" onClick={()=>bookEditor.open()}><AddBookIcon/></button>}
          </div>
        </>}
      </div>
      {mode==="plan"&&<div id="bk-full-overview-slot"/>}
      {mode==="browse"&&<div className="cx-narrow-search"><Search size={15} aria-hidden="true"/><label className="sr-only" htmlFor="bk-narrow-search-input">Search Book List</label><input id="bk-narrow-search-input" type="search" placeholder="Search Book List" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button type="button" aria-label="Clear book search" onClick={()=>setQuery("")}><X size={14}/></button>}</div>}
      {mode==="browse" && <div className="cx-mobile-filter-summary" aria-label="Current book filters">
        {!requestedId && <><span>{gradeSummary}</span>{countrySummary && <span>{countrySummary}</span>}{subject && <span>{subject}</span>}</>}
        {term!=="all" && <span>{bookTermLabel(term)}</span>}{query && <span>Search active</span>}
      </div>}
      {mode==="browse" && !requestedId && gradesOpen && <div ref={gradePanelRef} className="cx-grade-panel" id="bk-grade-options">
        <div className="cx-grade-panel-heading">
          <span>Show books for</span>
          <button type="button" onClick={()=>{desk.setGrades([]);setGradesOpen(false);gradeButtonRef.current?.focus();}}>All grades</button>
        </div>
        <div className="cx-grade-choices">
          {Array.from({length:12},(_,i)=>i+1).map(grade=><label key={grade} className={desk.grades.includes(grade)?"is-checked":""}>
            <input type="checkbox" checked={desk.grades.includes(grade)}
              onChange={()=>desk.setGrades(current=>current.includes(grade)?current.filter(x=>x!==grade):[...current,grade].sort((a,b)=>a-b))}/>{grade}
          </label>)}
        </div>
        <p>Grade and country preferences are shared with the Course List.</p>
        <div className="cx-country-filter" role="group" aria-label="Filter books by country">
          <span className="cx-country-label">Country</span>
          <div className="cx-country-options">
            {([{id:"all",label:"All"},{id:"us",label:"U.S."},{id:"canada",label:"Canada"}] as const).map(option=>
              <button type="button" key={option.id} className={desk.country===option.id?"is-selected":""}
                aria-pressed={desk.country===option.id} onClick={()=>desk.setCountry(option.id)}>{option.label}</button>)}
          </div>
          <span className="cx-country-hint">Shared courses stay visible in both.</span>
        </div>
      </div>}
    </div>
    {mode==="plan" ? <PlanningDesk variant="full"/> : <>
      {requestedId && <section className="bk-focused" aria-label="Book List course focus">
        <div className="bk-focused-header">
          <h2>{focusError?"Course or topic focus unavailable":
            <>Viewing books for: {focus?.title}</>}</h2>
          <button type="button" onClick={()=>router.push("/books")}>Clear focus</button>
        </div>
        {focusError ? <p>The requested course/topic relationship wasn't found in this release.</p> : <>
          <p>{parent?.subject??topicOnly?.subject}
            {parent&&validTopic?<> · From {parent.title}</>:null}
            {parent?.gradeDisplay?<> · {parent.gradeDisplay}</>:null}</p>
          <p>Showing the selected edition's assigned resources
            {parent&&!validTopic?" and its included topic editions":""}.
            A single book may appear in more than one course.</p>
        </>}
        <Link href="/courses" onClick={()=>desk.setCourseMode("browse")}>
          <ArrowLeft size={13}/> Return to Course List
        </Link>
      </section>}

      {grouped.sections.length ?
        <BookCourseHierarchy
          key={[signedInScope,requestedId,validTopic?.id,query,term,subject,
            desk.grades.join(","),desk.country,density,detailRevision,signedIn].join("|")}
          grouped={grouped} density={density} courseByEdition={coursesByEdition}
          memberView={signedIn}
          openCourses={density!=="compact"}/>
        : <div className="bk-notice">
          <h2>{signedInScope==="school"&&plannedCount===0&&!requestedId ?
            "Start with your courses" : "No books match this view"}</h2>
          <p>{signedInScope==="school"&&plannedCount===0&&!requestedId ?
            "When you add courses to My Plan, their assigned resources will appear here automatically." :
            "Try a different course, term, personal filter or search. You can also clear your course focus."}</p>
          <div className="bk-empty-actions">
          {personalEnabled&&(term!=="all"||personalFilterCount(personalFilters)>0)&&<button className="bk-empty-primary" type="button" onClick={()=>{desk.setBookListFilters(emptyBookFilters());setTerm("all");}}>Clear personal filters</button>}
          {signedInScope==="school"&&!requestedId && <button type="button"
            onClick={browseBookList}>View Full Book List</button>}
          {requestedId && <button type="button" onClick={()=>router.push("/books")}>
            Clear course focus</button>}
          </div>
        </div>}
      <p className="bk-preview-footnote">
        2027–28 curriculum preview. Book recommendations are not confirmed purchases.
      </p>
    </>}
  </div>;
}

export default function BooksPage() {
  return <Suspense fallback={<div className="bk-page"><BookOpen size={22}/>
    <p>Opening Book List…</p></div>}>
    <BookListContent/>
  </Suspense>;
}
