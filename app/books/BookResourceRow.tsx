"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, CalendarDays, ExternalLink, Info, LockKeyhole, Plus, Pencil, Replace } from "lucide-react";
import type {SharedBookConnections} from "./book-student-groups.mjs";
import type {BookUseContext} from "./book-course-groups.mjs";
import type { ResourceBook } from "./book-relationships.mjs";
import { bookLedgerTermLabel, bookTermSummary, noteExplainsMemberAccess } from "./book-relationships.mjs";
import BookLedgerConnections from "./BookLedgerConnections";
import BookStatusEditor from "./BookStatusEditor";
import {useCustomBookEditor} from "./CustomBookEditor";
import {smartPreparationDefault} from "./book-smart-preparation.mjs";
import BookPreparationEditor,{BookPreparationLines} from "./BookPreparationEditor";
import {usePlanningDesk} from "../components/PlanningDeskContext";
import {useDemoPlan} from "../components/DemoPlanContext";
import {bookDecision} from "./book-decisions.mjs";
import {topicHasAssignedStudent} from "../components/topic-assignment.mjs";
import BookAcquisitionChoices from "./BookAcquisitionChoices";
import {useMemberResource} from "./MemberResourceProvider";
import ResourceCover from "./ResourceCover";
import StudentAssignmentEditor from "../components/StudentAssignmentEditor";
import BookSubstitutionEditor,{type SubstitutionTarget} from "./BookSubstitutionEditor";
import {useCurriculum} from "../components/CurriculumProvider";
import publishedNotes from "./public-resource-notes-preview.json";

type Density = "compact" | "topics" | "detailed";
type CourseLabel = { title:string; subject:string };

/** Cover-led book list: familiar title, author, rationale and purchase options,
 * with the same expand-on-click behavior as the Course List. */
export default function BookResourceRow({
  book, density, courseByEdition, mini = false, showLocation = true,
  groupedChoice = false, memberView = false, controlledDetails, onToggleDetails, decisionCourseId, decisionTopicId=null, planningView=false, fullLedger=false, consolidatedContexts, schoolSharing, preparationFormatIds,
}: {
  book: ResourceBook;
  density: Density;
  courseByEdition: Map<string,CourseLabel>;
  mini?: boolean;
  showLocation?: boolean;
  groupedChoice?: boolean;
  memberView?: boolean;
  controlledDetails?: boolean;
  onToggleDetails?: () => void;
  decisionCourseId?:string;
  decisionTopicId?:string|null;
  planningView?:boolean;
  fullLedger?:boolean;
  consolidatedContexts?:BookUseContext[];
  schoolSharing?:SharedBookConnections;
  preparationFormatIds?:string[];
}) {
  const {courses:curriculum,books:catalog}=useCurriculum();
  const protectedResource=useMemberResource(book.id);
  const memberResource=memberView?protectedResource:undefined;
  const plan=useDemoPlan();
  const customEditor=useCustomBookEditor();
  const customDefinition=memberView&&plan.privateBooks?.definitions.some(d=>d.id===book.id)&&book.uses.some(u=>u.privateUse);
  const editControl=customDefinition&&customEditor.available?<button type="button" className="planning-icon-control pd-row-tool pd-mini-info-action" aria-label={"Edit custom book "+book.title} title="Edit custom book" onClick={()=>customEditor.open(book.id)}><Pencil size={14}/></button>:null;
  const desk=usePlanningDesk();
  const [substitution,setSubstitution]=useState<SubstitutionTarget|null>(null);
  const [assigning,setAssigning]=useState(false);
  const [acquiring,setAcquiring]=useState(false);
  const assignmentDialog=useRef<HTMLDialogElement>(null);
  const assignmentCourse=plan.courses.find(c=>c.courseId===decisionCourseId);
  const associatedCourse=curriculum.courses.find(c=>c.id===decisionCourseId);
  useEffect(()=>{const el=assignmentDialog.current;if((assigning||acquiring)&&el&&!el.open)el.showModal();else if(!assigning&&!acquiring&&el?.open)el.close();},[assigning,acquiring]);
  function addAssociatedCourse(){if(!decisionCourseId)return;plan.prepareListPlan(decisionCourseId,decisionTopicId);setAssigning(true);}
  const saved=plan.courses.find(c=>c.courseId===decisionCourseId&&c.stage==="planned");
  const canDecide=Boolean(memberView&&plan.ready&&plan.bookDecisions&&decisionCourseId&&saved&&(decisionTopicId?topicHasAssignedStudent(saved,decisionTopicId,plan.students):saved.studentIds.some(id=>plan.students.some(s=>s.id===id))));
  const status=canDecide&&plan.bookDecisions&&decisionCourseId?bookDecision(plan.bookDecisions,consolidatedContexts?.find(c=>c.courseId===decisionCourseId&&c.topicId===decisionTopicId)?.book??book,decisionCourseId,decisionTopicId):"unreviewed";
  const chooseBook=(courseId:string,topicId:string|null,value:import("./book-decisions.mjs").BookStatus)=>{
    plan.setBookDecision(courseId,topicId,book.id,value);
    if(plan.bookPreparation&&["need","have","borrow"].includes(value)){
      const initial=smartPreparationDefault(book,value);
      if(initial)plan.setBookPreparation(book.id,{action:"ensure_smart",formatId:crypto.randomUUID(),...initial});
    }
  };
  const decisionContexts=consolidatedContexts?.map(c=>({key:JSON.stringify([c.courseId,c.topicId]),path:c.path,status:plan.bookDecisions?bookDecision(plan.bookDecisions,c.book,c.courseId,c.topicId):"unreviewed" as const,onChange:(value:import("./book-decisions.mjs").BookStatus)=>chooseBook(c.courseId,c.topicId,value)}));
  const libraryAvailable=Boolean(memberView&&plan.ready&&plan.privateBooks);
  const statusControl=(canDecide&&decisionCourseId||libraryAvailable)?<BookStatusEditor status={status} title={book.title} contexts={canDecide?decisionContexts:undefined} eligible={canDecide} onSubstitute={libraryAvailable&&(!canDecide||book.uses.some(u=>!u.privateUse))?key=>{const context=decisionContexts&&key?consolidatedContexts?.find(c=>JSON.stringify([c.courseId,c.topicId])===key):undefined;setSubstitution({resourceId:book.id,courseId:canDecide?(context?.courseId??decisionCourseId):undefined,topicId:context?.topicId??decisionTopicId});}:undefined} courseLabel={curriculum.courses.find(c=>c.id===decisionTopicId)?.title??associatedCourse?.title} onAddCourse={libraryAvailable&&associatedCourse?addAssociatedCourse:undefined} onAddConnection={libraryAvailable&&customEditor.available?()=>customEditor.connect(book.id):undefined} defaultArea={planningView||desk.bookScope==="school"?"school":undefined} libraryStatus={plan.privateBooks?.libraryStatuses?.find(s=>s.resourceId===book.id)?.status} onLibraryChange={libraryAvailable?value=>{void plan.savePrivateBook({action:"set_library_status",resourceId:book.id,status:value});}:undefined} onChange={value=>{if(canDecide&&decisionCourseId)chooseBook(decisionCourseId,decisionTopicId,value);}}/>:null;
  const canPrepare=Boolean(canDecide&&plan.bookPreparation&&status!=="unreviewed"&&status!=="not_using"&&!book.replacedBy?.length&&saved&&(decisionTopicId||saved.studentIds.some(id=>plan.students.some(student=>student.id===id))));
  const preparation=canPrepare?plan.bookPreparation?.find(r=>r.resourceId===book.id):undefined;
  const changePreparation=(command:import("./book-preparation.mjs").PreparationCommand)=>plan.setBookPreparation(book.id,command);
  const [localPreparation,setLocalPreparation]=useState(false);
  const displayPreparation=fullLedger?desk.fullBookColumns.includes("preparation"):desk.bookDisplay.includes("preparation");
  useEffect(()=>{setLocalPreparation(false);},[displayPreparation]);
  const revealPreparation=()=>setLocalPreparation(true);
  const addPreparation=()=>{if(mini&&planningView)revealPreparation();changePreparation({action:"add_smart",formatId:crypto.randomUUID(),...smartPreparationDefault(book,status)});if(!planningView&&decisionCourseId)desk.focusBookPreparation(decisionCourseId,decisionTopicId,book.id);};
  const prepProps={record:preparation,title:book.title,onChange:changePreparation,onAdd:addPreparation,onView:mini&&planningView?revealPreparation:!planningView&&decisionCourseId?()=>desk.focusBookPreparation(decisionCourseId,decisionTopicId,book.id):undefined};
  const preparationControl=canPrepare?<BookPreparationEditor {...prepProps}/>:null;
  const [excludedDetails,setExcludedDetails]=useState(false);
  const [opened,setOpened] = useState<boolean | null>(null);
  useEffect(() => setOpened(null),[density]);
  // Only source notes whose wording matches the previously published Alveary
  // catalog are included here; draft/internal writer notes stay private.
  const publicNote = (publishedNotes.notesByResourceId as Record<string,string>)[book.id];
  // When the approved published note already explains member access,
  // don't repeat the generic public-link notice beneath it.
  const hasMemberAccessNote = noteExplainsMemberAccess(publicNote);
  const defaultDetails = density === "detailed";
  const replacement=memberView&&plan.privateBooks?.uses.find(u=>u.replacesResourceId===book.id&&u.courseId===decisionCourseId&&u.topicId===decisionTopicId);
  const replacementBook=replacement&&([...catalog.resources,...(plan.privateBooks?.definitions??[])].find(b=>b.id===replacement.resourceId));
  const replacementProtected=useMemberResource(replacementBook ? replacementBook.id : "");
  const [undoError,setUndoError]=useState("");
  async function undoSubstitution(link=replacement){if(!link||!link.replacesResourceId)return;setUndoError("");if(!await plan.savePrivateBook({action:"undo_book_substitution",courseChoiceId:link.courseChoiceId,topicId:link.topicId,originalId:link.replacesResourceId}))setUndoError("Could not remove the substitution. Please try again.");}
  const effectiveSubstitutions=planningView&&memberView?(plan.privateBooks?.uses??[]).filter(u=>u.resourceId===book.id&&u.replacesResourceId&&(consolidatedContexts?.length?consolidatedContexts.some(c=>c.courseId===u.courseId&&c.topicId===u.topicId):u.courseId===decisionCourseId&&u.topicId===decisionTopicId)):[];
  const excluded=status==="not_using"&&!replacement;
  const showDetails = excluded?excludedDetails:(controlledDetails ?? opened ?? defaultDetails);
  const toggleDetails = () => excluded?setExcludedDetails(v=>!v):onToggleDetails ? onToggleDetails() : setOpened(value=>!(value??defaultDetails));
  const showSummary = showDetails;
  const ledger=mini&&planningView;
  const ledgerClosed=ledger&&!showDetails;
  const showCourses=fullLedger&&desk.fullBookColumns.includes("courses"),showStudents=fullLedger&&desk.fullBookColumns.includes("students");
  const showConnections=ledger&&(fullLedger?(showCourses||showStudents):desk.bookDisplay.includes("connections"));
  const showTerms=ledger&&(fullLedger?desk.fullBookColumns.includes("terms"):desk.bookDisplay.includes("terms"));
  const showCosts=ledger&&(fullLedger?desk.fullBookColumns.includes("costs"):desk.bookDisplay.includes("costs"));
  const showPreparation=!ledger||showDetails||Boolean(desk.bookPreparationFocus)||displayPreparation||localPreparation;
  // The alphabetical By Book view carries full parent › topic breadcrumbs.
  // Mini My Books and older views can still fall back to edition titles.
  const locations = book.coursePaths?.length ? book.coursePaths :
    [...new Map(book.uses.map(use => {
      const course = courseByEdition.get(use.editionId);
      return [use.editionId, course ? course.title : "Course resource"];
    })).values()];
  const chooseOne = book.uses.some(use => use.chooseOne);
  const optional = book.uses.some(use => use.optional);
  // Defense in depth: restricted resources must not expose external URLs,
  // even if a link-level flag was accidentally overlooked.
  const publicLinks = book.memberOnly ? [] : book.links.filter(link =>
    /^https:\/\//.test(link.url));
  const visibleLinks=[...new Map([...publicLinks,...(memberResource?.links??[])].map(link=>[link.url,link])).values()];
  const roleNames:Record<string,string> = {
    Main:"Main Text",Supporting:"Supporting Text",Reference:"Reference Text",
  };
  const roles = [...new Set(book.uses.map(use => use.role)
    .filter((value):value is string=>typeof value==="string" && value.length>0))];
  const role = roles.map(value=>roleNames[value]??value).join(" · ");
  const coverRole = roles.length === 1 ? role : roles.length > 1 ? "Multiple roles" : "";
  const gradeTags = [...new Set(book.uses.map(use=>use.gradeLevelTag)
    .filter((value):value is string=>typeof value==="string" && value.length>0))];
  // Assignment rationale is authored for this edition but belongs in the
  // same "Why we recommend it" narrative, without a repeated course heading.
  const additionalRationales = [...new Set(book.uses
    .map(use=>use.additionalRationale?.trim()).filter(
      (text):text is string=>typeof text==="string" && text.length>0))];
  const sharedPaths=book.sharedIn??[];
  const showShared=!schoolSharing&&sharedPaths.length>1;
  const sharedGroups=book.sharedGroups?.length ? book.sharedGroups :
    [{subject:"Other uses",paths:sharedPaths}];
  const sharedDetails=showShared ? <details className="bk-book-shared">
    <summary>
      <span className="bk-shared-heading">
        <strong>↔ Shared</strong>
        <span className="bk-shared-show">Show</span>
        <span className="bk-shared-hide">Hide</span>
      </span>
      <span className="bk-shared-subtitle">
        Used in {sharedPaths.length} courses/topics
      </span>
    </summary>
    <ul className="bk-shared-groups">
      {sharedGroups.map(group=><li key={group.subject}>
        {group.paths.length>1 ? <>
          <strong>{group.subject}</strong>
          <span className="bk-shared-group-count">({group.paths.length})</span>
          <ul>{group.paths.map(path=><li key={path}>{path}</li>)}</ul>
        </> : <span className="bk-shared-single-path">{group.paths[0]}</span>}
      </li>)}
    </ul>
  </details> : null;
  const alternateTitles = [...new Set(book.uses.flatMap(use=>use.alternativeTitles??[]))]
    .filter(title=>title!==book.title);
  const optionalUses = book.uses.filter(use => use.optional);
  const choiceUses = book.uses.filter(use => use.chooseOne);
  const mixedOptional = optionalUses.length > 0 && optionalUses.length < book.uses.length;
  const mixedChoice = choiceUses.length > 0 && choiceUses.length < book.uses.length;
  const hasRationale=Boolean(book.rationale||additionalRationales.length);
  const hasGuidance=Boolean(book.formats||book.save||book.print||book.maySub||
    (memberView&&(memberResource?.discount||memberResource?.discountCode)));
  const hasPublicMemberNote=Boolean(book.memberOnly&&!memberView&&!hasMemberAccessNote);
  const hasDetailedPrimary=Boolean(publicNote||hasGuidance||hasPublicMemberNote||
    false);

  // The original recommendation remains reference material; the effective resource owns the visible acquisition controls.
  if(replacement&&replacementBook&&!ledger){
    const replacementStatus=plan.bookDecisions?.resources.find(r=>r.resourceId===replacement.resourceId)?.status??"use";
    const replacementResource={...replacementBook,type:"type" in replacementBook?replacementBook.type:null,rationale:"rationale" in replacementBook?replacementBook.rationale:("notes" in replacementBook?replacementBook.notes:null),memberOnly:"memberOnly" in replacementBook?replacementBook.memberOnly:false,links:replacementBook.links??[],uses:[]} as ResourceBook;
    const replacementPrep=plan.bookPreparation?.find(r=>r.resourceId===replacement.resourceId);
    const replacementLinks=[...new Map([...(replacementResource.memberOnly?[]:replacementResource.links.filter(l=>/^https:\/\//.test(l.url))),...(memberView?replacementProtected?.links??[]:[])].map(l=>[l.url,l])).values()];
    const changeReplacement=(value:import("./book-decisions.mjs").BookStatus)=>{if(!decisionCourseId)return;plan.setBookDecision(decisionCourseId,decisionTopicId,replacement.resourceId,value);if(plan.bookPreparation&&["need","have","borrow"].includes(value)){const initial=smartPreparationDefault(replacementResource,value);if(initial)plan.setBookPreparation(replacement.resourceId,{action:"ensure_smart",formatId:crypto.randomUUID(),...initial});}};
    return <article className="bk-book-row bk-replaced-row">
      <div className="bk-replacement-primary">
        <ResourceCover book={replacementBook} mini={mini}/>
        <div className="bk-replacement-main">
          <div className="bk-replacement-label"><Replace size={13} aria-hidden="true"/> Substitute</div>
          <div className="bk-book-heading-text"><span className="bk-book-title-line"><strong>{replacementBook.title}</strong></span>{(replacementBook.author||replacementBook.isbn)&&<span className="bk-book-byline">{replacementBook.author?"by "+replacementBook.author:""}{replacementBook.author&&replacementBook.isbn?" · ":""}{replacementBook.isbn?"ISBN/ASIN: "+replacementBook.isbn:""}</span>}</div>
          <p className="bk-book-scope-only">Scope: {bookTermSummary(book)}</p>
          {memberView&&(replacementProtected?.discount||replacementProtected?.discountCode)&&<div className="bk-book-guidance-line bk-book-discount">{replacementProtected.discount&&<span>{replacementProtected.discount}</span>}{replacementProtected.discountCode&&<span><strong>Code:</strong> {replacementProtected.discountCode}</span>}</div>}
          {replacementLinks.length>0&&<div className="bk-book-links">{replacementLinks.map((link,i)=><a key={i} href={link.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={12}/>{link.label}</a>)}</div>}
          <details className="bk-original-reference"><summary><span>Original recommendation</span><strong>{book.title}</strong></summary><div className="bk-original-reference-body"><ResourceCover book={book} mini/><div>{book.author&&<span className="bk-book-byline">by {book.author}</span>}{book.isbn&&<span className="bk-book-byline">ISBN/ASIN: {book.isbn}</span>}{book.rationale&&<p>{book.rationale}</p>}{additionalRationales.map((text,i)=><p key={i}>{text}</p>)}{visibleLinks.length>0&&<div className="bk-book-links">{visibleLinks.map((link,i)=><a key={i} href={link.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={12}/>{link.label}</a>)}</div>}</div></div></details>
          {undoError&&<small role="alert">{undoError}</small>}
        </div>
        <div className="bk-replacement-actions">
          <button type="button" className="planning-icon-control pd-row-tool pd-mini-info-action" aria-label="Change substitute" title="Change substitute" onClick={()=>setSubstitution({resourceId:book.id,courseId:decisionCourseId,topicId:decisionTopicId})}><Pencil size={14}/></button>
          <button type="button" className="planning-icon-control pd-row-tool pd-mini-info-action" aria-label="Remove substitution" title="Restore original recommendation" onClick={()=>void undoSubstitution()}>×</button>
          {canDecide&&plan.bookPreparation&&<BookPreparationEditor record={replacementPrep} title={replacementBook.title} onChange={command=>plan.setBookPreparation(replacement.resourceId,command)} onAdd={()=>{plan.setBookPreparation(replacement.resourceId,{action:"add_smart",formatId:crypto.randomUUID(),...smartPreparationDefault(replacementResource,replacementStatus)});desk.focusBookPreparation(replacement.courseId,replacement.topicId,replacement.resourceId);}} onView={()=>desk.focusBookPreparation(replacement.courseId,replacement.topicId,replacement.resourceId)}/>}
          <BookStatusEditor status={replacementStatus} title={replacementBook.title} eligible={canDecide} defaultArea="school" onChange={changeReplacement}/>
        </div>
      </div>
      {substitution&&<BookSubstitutionEditor target={substitution} onClose={()=>setSubstitution(null)}/>}
    </article>;
  }
  if(excluded&&!showDetails)return <article className="bk-book-row bk-excluded-row"><button type="button" className="bk-book-expand" aria-expanded={false} onClick={toggleDetails}><strong>{book.title}</strong></button>{editControl}<button type="button" className="planning-icon-control pd-row-tool pd-mini-info-action" aria-label={"Show details for "+book.title} onClick={toggleDetails}><Info size={15}/></button>{statusControl}</article>;
  return <article data-preparation-book={planningView?book.id:undefined} data-preparation-course={planningView?decisionCourseId:undefined} data-preparation-topic={planningView?(decisionTopicId??""):undefined} className={"bk-book-row" + (mini ? " is-mini" : "")+(ledger?" bk-ledger-row":"")+(ledgerClosed?" is-ledger-closed":"")}>

    <div className={"bk-book-line"+(statusControl?" has-book-actions":"")}>
      <div className="bk-book-cover-column">
        <ResourceCover book={book} mini={mini} subject={courseByEdition.get(book.uses[0]?.editionId??"")?.subject??plan.customCourses.find(c=>"custom:"+c.id===decisionCourseId)?.subject}/>
        {!mini && coverRole && <span className="bk-book-role" title={role}>{coverRole}</span>}
      </div>
      <div className="bk-book-main">
        <div className={"bk-book-heading"+(mini?" pd-idea-heading":"")}>
          <button type="button" className="bk-book-expand" aria-expanded={showDetails}
            aria-label={(showDetails ? "Hide" : "Show") + " full details for " + book.title}
            onClick={toggleDetails}>
            <span className="bk-book-heading-text">
              <span className="bk-book-title-line">
                <strong>{book.title}</strong>
                {(!ledgerClosed&&(gradeTags.length>0 || optional || chooseOne&&!groupedChoice)) &&
                  <span className="bk-book-flags" aria-label="Resource guidance">
                    {gradeTags.map(tag=><span key={tag} className="bk-book-flag is-grade">{tag}</span>)}
                    {optional && <span className="bk-book-flag is-optional"
                      title={mixedOptional ? "Optional in some uses" : "Optional resource"}>
                      {mixedOptional ? "OPTIONAL IN SOME USES" : "OPTIONAL"}
                    </span>}
                    {chooseOne && !groupedChoice && <span className="bk-book-flag is-choice">
                      {mixedChoice ? "CHOOSE ONE IN SOME USES" : "CHOOSE ONE"}
                    </span>}
                  </span>}
              </span>
              {!fullLedger&&<>{(book.author || (!ledgerClosed&&book.isbn)) && <span className="bk-book-byline">
                {book.author ? "by "+book.author : ""}{!ledgerClosed&&book.author && book.isbn ? " · " : ""}
                {!ledgerClosed&&book.isbn ? "ISBN/ASIN: "+book.isbn : ""}
              </span>}</>}
            </span>
          </button>
          {!ledger&&visibleLinks.length>0&&<div className="bk-links-wide bk-book-heading-links bk-book-links" aria-label="Resource links">{visibleLinks.map((link,i)=><a key={i} href={link.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={12} aria-hidden="true"/>{link.label}</a>)}</div>}
          {fullLedger&&<div className="bk-full-byline"><span className="bk-book-byline">{book.author?"by "+book.author:""}{showDetails&&book.isbn?(book.author?" · ":"")+"ISBN/ASIN: "+book.isbn:""}</span><button type="button" className="planning-icon-control pd-row-tool pd-mini-info-action bk-mini-info" aria-expanded={showDetails} aria-label={(showDetails?"Hide":"View")+" details for "+book.title} title={showDetails?"Hide details":"View details"} onClick={toggleDetails}><Info size={13} aria-hidden="true"/></button></div>}
          {book.memberOnly && !memberView && <span className="bk-book-member-icon"
            title="Alveary member resource — links are not public">
            <LockKeyhole size={14} aria-hidden="true"/>
            <span className="sr-only">Member-only resource links</span>
          </span>}
          {mini && !fullLedger && !statusControl && <button type="button" className="planning-icon-control pd-row-tool pd-mini-info-action bk-mini-info"
            aria-expanded={showDetails} aria-label={(showDetails?"Hide":"View")+" details for "+book.title}
            title={showDetails?"Hide details":"View details"}
            onClick={toggleDetails}>
            <Info size={15} aria-hidden="true"/>
          </button>}

        </div>
        {showSummary && (mini && role || !mini && showLocation && locations.length>0) &&
          <div className="bk-book-meta">
            {mini && role && <span>{role}</span>}
            {!mini && showLocation && locations.length>0 &&
              <span className="bk-book-course-tag">{locations[0]}
                {locations.length>1 ? " · shared in "+locations.length+" uses" : ""}</span>}
          </div>}
        {!ledgerClosed && chooseOne && !groupedChoice && alternateTitles.length>0 &&
          <p className="bk-book-choices-inline">Choose this or {alternateTitles.join(" / ")}</p>}

        {effectiveSubstitutions.length>1&&<details className="bk-original-reference"><summary><span>Substitutions</span><strong>{effectiveSubstitutions.length} original recommendations</strong></summary>{effectiveSubstitutions.map(u=><div className="bk-desk-substitution-context" key={u.id}><span>{catalog.resources.find(r=>r.id===u.replacesResourceId)?.title??u.replacesResourceId} · {curriculum.courses.find(c=>c.id===(u.topicId??u.courseId))?.title??u.courseId}</span><button type="button" className="planning-icon-control pd-row-tool pd-mini-info-action" aria-label="Change substitute for this recommendation" onClick={()=>setSubstitution({resourceId:u.replacesResourceId!,courseId:u.courseId,topicId:u.topicId})}><Pencil size={14}/></button><button type="button" className="planning-icon-control pd-row-tool pd-mini-info-action" aria-label="Remove this substitution" onClick={()=>void undoSubstitution(u)}>×</button></div>)}</details>}
        {effectiveSubstitutions.length>0&&undoError&&<small role="alert">{undoError}</small>}
        {!ledger&&<>
        {!ledgerClosed&&consolidatedContexts&&<div className="bk-consolidated-contexts"><strong>Used with</strong>{consolidatedContexts.map(c=><span key={JSON.stringify([c.courseId,c.topicId])}>{c.path}</span>)}</div>}
        {schoolSharing&&(schoolSharing.paths.length>1||schoolSharing.students.length>1)&&<details className="bk-school-shared">
          <summary><strong>↔ Shared</strong><span>{schoolSharing.paths.length} {schoolSharing.paths.length===1?"course/topic":"courses/topics"} · {schoolSharing.students.length} {schoolSharing.students.length===1?"student":"students"}</span></summary>
          <div className="bk-school-shared-details"><strong>Courses &amp; topics</strong>{schoolSharing.paths.map((path,i)=><span key={i}>{path}</span>)}<strong>Students</strong>{schoolSharing.students.map(student=><span key={student.id}>{student.displayName}</span>)}</div>
        </details>}
        
        </>}
      {replacementBook&&<div className="bk-substitution-line"><span><Replace size={14}/> Substitute</span><ResourceCover book={replacementBook} mini/><strong>{replacementBook.title}</strong><button type="button" className="planning-icon-control pd-row-tool pd-mini-info-action" aria-label="Change substitute" onClick={()=>setSubstitution({resourceId:book.id,courseId:decisionCourseId,topicId:decisionTopicId})}><Pencil size={14}/></button><button type="button" className="planning-icon-control pd-row-tool pd-mini-info-action" aria-label="Remove substitution" onClick={()=>void undoSubstitution()}>×</button>{undoError&&<small role="alert">{undoError}</small>}</div>}
      {!ledger?<div className="bk-responsive-scope-links">
        {!ledger&& !showSummary && <p className="bk-book-compact-scope">
          Scope: {bookTermSummary(book)}
        </p>}
      {showDetails&&!ledger&&<p className="bk-book-scope-only bk-scope-before-links">Scope: {bookTermSummary(book)}</p>}

        <div className="bk-links-narrow">{visibleLinks.length>0 && !fullLedger &&
            <div className="bk-book-heading-links bk-book-links" aria-label="Resource links">
              {visibleLinks.map((link,i)=><a key={i} href={link.url}
                target="_blank" rel="noopener noreferrer">
                <ExternalLink size={12} aria-hidden="true"/>{link.label}
              </a>)}
            </div>}</div>
      </div>:<>{visibleLinks.length>0 && !fullLedger &&
            <div className="bk-book-heading-links bk-book-links" aria-label="Resource links">
              {visibleLinks.map((link,i)=><a key={i} href={link.url}
                target="_blank" rel="noopener noreferrer">
                <ExternalLink size={12} aria-hidden="true"/>{link.label}
              </a>)}
            </div>}</>}
      {showDetails && <div className="bk-book-description">
      {hasRationale && <div className="bk-book-rationale">
          <div className="bk-book-rationale-head">
            {book.rationale || additionalRationales.length>0
              ? <strong>{customDefinition?"Personal notes":"Why we recommend it"}</strong> : <span />}
            {ledger&&<span className="bk-book-scope">Scope: {bookTermSummary(book)}</span>}
          </div>
          {book.rationale && <p>{book.rationale}</p>}
          {additionalRationales.map((text,i)=><p key={i} className="bk-book-extra-rationale">{text}</p>)}
        </div>}
      {!hasRationale && ledger && <p className="bk-book-scope-only">Scope: {bookTermSummary(book)}</p>}
      {(hasDetailedPrimary||sharedDetails||(!showShared&&!mini&&showLocation&&book.uses.length>0)) &&
        <div className={"bk-book-facts" + (sharedDetails?" has-shared":"") +
          (hasDetailedPrimary?" has-primary":"")}>
          {hasDetailedPrimary && <div className="bk-book-facts-primary">
            {publicNote && <div className="bk-book-planning-note">
              <strong>Note</strong><p>{publicNote}</p>
            </div>}
            {hasGuidance && <div className="bk-book-guidance">
              {(book.formats||book.save||book.print) && <div className="bk-book-formats-prep">
                {book.formats && <div className="bk-book-guidance-line">
                  <strong>Alt. Formats:</strong>
                  <span className="bk-book-format-chips">
                    {book.formats.split(",").map(format=>
                      <span key={format} className="bk-book-format">{format.trim()}</span>)}
                  </span>
                </div>}
                {(book.save||book.print) && <div className="bk-book-guidance-line">
                  <strong>Preparation:</strong>
                  <span>{[book.save?"Save":"",book.print?"Print":""]
                    .filter(Boolean).join(" · ")}</span>
                </div>}
              </div>}
              {book.maySub && <div className="bk-book-guidance-line bk-book-may-sub">
                <strong>➜ May sub</strong><span>{book.maySub}</span>
              </div>}
              {memberView && (memberResource?.discount||memberResource?.discountCode) &&
                <div className="bk-book-guidance-line bk-book-discount">
                  <strong>Discount:</strong>
                  {memberResource?.discount && <span>{memberResource?.discount}</span>}
                  {memberResource?.discountCode && <span>
                    <strong>Code:</strong> {memberResource?.discountCode}
                  </span>}
                </div>}
            </div>}
            {hasPublicMemberNote && <p className="bk-book-member-note">
              Resource available to Alveary members only.
            </p>}
          </div>}
          {sharedDetails}
          {!showShared&&!mini&&showLocation&&book.uses.length>0 &&
            <div className="bk-book-usages">
              <strong>Used with</strong><span>{locations.join(" · ")}</span>
            </div>}
        </div>}
      {/* When a field or link is absent, it takes up no space at all. */}
      </div>}
      {canPrepare&&planningView&&!ledger&&<BookPreparationLines {...prepProps}/>}
      {!mini && density !== "detailed" && <button type="button" className="bk-view-details"
        aria-expanded={showDetails} aria-label={(showDetails?"Hide":"View")+" details for "+book.title}
        onClick={toggleDetails}>
        {showDetails?"Hide Details":"View Details"}
      </button>}
      </div>
      {fullLedger&&<div className="bk-full-links">{visibleLinks.length>0 &&
            <div className="bk-book-heading-links bk-book-links" aria-label="Resource links">
              {visibleLinks.map((link,i)=><a key={i} href={link.url}
                target="_blank" rel="noopener noreferrer">
                <ExternalLink size={12} aria-hidden="true"/>{link.label}
              </a>)}
            </div>}</div>}
      {statusControl && <div className="bk-book-actions">
        {effectiveSubstitutions.length===1&&<><button type="button" className="planning-icon-control pd-row-tool pd-mini-info-action" title="Change substitute" aria-label="Change substitute" onClick={()=>{const u=effectiveSubstitutions[0];setSubstitution({resourceId:u.replacesResourceId!,courseId:u.courseId,topicId:u.topicId});}}><Pencil size={14}/></button><button type="button" className="planning-icon-control pd-row-tool pd-mini-info-action" title="Restore original recommendation" aria-label="Remove substitution" onClick={()=>void undoSubstitution(effectiveSubstitutions[0])}>×</button></>}
        {effectiveSubstitutions.length===0&&editControl}
        {mini && !fullLedger && <button type="button" className="planning-icon-control pd-row-tool pd-mini-info-action bk-mini-info"
          aria-expanded={showDetails} aria-label={(showDetails?"Hide":"View")+" details for "+book.title}
          title={showDetails?"Hide details":"View details"} onClick={toggleDetails}>
          <Info size={15} aria-hidden="true"/>
        </button>}
        {(!fullLedger||!showPreparation)&&preparationControl}
        {statusControl}
        {fullLedger&&canPrepare&&(showPreparation||showCosts)&&<button type="button" className="planning-icon-control pd-row-tool bk-full-add-format" title="Add format" aria-label={"Add format for "+book.title} onClick={addPreparation}><Plus size={14} aria-hidden="true"/></button>}
      </div>}

      {ledger&&(!fullLedger||showConnections||showTerms||showDetails)&&<div className="bk-ledger-metadata-row"><BookLedgerConnections connections={fullLedger&&!showConnections&&!showDetails?undefined:schoolSharing} fallbackPaths={fullLedger&&!showConnections&&!showDetails?[]:consolidatedContexts?.map(c=>c.path)??[]} visible={showConnections||showDetails} fullColumns={fullLedger&&!showDetails} showCourses={!fullLedger||showCourses||showDetails} showStudents={!fullLedger||showStudents||showDetails} trailing={(showTerms||fullLedger&&showDetails)&&<div className="bk-ledger-terms" role="group" aria-label={"Terms needed: "+bookTermSummary(book)}>
              <CalendarDays size={14} aria-hidden="true"/>
              <span className="bk-ledger-term-label" title={bookTermSummary(book)}>{bookLedgerTermLabel(book)}</span>
            </div>}/></div>}
      {canPrepare&&ledger&&(showPreparation||showCosts)&&<div className="bk-ledger-preparation"><BookPreparationLines {...prepProps} showCosts={showCosts} showPreparation={showPreparation} hideAdd={fullLedger} formatIds={showDetails?undefined:preparationFormatIds}/></div>}
    </div>
    {substitution&&<BookSubstitutionEditor target={substitution} onClose={()=>setSubstitution(null)}/>}
    {(assigning||acquiring)&&<dialog ref={assignmentDialog} className={"bk-course-assignment-dialog"+(acquiring?" is-acquiring":"")} onCancel={e=>{e.preventDefault();setAssigning(false);setAcquiring(false);}}><header><strong>{associatedCourse?.title??"Assign course"}</strong><button type="button" className="planning-icon-control" onClick={()=>{setAssigning(false);setAcquiring(false);}} aria-label="Close assignment">×</button></header>{acquiring?<div className="bk-associated-acquisition"><strong>{book.title}</strong><p>What is the status of this book?</p>{canDecide&&decisionCourseId?<BookAcquisitionChoices value="use" onChange={value=>{if(value!=="use")chooseBook(decisionCourseId,decisionTopicId,value);setAcquiring(false);}}/>:<><p role="status">Assign at least one student to use this book in your school plan.</p><button type="button" className="bk-acquisition-later" onClick={()=>setAcquiring(false)}>Decide later</button></>}</div>:assignmentCourse?<StudentAssignmentEditor course={assignmentCourse} topicId={decisionTopicId??undefined} onClose={()=>{setAssigning(false);setAcquiring(true);}} onCancel={()=>setAssigning(false)}/>:<p role="status">Preparing course…</p>}</dialog>}
  </article>;
}
