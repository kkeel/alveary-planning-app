import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const file = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const catalog = JSON.parse(file("tests/fixtures/catalog-preview.json"));
const books = file("app/books/page.tsx");
const bookContent = file("app/books/BookPlanningContent.tsx");
const desk = file("app/components/PlanningDesk.tsx");
const context = file("app/components/PlanningDeskContext.tsx");
const shell = file("app/components/AppShell.tsx");
const topics = file("app/components/CourseTopicReview.tsx");

assert.match(books, /useSearchParams/);
assert.match(books, /requestedId = params.get\("course"\)/);
assert.match(books, /requestedTopicId = params.get\("topic"\)/);
assert.match(books, /childTopics\.some\(t=>t\.id===requestedTopicId\)/);
assert.match(books, /Clear focus/);
assert.match(books, /Suspense/);
assert.match(books, /buildBookCourseGroups\(resources,courses/);
assert.match(books, /focusCourseId:focusError/);
assert.match(books, /BookCourseHierarchy/);
assert.match(context, /bookMode: "browse" \| "plan"/);
assert.match(context, /type BookFocus = "books" \| "preparation" \| "budget"/);
assert.match(context, /bookMode: saved\.bookMode === "plan"/);
assert.match(context, /bookTab: saved\.bookTab === "budget"/);
assert.match(shell, /activePath === "\/books" && bookMode === "browse"/);
assert.match(desk, /onBooks \? <BookPlanningContent\/>/);
assert.match(desk, /onBooks \? "Book Planning Desk sections"/);
assert.match(desk, /<BookPlanningContent variant="full"/);
assert.match(desk, /if \(onBooks\) desk\.setBookMode\("plan"\)/);
assert.match(topics, /encodeURIComponent\(parent\.id\).*encodeURIComponent\(topic\.id\)/s);
assert.match(bookContent, /plan\.courses\.filter\(saved=>saved\.stage==="planned"\)/);
assert.match(bookContent, /buildBookCourseGroups\(resources,courses/);
assert.match(bookContent, /booksFromCourseGroups\(grouped\)/);
assert.match(bookContent, /pd-subject-heading/);
assert.match(bookContent, /subjectColor\(section.subject\)/);
assert.match(bookContent, /group\.topics\.map/);
assert.doesNotMatch(bookContent,/Not entered yet|Not available yet/);
assert.doesNotMatch(bookContent, /Math\.random|mockPurchase|fakePrice/);

// Verify deep-link identities against actual 2027–28 data, including
// a topic shared by more than one combined course.
const byEdition = new Map(catalog.courses.map(c => [c.editionId, c]));
const byId = new Map(catalog.courses.map(c => [c.id, c]));
const connections = new Map();
for (const link of catalog.topicLinks) {
  const parent = byEdition.get(link.parentEditionId);
  const child = byEdition.get(link.childEditionId);
  assert.ok(parent && child, "Every link resolves in this draft snapshot");
  assert.ok(child.type === "Topic" || child.type === "Single-Topic Course",
    "A combined course may explicitly link a single-topic edition");
  assert.ok(byId.has(parent.id) && byId.has(child.id));
  const parents = connections.get(child.id) ?? new Set();
  parents.add(parent.id);
  connections.set(child.id, parents);
}
assert.ok([...connections.values()].some(parents => parents.size >= 2),
  "Shared-topic parent context must be preserved");
console.log("Book List planning shell and shared-topic deep-link contract checks passed.");

assert.match(desk,/\{!onBooks&&<div className="pd-header-density">/);
assert.match(file("app/books/BookLedgerToolbar.tsx"),/onTermChange=\{desk.setBookTerm\}/);
assert.doesNotMatch(bookContent,/if\(variant==="portable"\)return <div className="bp-mini-content">\s*\{termControl\}/);

assert.match(bookContent,/bp-desk-course-content/);
assert.match(bookContent,/bp-desk-topic-content/);
assert.match(bookContent,/openBook===key/);
assert.doesNotMatch(bookContent,/hiddenBooks/);

// Rails identify the closest curriculum parent, never an enclosing course plus topic.
const bookCss=file("app/books/book-planning.css");
assert.match(bookContent,/group\.directBooks\.length>0&&<div className="bp-desk-direct-books">/);
assert.match(bookCss,/\.bp-mini-content \.bp-desk-direct-books,\s*\.bp-mini-content \.bp-desk-topic-content\s*\{[^}]*border-left:4px solid var\(--pd-subject-edge\)/);
assert.doesNotMatch(bookCss,/\.bp-mini-content \.bp-desk-course-content\s*\{[^}]*border-left/);

import {bookContextsFromGroups,booksFromCourseGroups} from "../app/books/book-course-groups.mjs";
const sharedBook={id:"one",title:"One",uses:[{assignmentId:"a"}]};
const combined={sections:[{courses:[{course:{id:"c1",title:"First"},directBooks:[sharedBook],topics:[]},{course:{id:"c2",title:"Second"},directBooks:[],topics:[{topic:{id:"t",title:"Topic"},books:[sharedBook]}]}]}]};
assert.equal(booksFromCourseGroups(combined).length,1);
assert.deepEqual(bookContextsFromGroups(combined).get("one").map(c=>[c.courseId,c.topicId,c.path]),[["c1",null,"First"],["c2","t","Second › Topic"]]);
assert.match(bookContent,/desk.bookOrganize==="book"&&!desk.bookPreparationFocus/);
assert.match(desk,/desk.setBookTab\("preparation"\)/);
assert.match(bookContent,/const ledger=<div[\s\S]*?<BookLedgerOverview[\s\S]*?\{bookContent\}/);
assert.doesNotMatch(books,/bp-header-organize/);
assert.match(file("app/books/BookStatusEditor.tsx"),/if\(needsContext&&!selected\)return/);

const explorerCss=file("app/courses/course-explorer.css");
assert.match(explorerCss,/select\.cx-subject-select \{[^}]*appearance: none;[^}]*background-position: right 8px center;/);


import {studentBookGroups,sharedBookConnections} from "../app/books/book-student-groups.mjs";
const studentFixture=[{id:"a",displayName:"A",gradeLevel:3},{id:"b",displayName:"B",gradeLevel:4}];
const studentCourses=[{courseId:"c1",stage:"planned",studentIds:["a"],topics:[],overrides:[]},{courseId:"c2",stage:"planned",studentIds:["a"],topics:[{topicId:"t",included:true}],overrides:[{topicId:"t",studentId:"a",assigned:false},{topicId:"t",studentId:"b",assigned:true}]}];
const studentCombined=studentBookGroups(combined,studentCourses,studentFixture);
assert.deepEqual(studentCombined.map(g=>[g.student.id,g.books.length,g.contexts.get("one").map(c=>c.path)]),[["a",1,["First"]],["b",1,["Second › Topic"]]]);
assert.deepEqual(studentBookGroups(combined,studentCourses,studentFixture,["b"]).map(g=>g.student.id),["b"]);
assert.deepEqual(sharedBookConnections(combined,studentCourses,studentFixture).get("one").students.map(s=>s.id),["a","b"]);
assert.match(bookContent,/desk.bookOrganize==="student"/);
assert.match(bookContent,/annualConfirmed\?sharedBookConnections/);

import {preparationBookGroups} from "../app/books/book-preparation-groups.mjs";
const prepViewBooks=[{id:"a"},{id:"b"},{id:"c"}];
const prepViewRecords=[{resourceId:"a",formats:[{id:"physical-a",format:"physical",method:"purchase",ready:false,tasks:[{action:"purchase",progress:"ordered"}]},{id:"pdf-a",format:"pdf",method:"undecided",ready:false,tasks:[{action:"print",progress:"pending"}]}]},{resourceId:"b",quickReady:true,formats:[]}];
assert.deepEqual(preparationBookGroups(prepViewBooks,prepViewRecords).map(g=>[g.id,g.books.map(b=>b.id)]),[["purchase",["a"]],["print",["a"]],["unset",["b","c"]]]);
assert.deepEqual(preparationBookGroups(prepViewBooks,prepViewRecords,{formats:["pdf"]}).map(g=>g.id),["print"]);
assert.match(bookContent,/desk.bookOrganize==="preparation"/);

assert.deepEqual(preparationBookGroups(prepViewBooks,prepViewRecords,{},"status").map(g=>[g.id,g.books.map(b=>b.id)]),[["unset",["c"]],["not-ready",["a"]],["ordered",["a"]],["ready",["b"]]]);
assert.deepEqual(preparationBookGroups(prepViewBooks,prepViewRecords).find(g=>g.id==="purchase").formatIds.get("a"),["physical-a"]);
assert.deepEqual(preparationBookGroups(prepViewBooks,prepViewRecords,{},"status").find(g=>g.id==="not-ready").formatIds.get("a"),["pdf-a"]);
const readyPurchase=[{resourceId:"a",formats:[{...prepViewRecords[0].formats[0],ready:true}]}];
assert.equal(preparationBookGroups([prepViewBooks[0]],readyPurchase)[0].id,"purchase");
assert.equal(preparationBookGroups([prepViewBooks[0]],readyPurchase,{},"status")[0].id,"ready");
assert.match(bookContent,/preparationFormatIds=\{formatIds.get\(book.id\)\}/);

assert.match(bookContent,/byStatus\?statusColors\[id as ReadinessStatus\]/);
assert.match(bookContent,/byStatus\?readinessIcons\[id as ReadinessStatus\]:methodIcons\[id\]/);

assert.match(bookCss,/\.bp-mini-focus-tabs \{ grid-template-columns:repeat\(3,minmax\(0,1fr\)\); container-type:inline-size/);
assert.match(bookCss,/@container \(max-width: 290px\) \{ \.bp-mini-focus-tabs button \.bp-focus-label \{ display:none/);
for(const label of ["Books","Preparation","Budget"])assert.ok(desk.includes('aria-label="'+label+'" title="'+label+'"'));

import {ledgerOverviewItems,ledgerQuickMatch} from "../app/books/book-ledger-overview.mjs";
const summaryFixture=ledgerOverviewItems([{id:"x"},{id:"x"},{id:"y"}],[{resourceId:"x",formats:[{id:"p",method:"purchase",ready:false,quantity:2,unitPriceCents:1200,tasks:[{action:"purchase",progress:"pending"}]},{id:"s",method:"undecided",ready:true,tasks:[{action:"save",progress:"saved"}]}]}],{});
assert.equal(summaryFixture.length,3);
assert.equal(summaryFixture.filter(i=>ledgerQuickMatch(i,"purchase"))[0].estimate,2400);
assert.equal(summaryFixture.filter(i=>ledgerQuickMatch(i,"ready")).length,1);
assert.equal(summaryFixture.filter(i=>ledgerQuickMatch(i,"planning")).length,1);

const ledgerToolbar=file("app/books/BookLedgerToolbar.tsx");
const ledgerOverview=file("app/books/BookLedgerOverview.tsx");
assert.match(ledgerToolbar,/ArrowDownUp size=/);
assert.match(ledgerToolbar,/Settings2 size=/);
assert.match(ledgerToolbar,/BookPersonalFilter compactTrigger/);
assert.match(ledgerOverview,/breakdown.filter\(s=>count\(s.key\)>0\)/);
assert.match(bookCss,/\.bp-overview-sticky \{ position:sticky/);
assert.match(bookContent,/controls=\{<BookLedgerToolbar/);

assert.match(bookCss,/\.bp-overview-toolbar \{ display:flex/);
assert.match(bookCss,/\.bp-ledger-toolbar \{ display:flex/);
assert.match(ledgerToolbar,/FloatingChoiceMenu open=/);

// The sticky overview must cover the scrollport from its very first pixel.
assert.match(bookCss,/\.pd-desk \.pd-body:has\(> \.bp-mini-content\) \{ padding-top:0;/);
assert.match(bookCss,/\.bp-overview-sticky \{ position:sticky; top:0;[^}]*background:var\(--bk-white\)/);

assert.match(bookCss,/\.bp-ledger-menu\.floating-choice-menu \{ background:#fbfbf9;/);
assert.match(bookCss,/\.bp-mini-content > \.bp-section \{ padding-top:10px;/);
assert.match(ledgerOverview,/else if\(overviewAway\)\{scroller\?\.scrollTo/);
assert.match(ledgerOverview,/aria-expanded=\{available&&!collapsed&&!overviewAway\}/);

assert.match(ledgerOverview,/Total projected cost/);
assert.match(ledgerOverview,/key:"spent",label:"Spent"/);
assert.match(ledgerOverview,/key:"cart",label:"In Cart"/);
assert.match(ledgerOverview,/key:"remaining",label:"Still to buy"/);
assert.doesNotMatch(ledgerOverview,/Known estimate/);

assert.match(bookContent,/if\(variant==="portable"\)return ledger/);
assert.match(bookContent,/\{ledger\}/);
assert.match(books,/key:"preparation",label:"Preparation"/);
assert.doesNotMatch(bookContent,/<DetailViewSwitch/);
assert.doesNotMatch(bookContent,/budgetContent|relatedOpen/);

assert.match(books,/mode==="plan" \? "Planning Desk"/);
assert.match(books,/key:"budget",label:"Budget",Icon:DollarSign/);
assert.doesNotMatch(bookContent,/<h2>Book Planning<\/h2>/);
assert.match(books,/id="bk-full-overview-slot"/);
assert.match(ledgerOverview,/createPortal\(heading,slot\)/);

assert.match(bookContent,/bp-ledger-column-head/);
assert.match(bookContent,/data-ledger-prep=\{showPrep\}/);
assert.match(bookCss,/@container \(min-width:0px\)/);
assert.match(bookCss,/grid-template-columns:28px var\(--bp-resource-track\)/);

assert.match(bookContent,/full\?<div className="bp-sheet-scroll"/);
assert.match(bookContent,/data-frozen=\{freezeResource\} data-slim=\{sheetNarrow\}/);
assert.match(bookContent,/data-narrow=\{sheetNarrow\}/);
assert.match(bookContent,/el\.clientWidth<sheetMinimum/);
assert.match(bookCss,/\.bp-full-ledger \.bp-sheet-scroll \{ overflow:visible; max-height:none/);
assert.match(bookCss,/\.bp-full-ledger \.bp-sheet-scroll\[data-narrow="true"\] \{ overflow:auto; max-height:min\(72svh,900px\); overscroll-behavior-y:auto/);
assert.match(bookCss,/\.bp-sheet-scroll\[data-narrow="false"\] \.bp-sheet-grid \.bp-ledger-column-head \{ top:var\(--bp-column-sticky-top,160px\)/);
assert.match(bookCss,/\.bp-full-ledger \.bp-sheet-grid \{ container-type:inline-size; min-width:var\(--bp-sheet-min\)/);
assert.match(bookCss,/\.bp-sheet-grid \.bp-ledger-column-head \{ top:0/);
