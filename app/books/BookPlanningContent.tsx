"use client";

import { useEffect, useMemo, useState, useRef, type CSSProperties } from "react";
import Link from "next/link";
import { BookOpen, ChevronDown, ChevronRight, GraduationCap, PanelRightClose, PanelRightOpen, Wallet, UserRound, ShoppingCart, Library, Save, Printer, House, Globe, ListChecks } from "lucide-react";
import courses from "../courses/catalog-preview.json";
import resources from "./catalog-resources-preview.json";
import { buildBookCourseGroups, booksFromCourseGroups, bookContextsFromGroups } from "./book-course-groups.mjs";
import {preparationBookGroups} from "./book-preparation-groups.mjs";
import {statusColors,type ReadinessStatus} from "./book-preparation.mjs";
import {readinessIcons} from "./book-preparation-icons";
import {sharedBookConnections,studentBookGroups} from "./book-student-groups.mjs";
import { subjectColor } from "../courses/legacy-subject-colors.mjs";
import {confirmedBookGroups} from "./book-decisions.mjs";
import BookPersonalFilter from "./BookPersonalFilter";
import {effectiveBookFilters,filterPersonalBookGroups,personalFilterCount,emptyBookFilters} from "./book-personal-filters.mjs";
import BookTermPicker from "./BookTermPicker";
import {firstBookTerms,bookTermLabel} from "./book-term-filter.mjs";
import BookResourceRow from "./BookResourceRow";
import BookLedgerOverview from "./BookLedgerOverview";
import BookLedgerToolbar from "./BookLedgerToolbar";
import {ledgerOverviewItems,ledgerQuickMatch,filterLedgerGroups,type LedgerQuick} from "./book-ledger-overview.mjs";
import { useDemoPlan } from "../components/DemoPlanContext";
import { usePlanningDesk } from "../components/PlanningDeskContext";
import { usePlannerAuth } from "../components/PlannerAuthProvider";

const methodIcons:Record<string,typeof BookOpen>={purchase:ShoppingCart,borrow:Library,save:Save,print:Printer,have:House,free:Globe,unset:ListChecks};

const courseById = new Map(courses.courses.map(course => [course.id,course]));
const courseByEdition = new Map(courses.courses.map(course => [course.editionId,course]));


/** Shared mini/full book view: same member course decisions, not fake purchase data. */
export default function BookPlanningContent({ variant = "portable" }: {
  variant?: "portable" | "full";
}) {
  const desk = usePlanningDesk();
  const plan = useDemoPlan();
  const {status}=usePlannerAuth();
  const [relatedOpen,setRelatedOpen] = useState(true);
  const plannedCourses = plan.courses.filter(saved=>saved.stage==="planned")
    .flatMap(saved=>{const c=courseById.get(saved.courseId);return c?[c]:[];});
  const [collapsedSubjects,setCollapsedSubjects]=useState<string[]>([]);
  const recommended=useMemo(()=>buildBookCourseGroups(resources,courses,{
    scope:"school",savedCourses:plan.courses,students:plan.students,term:desk.bookPreparationFocus?"all":variant==="portable"&&desk.bookTab==="budget"&&desk.bookTerm!=="all"?("new"+desk.bookTerm.slice(-1)) as "new1"|"new2"|"new3":desk.bookTerm,bookDecisions:plan.bookDecisions,confirmedOnly:Boolean(plan.bookDecisions),
  }),[plan.courses,plan.students,desk.bookTerm,plan.bookDecisions,desk.bookPreparationFocus,desk.bookTab,variant]);
  const confirmed=useMemo(()=>plan.bookDecisions?confirmedBookGroups(recommended,plan.bookDecisions):recommended,[recommended,plan.bookDecisions]);
  const filters=useMemo(()=>effectiveBookFilters(desk.bookDeskFilters,plan.students,true,Boolean(plan.bookPreparation)),[desk.bookDeskFilters,plan.students,plan.bookPreparation]);
  const [quick,setQuick]=useState<LedgerQuick|null>(null);
  useEffect(()=>setQuick(null),[desk.bookTab,desk.bookTerm,desk.bookDeskFilters,desk.bookPreparationFocus]);
  const baseGrouped=useMemo(()=>desk.bookPreparationFocus||!plan.bookDecisions?confirmed:filterPersonalBookGroups(confirmed,filters,plan.courses,plan.bookDecisions,plan.bookPreparation),[confirmed,filters,plan.courses,plan.bookDecisions,plan.bookPreparation,desk.bookPreparationFocus]);
  const overviewBooks=useMemo(()=>booksFromCourseGroups(baseGrouped),[baseGrouped]);
  const annualBudgetGroups=useMemo(()=>plan.bookDecisions?confirmedBookGroups(buildBookCourseGroups(resources,courses,{scope:"school",savedCourses:plan.courses,students:plan.students,term:"all",bookDecisions:plan.bookDecisions,confirmedOnly:true}),plan.bookDecisions):null,[plan.courses,plan.students,plan.bookDecisions]);
  const firstTerms=useMemo(()=>annualBudgetGroups?firstBookTerms(annualBudgetGroups):new Map<string,number>(),[annualBudgetGroups]);
  const overviewItems=useMemo(()=>ledgerOverviewItems(overviewBooks,plan.bookPreparation??[],filters,firstTerms),[overviewBooks,plan.bookPreparation,filters,firstTerms]);
  const annualBudgetItems=useMemo(()=>annualBudgetGroups?ledgerOverviewItems(booksFromCourseGroups(filterPersonalBookGroups(annualBudgetGroups,filters,plan.courses,plan.bookDecisions,plan.bookPreparation)),plan.bookPreparation??[],filters,firstTerms):overviewItems,[annualBudgetGroups,filters,plan.courses,plan.bookDecisions,plan.bookPreparation,firstTerms,overviewItems]);
  const budgetItems=desk.bookTerm==="all"?annualBudgetItems:annualBudgetItems.filter(i=>i.term===Number(desk.bookTerm.slice(-1)));
  const summaryItems=variant==="portable"&&desk.bookTab==="budget"?budgetItems:overviewItems;
  const activeQuick=variant==="portable"&&!desk.bookPreparationFocus?quick:null;
  const quickIds=useMemo(()=>activeQuick?new Set(summaryItems.filter(item=>ledgerQuickMatch(item,activeQuick)).map(item=>item.resourceId)):null,[summaryItems,activeQuick]);
  const grouped=useMemo(()=>quickIds?filterLedgerGroups(baseGrouped,quickIds):baseGrouped,[baseGrouped,quickIds]);
  const schoolBooks=booksFromCourseGroups(grouped);
  const byBook=variant==="portable"&&desk.bookOrganize==="book"&&!desk.bookPreparationFocus;
  const bookContexts=useMemo(()=>bookContextsFromGroups(grouped),[grouped]);
  const byStudent=variant==="portable"&&desk.bookOrganize==="student"&&!desk.bookPreparationFocus;
  const annualConfirmed=useMemo(()=>plan.bookDecisions?confirmedBookGroups(buildBookCourseGroups(resources,courses,{scope:"school",savedCourses:plan.courses,students:plan.students,term:"all",bookDecisions:plan.bookDecisions,confirmedOnly:true}),plan.bookDecisions):null,[plan.courses,plan.students,plan.bookDecisions]);
  const sharing=useMemo(()=>annualConfirmed?sharedBookConnections(annualConfirmed,plan.courses,plan.students):new Map(),[annualConfirmed,plan.courses,plan.students]);
  const studentGroups=useMemo(()=>byStudent?studentBookGroups(grouped,plan.courses,plan.students,filters.studentIds):[],[byStudent,grouped,plan.courses,plan.students,filters.studentIds]);
  const [collapsedStudents,setCollapsedStudents]=useState<string[]>([]);
  const byPreparation=variant==="portable"&&desk.bookOrganize==="preparation"&&!desk.bookPreparationFocus;
  const byStatus=variant==="portable"&&desk.bookOrganize==="status"&&!desk.bookPreparationFocus;
  const quickFormatIds=useMemo(()=>{const map=new Map<string,string[]>();if(activeQuick)for(const item of summaryItems){if(!ledgerQuickMatch(item,activeQuick))continue;const ids=map.get(item.resourceId)??[];if(item.formatId)ids.push(item.formatId);map.set(item.resourceId,ids);}return map;},[summaryItems,activeQuick]);
  const preparationGroups=(byPreparation||byStatus)&&plan.bookPreparation?preparationBookGroups(schoolBooks,activeQuick?plan.bookPreparation.map(record=>({...record,formats:record.formats.filter(f=>quickFormatIds.get(record.resourceId)?.includes(f.id))})):plan.bookPreparation,filters,byStatus?"status":"preparation"):[];
  const [collapsedPreparation,setCollapsedPreparation]=useState<string[]>(["ready"]);
  const density=variant==="portable"?"topics":desk.bookDetails;
  const [openBook,setOpenBook]=useState<string|null>(null);
  const [openCourse,setOpenCourse]=useState<string|null>(null);
  const [hiddenBooks,setHiddenBooks]=useState<string[]>([]);
  useEffect(()=>{setOpenBook(null);setOpenCourse(null);setHiddenBooks([]);},[density,desk.bookTerm,desk.bookOrganize]);
  const focusRoot=useRef<HTMLDivElement>(null);
  const focus=desk.bookPreparationFocus;
  // The term override may outlive the jump; never steal focus on later saves.
  const handledFocus=useRef<typeof focus>(null);
  useEffect(()=>{
   if(!focus){handledFocus.current=null;return;}
   if(handledFocus.current===focus)return;
   const root=focusRoot.current;
   const row=Array.from(root?.querySelectorAll<HTMLElement>("[data-preparation-book]")??[]).find(el=>el.dataset.preparationBook===focus.resourceId&&el.dataset.preparationCourse===focus.courseId&&el.dataset.preparationTopic===(focus.topicId??""));
   if(!row)return;
   const select=row.querySelector<HTMLSelectElement>(".bk-prep-inline-field select");
   if(!select)return;
   // Consume only once the requested book and preparation line are mounted.
   handledFocus.current=focus;
   setCollapsedSubjects(old=>old.filter(subject=>!grouped.sections.some(section=>section.subject===subject&&section.courses.some(g=>g.course.id===focus.courseId))));
   setOpenCourse(focus.courseId);
   for(let el=row.parentElement;el&&el!==root;el=el.parentElement)if(el instanceof HTMLDetailsElement)el.open=true;
   row.scrollIntoView({block:"nearest"});
   select.focus({preventScroll:true});
  },[focus,grouped,plan.bookPreparation,desk.bookTab]);
  const renderBooks=(books:typeof schoolBooks,context:string,groupedChoice=false)=>books.map(book=>{
    const [courseId,topicId=null]=JSON.parse(context) as [string,string?];
    const key=JSON.stringify([context,book.id]);
    return <BookResourceRow key={book.id} book={book} decisionCourseId={courseId} decisionTopicId={topicId}
      controlledDetails={variant==="portable"?(density==="detailed"?!hiddenBooks.includes(key):openBook===key):undefined}
      onToggleDetails={variant==="portable"?()=>density==="detailed"?setHiddenBooks(old=>old.includes(key)?old.filter(id=>id!==key):[...old,key]):setOpenBook(old=>old===key?null:key):undefined}
      density={density}
      courseByEdition={courseByEdition} mini={variant==="portable"}
      planningView preparationFormatIds={activeQuick?quickFormatIds.get(book.id):undefined} schoolSharing={sharing.get(book.id)} showLocation={false} groupedChoice={groupedChoice} memberView={status==="signed-in"}/>;
  });
  const renderResourceGroups=(books:typeof schoolBooks,context:string)=>{
    const references=books.filter(book=>book.uses.every(use=>use.role==="Reference"));
    const regular=books.filter(book=>!references.includes(book));
    const renderChoices=(items:typeof schoolBooks)=>{
      const placed=new Set<string>();
      return items.flatMap(book=>{
        if(placed.has(book.id))return [];
        const choice=book.uses.find(use=>use.chooseOne&&items.some(other=>other.id!==book.id&&other.uses.some(candidate=>candidate.assignmentId===use.assignmentId)));
        if(!choice){placed.add(book.id);return renderBooks([book],context);}
        const alternatives=items.filter(other=>!placed.has(other.id)&&other.uses.some(use=>use.assignmentId===choice.assignmentId));
        alternatives.forEach(item=>placed.add(item.id));
        return [<div className="bp-desk-choice" key={choice.assignmentId}><p className="bp-choice-label">Choose one</p>{renderBooks(alternatives,context,true)}</div>];
      });
    };
    return <>{renderChoices(regular)}{references.length>0&&
      <details key={density} className="bp-desk-reference" open={density==="detailed"}><summary>Reference Resources ({references.length})</summary>
        {renderChoices(references)}</details>}</>;
  };

  const bookContent=<div className="bp-section" ref={focusRoot}>
    {focus&&<button type="button" className="bk-prep-inline-small" onClick={desk.clearBookPreparationFocus}>Return to selected view</button>}
    {variant==="full"&&<header className="bp-section-heading">
      <h3>My Books</h3>
      <span className="bp-subtle">{schoolBooks.length} {schoolBooks.length===1?"resource":"resources"}</span>
    </header>}
    {!(variant==="portable"&&!focus&&plan.ready&&plan.bookDecisions&&plan.bookPreparation)&&<p className="pd-intro pd-planning-guidance bp-book-guidance">{variant==="portable"&&desk.bookTab==="budget"?"Review your resources and enter estimated purchase costs.":variant==="portable"&&desk.bookTab==="preparation"?"Gather and prepare your resources for school.":plan.bookDecisions?"Books you’ve chosen to use in your school.":"Recommended books for your chosen courses, ready to review."}</p>}
    {!plan.ready ? <p className="bp-empty">Loading your course selections…</p> :
      !plannedCourses.length ? <div className="bp-empty">
        <p>As you add courses to My Plan, their recommended books will appear here automatically.</p>
        <Link href="/courses" onClick={()=>desk.setCourseMode("browse")}>Browse courses</Link>
      </div> : grouped.sections.length&&byBook ? <div className="bp-consolidated-books" key={density}>
        <p className="bp-consolidated-count">{schoolBooks.length} {schoolBooks.length===1?"resource":"resources"}</p>
        {schoolBooks.map(book=>{
          const contexts=bookContexts.get(book.id)??[];
          const first=contexts.find(c=>c.topicId||plan.courses.some(saved=>saved.courseId===c.courseId&&saved.studentIds.some(id=>plan.students.some(student=>student.id===id))))??contexts[0];
          const key=JSON.stringify(["book",book.id]);
          return <BookResourceRow key={book.id} book={book} density={density} courseByEdition={courseByEdition}
            mini planningView showLocation={false} memberView={status==="signed-in"} consolidatedContexts={contexts} preparationFormatIds={activeQuick?quickFormatIds.get(book.id):undefined} schoolSharing={sharing.get(book.id)}
            decisionCourseId={first?.courseId} decisionTopicId={first?.topicId??null}
            controlledDetails={density==="detailed"?!hiddenBooks.includes(key):openBook===key}
            onToggleDetails={()=>density==="detailed"?setHiddenBooks(old=>old.includes(key)?old.filter(id=>id!==key):[...old,key]):setOpenBook(old=>old===key?null:key)}/>;
        })}
      </div> : grouped.sections.length&&byStudent ? <div className="pd-subject-list bp-student-groups" key={density}>
        {studentGroups.map(({student,books,contexts})=>{
          const collapsed=collapsedStudents.includes(student.id);
          return <section key={student.id} className="pd-subject bp-student-group">
            <div className="pd-subject-heading"><button type="button" className="pd-subject-toggle" aria-expanded={!collapsed} onClick={()=>setCollapsedStudents(old=>old.includes(student.id)?old.filter(id=>id!==student.id):[...old,student.id])}>
              {collapsed?<ChevronRight size={15}/>:<ChevronDown size={15}/>}<UserRound size={14}/><strong>{student.displayName}</strong>{student.gradeLevel!==null&&<small>{student.gradeLevel===0?"K":"Grade "+student.gradeLevel}</small>}<span>{books.length}</span>
            </button></div>
            {!collapsed&&<div className="bp-consolidated-books">{books.map(book=>{
              const uses=contexts.get(book.id)??[];
              const first=uses[0];
              const key=JSON.stringify(["student",student.id,book.id]);
              return <BookResourceRow key={book.id} book={book} density={density} courseByEdition={courseByEdition}
                mini planningView showLocation={false} memberView={status==="signed-in"} consolidatedContexts={uses} preparationFormatIds={activeQuick?quickFormatIds.get(book.id):undefined} schoolSharing={sharing.get(book.id)}
                decisionCourseId={first?.courseId} decisionTopicId={first?.topicId??null}
                controlledDetails={density==="detailed"?!hiddenBooks.includes(key):openBook===key}
                onToggleDetails={()=>density==="detailed"?setHiddenBooks(old=>old.includes(key)?old.filter(id=>id!==key):[...old,key]):setOpenBook(old=>old===key?null:key)}/>;
            })}</div>}
          </section>;
        })}
        {!studentGroups.length&&<p className="bp-empty">No books match the selected students.</p>}
      </div> : (byPreparation||byStatus) ? <div className="pd-subject-list bp-preparation-groups" key={density}>
        {!plan.bookPreparation?<p className="bp-empty">Preparation tracking is not available yet.</p>:preparationGroups.map(({id,label,books,formatIds})=>{
          const collapsed=collapsedPreparation.includes(id)&&!activeQuick;
          const color=byStatus?statusColors[id as ReadinessStatus]:undefined;
          const StatusIcon=byStatus?readinessIcons[id as ReadinessStatus]:methodIcons[id];
          return <section key={id} className={"pd-subject bp-student-group"+(byStatus?" bp-status-group":"")}
            style={color?{"--pd-subject-wash":color+"22","--pd-subject-edge":color+"99","--pd-subject-color":color} as CSSProperties:undefined}>
            <div className="pd-subject-heading"><button type="button" className="pd-subject-toggle" aria-expanded={!collapsed} onClick={()=>setCollapsedPreparation(old=>old.includes(id)?old.filter(value=>value!==id):[...old,id])}>
              {collapsed?<ChevronRight size={15}/>:<ChevronDown size={15}/>} {StatusIcon&&<StatusIcon size={14} aria-hidden="true"/>}<strong>{label}</strong><span>{books.length}</span>
            </button></div>
            {!collapsed&&<div className="bp-consolidated-books">{books.map(book=>{
              const contexts=bookContexts.get(book.id)??[];
              const first=contexts.find(c=>c.topicId||plan.courses.some(saved=>saved.courseId===c.courseId&&saved.studentIds.some(id=>plan.students.some(student=>student.id===id))))??contexts[0];
              const key=JSON.stringify([byStatus?"status":"preparation",id,book.id]);
              return <BookResourceRow key={book.id} book={book} density={density} courseByEdition={courseByEdition} preparationFormatIds={formatIds.get(book.id)}
                mini planningView showLocation={false} memberView={status==="signed-in"} consolidatedContexts={contexts} schoolSharing={sharing.get(book.id)}
                decisionCourseId={first?.courseId} decisionTopicId={first?.topicId??null}
                controlledDetails={density==="detailed"?!hiddenBooks.includes(key):openBook===key}
                onToggleDetails={()=>density==="detailed"?setHiddenBooks(old=>old.includes(key)?old.filter(value=>value!==key):[...old,key]):setOpenBook(old=>old===key?null:key)}/>;
            })}</div>}
          </section>;
        })}
        {plan.bookPreparation&&!preparationGroups.length&&<p className="bp-empty">No books match this preparation view.</p>}
      </div> : grouped.sections.length ? <div className="pd-subject-list bp-course-groups" key={density}>
        {grouped.sections.map(section=>{
          const color=subjectColor(section.subject);
          const collapsed=collapsedSubjects.includes(section.subject)&&!(focus!==handledFocus.current&&section.courses.some(g=>g.course.id===focus?.courseId));
          return <section key={section.subject} className="pd-subject bp-desk-subject"
            style={{"--pd-subject-wash":color+"15","--pd-subject-edge":color+"66",
              "--pd-subject-color":color} as CSSProperties}>
            <div className="pd-subject-heading">
              <button className="pd-subject-toggle" type="button" aria-expanded={!collapsed}
                onClick={()=>setCollapsedSubjects(old=>old.includes(section.subject)?
                  old.filter(value=>value!==section.subject):[...old,section.subject])}>
                {collapsed?<ChevronRight size={15}/>:<ChevronDown size={15}/>}
                <strong>{section.subject}</strong><span>{section.count}</span>
              </button>
            </div>
            {!collapsed&&<div className="pd-subject-items pd-think-course-list">
              {section.courses.map(group=><details key={group.course.id} className="bp-desk-course" open={density!=="compact"||openCourse===group.course.id||(focus!==handledFocus.current&&focus?.courseId===group.course.id)}>
                <summary onClick={event=>{if(variant==="portable"&&density==="compact"){event.preventDefault();setOpenCourse(old=>old===group.course.id?null:group.course.id);setOpenBook(null);}}}>{group.course.title}<small>{group.count} {group.count===1?"book":"books"}</small></summary>
                <div className="bp-desk-course-content">
                {group.directBooks.length>0&&<div className="bp-desk-direct-books">
                  {renderResourceGroups(group.directBooks,JSON.stringify([group.course.id]))}
                </div>}
                {group.topics.map(topic=><details key={topic.topic.id} className="bp-desk-topic" open>
                  <summary>{topic.topic.title}</summary>
                  <div className="bp-desk-topic-content">{renderResourceGroups(topic.books,JSON.stringify([group.course.id,topic.topic.id]))}</div>
                </details>)}
                </div>
              </details>)}
            </div>}
          </section>;
        })}
      </div> : <p className="bp-empty">{plan.bookDecisions?"No confirmed books match this view. Try adjusting your filters or choose books in the list.":"No assigned books match this term. You can choose another term to see more resources."}</p>}
    {!focus&&(desk.bookTerm!=="all"||personalFilterCount(filters)>0)&&!grouped.sections.length&&<div className="bp-empty-actions"><button type="button" className="bk-browse-switch" onClick={()=>{desk.setBookDeskFilters(emptyBookFilters());desk.setBookTerm("all");}}>Clear personal filters</button></div>}
    <div className="bp-library-summary">
      <BookOpen size={16} aria-hidden="true"/>
      <div><strong>My Library — Coming later</strong>
        <p>Owned and saved resources will be separate from your annual school recommendations.</p>
      </div>
    </div>
  </div>;

  const budgetContent=<div className="bp-section">
    <header className="bp-section-heading"><h3>Book Budget</h3>
      <span className="bp-subtle">{bookTermLabel(desk.bookTerm)}</span>
    </header>
    <p className="bp-notice">This view follows the same school-book and term selection as My Books.</p>
    <div className="bp-budget-item"><span>Resources in this view</span>
      <strong>{schoolBooks.length}</strong></div>
    <div className="bp-budget-item"><span>Estimated purchases</span>
      <span>Not entered yet</span></div>
    <div className="bp-budget-item"><span>Amount paid</span>
      <span>Not entered yet</span></div>
    <div className="bp-budget-item"><span>Remaining estimate</span>
      <span>Not available yet</span></div>
    <p className="bp-help">We won't show $0 or count anything as a purchase
      until you've chosen how to obtain these books and recorded the relevant costs.
      A book used in two courses is still one resource in this list.</p>
  </div>;

  const filterControl=plan.bookDecisions?<BookPersonalFilter value={filters} onChange={desk.setBookDeskFilters} students={plan.students} preparationAvailable={Boolean(plan.bookPreparation)} term={desk.bookTerm} onTermChange={desk.setBookTerm} confirmed/>:<BookTermPicker className="bp-term-filter" value={desk.bookTerm} onChange={desk.setBookTerm}/>;

  if(variant==="portable")return <div className="bp-mini-content">
    <BookLedgerOverview books={overviewBooks} items={overviewItems} sharing={sharing} annualBudgetItems={annualBudgetItems} budgetItems={budgetItems} quick={activeQuick} onQuick={setQuick} available={Boolean(!focus&&plan.ready&&plan.bookDecisions&&plan.bookPreparation)} controls={<BookLedgerToolbar filters={filters} students={plan.students} confirmed={Boolean(plan.bookDecisions)} preparationAvailable={Boolean(plan.bookPreparation)}/>}/>
    {bookContent}
    <Link className="bp-open-list" href="/books"
      onClick={()=>{desk.setBookScope("school");desk.setBookMode("browse");}}>
      View My Books in the list <ChevronRight size={14}/>
    </Link>
  </div>;

  return <section className="bp-full" aria-label="Book Planning">
    <header className="bp-full-header">
      <div>
        <h2>Book Planning</h2>
        <p>See your actual school book recommendations and change the emphasis without losing them.</p>
      </div>
      <div className="bp-focus-tabs" role="group" aria-label="Book Planning focus">
        <button type="button" className={desk.bookTab!=="budget"?"is-active":""}
          aria-pressed={desk.bookTab!=="budget"} onClick={()=>desk.setBookTab("books")}>
          <BookOpen size={15}/> My Books
        </button>
        <button type="button" className={desk.bookTab==="budget"?"is-active":""}
          aria-pressed={desk.bookTab==="budget"} onClick={()=>desk.setBookTab("budget")}>
          <Wallet size={15}/> Budget
        </button>
      </div>
    </header>
    <div className="bk-full-filter-row">{filterControl}</div>
    <div className="bp-related-controls">
      <button type="button" aria-expanded={relatedOpen}
        onClick={()=>setRelatedOpen(open=>!open)}>
        {relatedOpen?<PanelRightClose size={15}/>:<PanelRightOpen size={15}/>}
        {relatedOpen?"Hide related information":
          desk.bookTab!=="budget"?"Show budget beside books":"Show books beside budget"}
      </button>
    </div>
    <div className={"bp-full-layout"+(relatedOpen?" has-related":"")}>
      <div className="bp-primary" aria-label={desk.bookTab!=="budget"?"My Books":"Budget"}>
        {desk.bookTab!=="budget"?bookContent:budgetContent}
      </div>
      {relatedOpen && <aside className="bp-related" aria-label="Related information">
        <header className="bp-related-header">
          {desk.bookTab!=="budget"?<><Wallet size={16}/> Related budget</>:
            <><GraduationCap size={16}/> Related school books</>}
        </header>
        {desk.bookTab!=="budget"?budgetContent:bookContent}
      </aside>}
    </div>
  </section>;
}
