import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const catalog=JSON.parse(read("tests/fixtures/catalog-resources-preview.json"));
const notes=JSON.parse(read("app/books/public-resource-notes-preview.json"));
const row=read("app/books/BookResourceRow.tsx");
const css=read("app/books/book-planning.css");
const state=read("app/components/PlanningDeskContext.tsx");
const resources=new Set(catalog.resources.map(r=>r.id));

assert.equal(catalog.resources.length,345);
assert.equal(catalog.resources.filter(r=>r.memberOnly).length,43);
assert.equal(Object.keys(notes.notesByResourceId).length,177,
 "Only unchanged, previously publicly published source notes are allowed");
assert.ok(Object.entries(notes.notesByResourceId).every(([id,text])=>
 resources.has(id) && typeof text==="string" && text.trim().length>0),
 "Every published note must resolve to a current preview resource");
assert.ok(Object.values(notes.notesByResourceId).every(text=>
 !/(?:https?:\/\/|www\.)/i.test(text)),
 "No external URLs are allowed inside these public note fields");
assert.ok(catalog.resources.filter(r=>r.memberOnly).every(r=>r.links.length===0),
 "A member-only resource must never expose external public links");
assert.ok(catalog.resources.every(r=>!Object.hasOwn(r,"notes")),
 "Do not leak the unreviewed staging notes field into the public preview");

assert.match(state,/bookDetails: "detailed", bookDeskDetails: "topics", bookScope: "school"/,
 "Fresh Book List views show complete rationales; the mini desk starts Expanded");
assert.match(state,/saved\.bookDetails === "compact" \? "compact"/,
 "Existing intentional compact preferences must survive");
assert.match(state,/saved\.bookDetails === "detailed" \? "detailed"/,
 "Existing intentional detailed preferences must survive");
assert.match(row,/const defaultDetails = density === "detailed"/);
const page=read("app/books/page.tsx");
assert.match(page,/const \[publicDensity,setPublicDensity\] = useState<"compact"\|"topics"\|"detailed">\("detailed"\)/,
 "Public Explore must start in Detailed without inheriting stored member preferences");
assert.match(page,/signedIn \? desk\.bookDetails : publicDensity/,
 "Signed-in members keep their own saved detail preference");
assert.match(row,/<p>\{book\.rationale\}<\/p>/,
 "Full rationale text must render without a truncation transform");
assert.match(row,/publishedNotes\.notesByResourceId/);
assert.match(row,/<p>\{publicNote\}<\/p>/);
assert.match(row,/const showSummary = showDetails;/,
 "Compact and Expanded use identical book rows until full details are opened");
assert.doesNotMatch(row,/showSummary && !showDetails/,
 "Neither mode should automatically reveal rationale or notes");

assert.match(row,/book\.memberOnly \? \[\] : book\.links/);
assert.match(css,/\.bk-book-planning-note/);
assert.match(css,/\.bk-book-rationale p \{ line-height:1\.7; \}/);
// Only the closed, slim full-sheet resource TITLE may be clipped. Full
// rationales, notes and expanded titles must remain completely readable.
const slimTitleRule=/\.bp-full-ledger \.bp-sheet-grid\[data-slim=true\] \.bk-ledger-row\.is-ledger-closed \.bk-book-heading-text strong \{[^}]*-webkit-line-clamp:2;[^}]*\}/;
assert.match(css,slimTitleRule,"Slim closed resource titles have a two-line preview");
assert.doesNotMatch(css.replace(slimTitleRule,""),/-webkit-line-clamp/,
 "No other book content may be clipped");
assert.match(css,/\.bk-book-rationale-preview[^}]*white-space:pre-line/s);

assert.doesNotMatch(css,/\.bk-book-rationale p[^}]*-webkit-line-clamp/s,
 "Full rationales must never use the two-line preview's truncation");

const approved=new Set([
 "#596e5e","#7b8b7f","#9da89f","#bdc5bf",
 "#adb58f","#bec5a6","#ced3bc","#dee1d2",
 "#babbac","#cecfbd","#e0e1d2","#e8e9e2",
 "#f4eed9","#f6f2e1","#faf7ed","#fbfbf9",
 "#262b26","#3b413b","#505650","#666d66","#d2d6d2","#e5e8e5",
]);
// Only the explicitly approved acquisition palette may extend core colors,
// and only inside the corresponding status token declaration.
const statusPalette={use:["#e3e9df","#596e5e"],have:["#dcece7","#38786e"],need:["#f4ecd3","#8d722e"],borrow:["#e7e7f0","#696b8e"],not_using:["#e5e8e5","#666d66"]};
let coreCss=css;
for(const [status,[bg,ink]] of Object.entries(statusPalette)) {
 const declaration=`[data-book-status="${status}"] { --book-status-bg:${bg}; --book-status-ink:${ink}; }`;
 assert.ok(coreCss.includes(declaration),`Approved ${status} token declaration must exist`);
 coreCss=coreCss.replace(declaration,"");
}
const solidColors=(coreCss.match(/#[0-9a-fA-F]{6,8}\b/g)??[]).map(c=>c.toLowerCase());
assert.ok(solidColors.every(c=>approved.has(c)||c==="#262b2614"),
 "Book CSS must use only approved Alveary colors or a derived-alpha swatch");
for(const semantic of ["bk-ink","bk-muted","bk-sage","bk-line","bk-surface","bk-white","bk-olive"])
 assert.ok(css.includes("--"+semantic+":"));
assert.ok(css.includes(".bk-page, .pd-wrapper.is-books, .bp-full"),
 "Book palette overrides must not recolor Course List's established hierarchy");
console.log("Book content-first default, 177 vetted notes, approved Book-only palette and restricted URLs verified.");

assert.match(row,/visibleLinks.length>0/,"Compact keeps permitted purchase links");
assert.match(row,/!mini && density !== "detailed" && <button/);
assert.match(row,/!mini && coverRole/);
assert.match(row,/mini && !fullLedger && !statusControl && <button type="button" className="planning-icon-control pd-row-tool pd-mini-info-action bk-mini-info"/);
assert.match(row,/mini && !fullLedger && <button type="button" className="planning-icon-control pd-row-tool pd-mini-info-action bk-mini-info"/);
assert.match(row,/Hide Details":"View Details"/);

assert.match(row,/const ledger=mini&&planningView/);
assert.match(row,/\{visibleLinks\.length>0 && !fullLedger &&\s*<div className="bk-book-heading-links/,"Ledger keeps purchase links accessible when collapsed");
assert.match(row,/ledger&&\(!fullLedger\|\|showConnections\|\|showTerms\|\|showDetails\)&&<div className="bk-ledger-metadata-row"><BookLedgerConnections/);
assert.match(row,/visible=\{showConnections\|\|showDetails\}/);
const connectionComponent=read("app/books/BookLedgerConnections.tsx");
assert.match(connectionComponent,/paths.length>1\|\|students.length>1/);
assert.match(connectionComponent,/if\(!shared\)return trailing\?<div className="bk-ledger-metadata">\{trailing\}<\/div>:null/,"Unshared resources retain terms when connections are hidden");
assert.match(connectionComponent,/\.join\(", "\)/);
assert.match(css,/\.bk-ledger-connection-fields[^}]*flex-wrap:wrap/);
assert.match(row,/canPrepare&&ledger&&\(showPreparation\|\|showCosts\)&&<div className="bk-ledger-preparation"><BookPreparationLines/);

assert.match(row,/formatIds=\{showDetails\?undefined:preparationFormatIds\}/,"Expanded resource details restore all preparation lines");

assert.match(row,/trailing=\{\(showTerms\|\|fullLedger&&showDetails\)&&/,"Terms remain visible when selected or when full ledger details are expanded");
assert.match(row,/bk-ledger-term-label/);
assert.match(row,/bookLedgerTermLabel\(book\)/);
assert.match(css,/\.bk-ledger-metadata \{[^}]*flex-wrap:wrap/);
assert.match(css,/\.bk-ledger-terms \{[^}]*margin-left:auto/);

assert.match(css,/\.bk-ledger-metadata-row \{ grid-column:2 \/ -1; min-width:0; \}/);
assert.ok(row.indexOf('className="bk-ledger-metadata-row"') < row.indexOf('className="bk-ledger-preparation"'));

import {bookLedgerTermLabel} from "../app/books/book-relationships.mjs";
for(const [terms,label] of [[[],"—"],[[1],"T1"],[[2],"T2"],[[3],"T3"],[[1,2],"T1-2"],[[2,3],"T2-3"],[[1,3],"T1, T3"],[[1,2,3],"All year"]])assert.equal(bookLedgerTermLabel({uses:[Object.fromEntries(terms.map(t=>["term"+t,"Full Term"]))]}),label);
const inlineCost=read("app/books/BookInlineCost.tsx");
assert.match(inlineCost,/begin\("quantity"\)/);
assert.match(inlineCost,/begin\("price"\)/);
assert.match(inlineCost,/money\(q\*p\)/);
assert.match(css,/\.bk-inline-cost-expression,\.bk-inline-price-input \{[^}]*white-space:nowrap/);

assert.match(row,/bk-full-byline/);
assert.match(row,/bk-full-add-format/);
assert.match(row,/bk-full-links/);
assert.match(row,/hideAdd=\{fullLedger\}/);
assert.match(css,/\.bp-full-ledger \.bp-col-cost-head,\.bp-full-ledger \.bk-inline-cost/);
