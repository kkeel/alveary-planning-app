import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const bookCatalog=JSON.parse(read("tests/fixtures/catalog-resources-preview.json"));
const covers=JSON.parse(read("app/books/book-cover-map.json"));
const resourceIds=new Set(bookCatalog.resources.map(book=>book.id));
const mapped=Object.entries(covers.legacyResourceIds);
assert.equal(bookCatalog.resources.length,345);
assert.equal(mapped.length,317,"Exact title+edition cover matches should stay reviewed");
assert.equal(covers.imageBase,"https://planning.alveary.org/img/resources/");
assert.ok(mapped.every(([current,legacy])=>resourceIds.has(current)&&
  /^rec[A-Za-z0-9]+$/.test(legacy)));
assert.ok(Array.isArray(covers.newCoverIds));
const manifest=JSON.parse(read("public/book-covers/manifest.json"));
assert.equal(new Set(covers.newCoverIds).size,covers.newCoverIds.length);
assert.ok(covers.newCoverIds.every(id=>/^rec[A-Za-z0-9]{14}$/.test(id)&&manifest[id]?.attachmentId&&existsSync(new URL("../public/book-covers/"+id+".webp",import.meta.url))));
assert.ok(covers.newCoverIds.length<=covers.totalBookCount);
// Canonical cover sync may include resources not yet in the old static preview.

assert.ok(!JSON.stringify(covers).includes("airtableusercontent.com"),
  "Never persist expiring Airtable URLs into public image maps");

const row=read("app/books/BookResourceRow.tsx");
const css=read("app/books/book-planning.css");
const page=read("app/books/page.tsx");
const desk=read("app/components/PlanningDesk.tsx");
const publisher=read("tools/sync-book-covers-from-airtable.mjs");

const cover=read("app/books/ResourceCover.tsx");
assert.ok(cover.includes("book-cover-map.json"));
assert.ok(cover.includes("subjectColor"));
assert.doesNotMatch(cover,/legacyResourceIds|covers\.imageBase|planning\.alveary\.org/);
assert.ok(cover.includes("bk-generated-cover"));
assert.ok(row.includes("book.memberOnly ? [] : book.links"));
assert.ok(row.includes("Why we recommend it"));
assert.ok(css.includes(".bk-book-rationale-head"));
assert.ok(row.includes("book.rationale"));
assert.ok(row.includes("ResourceCover book={book}"));
assert.match(cover,/local\s*\?\s*"\/book-covers\/"/);
assert.ok(cover.includes('loading="lazy"'));
assert.ok(page.includes('import "../courses/course-explorer.css";'),
  "Book List directly loads shared controls even on a fresh visit");
assert.ok(page.includes('className="cx-mode-switch"'));
assert.ok(page.includes('className="cx-toolbar-sticky bk-list-toolbar"'));
assert.ok(page.includes('<DetailViewSwitch label="Book List"'));
assert.ok(page.includes('className={"cx-toolbar-tools"'));
assert.ok(page.indexOf('<DetailViewSwitch label="Book List"') <
  page.indexOf('id="bk-toolbar-filter-tools"'),
  "Density belongs beside List/Planning, before the search filters");
assert.ok(page.includes('desk.setGrades(current=>'));
assert.ok(page.includes('desk.setCountry(option.id)'));
assert.ok(page.includes('aria-expanded={gradesOpen}'));
assert.ok(!page.includes('bk-results-note'),
  "Do not confront members with a daunting total before their books");
assert.ok(!page.includes("bk-catalog-secondary"),"Avoid a second tier of Book List controls");
assert.doesNotMatch(css,/\.pd-wrapper\.is-books \.pd-desk \.pd-body\s*\{/,
  "Books must inherit the common desk body alignment");
assert.match(read("app/books/BookLedgerToolbar.tsx"), /desk.toggleBookDisplay\(field\)/);
assert.doesNotMatch(desk, /<DetailViewSwitch label="My Books"/);
const display=read("app/books/BookDisplayControls.tsx");
const preferences=read("app/components/PlanningDeskContext.tsx");
for(const id of ["preparation","connections","terms"])assert.ok(display.includes('id:"'+id+'"'));
assert.match(display,/aria-pressed=\{desk.bookDisplay.includes\(id\)\}/);
assert.match(display,/desk.toggleBookDisplay\(/);
assert.match(preferences,/bookFocusDisplays:normalizeBookFocusDisplays\(saved.bookFocusDisplays,saved.bookDisplay\)/);
assert.match(preferences,/bookDisplay:v.bookFocusDisplays\[tab\]/);
assert.match(preferences,/bookFocusDisplays:\{\.\.\.v.bookFocusDisplays,\[v.bookTab\]:next\}/);
assert.match(row,/\(showPreparation\|\|showCosts\)&&<div className="bk-ledger-preparation"/);
assert.doesNotMatch(row,/!showPreparation&&<div className="bk-ledger-preparation"/);
assert.match(row,/displayPreparation\|\|localPreparation/);
assert.match(row,/onView:mini&&planningView\?revealPreparation/);
assert.ok(desk.includes('onBooks ? " is-books" : ""'));
assert.ok(!desk.includes('> Back to Course List'),
  "Do not render a duplicate course link inside the Book mini desk");
assert.ok(publisher.includes("AIRTABLE_PAT"));
assert.ok(publisher.includes("attachment.id"));
assert.ok(!publisher.includes('AIRTABLE_PAT || "'),
  "Never ship fallback Airtable API credentials");
console.log("Book List visual foundation, GitHub covers, mini margins and protected links verified.");

// Primary scope navigation belongs to the heading; a quiet sticky action remains available while scrolling.
const heading=page.slice(page.indexOf('<header className="cx-heading bk-list-heading">'),page.indexOf('<div className="cx-toolbar-sticky bk-list-toolbar"'));
assert.doesNotMatch(heading,/bk-browse-switch|href="\/courses"/);
assert.match(heading,/signedIn && mode==="browse" && !requestedId && <button[^>]+className="bk-scope-destination"/);
assert.match(heading,/View Full Book List/);
assert.match(heading,/signedInScope==="school" \? "My Books" : "Book List"/);
assert.ok(heading.indexOf('className="bk-heading-copy"') < heading.indexOf('className="bk-scope-destination"'));
assert.ok(heading.indexOf('</p>') < heading.indexOf('className="bk-scope-destination"'));
assert.match(css,/\.bk-heading-title-row\s*\{[^}]*flex-direction:column/);
assert.match(heading,/Return to My Books/);
const toolbar=page.slice(page.indexOf('<div className="cx-toolbar-sticky bk-list-toolbar"'));
assert.doesNotMatch(toolbar,/className="bk-scope-destination"/);
assert.match(toolbar,/className="bk-browse-switch"[^>]+onClick=\{signedInScope==="school"\?browseBookList:returnToMyBooks\}/);
assert.doesNotMatch(toolbar,/className="cx-search"/);
assert.match(toolbar,/className="cx-narrow-search"/);
assert.match(page,/const query=desk.bookSearch/);
const shell=read("app/components/AppShell.tsx");
assert.match(shell,/contextualBookSearch.*activePath === "\/books"/);
assert.match(shell,/contextualBookSearch \? bookSearch : search/);
assert.match(shell,/Clear book search/);
assert.match(css,/\.bk-heading-title-row\s*\{[^}]*align-items:flex-start/);
assert.match(css,/\.bk-list-heading:has\(\.bk-scope-destination\)\s*\{[^}]*margin-bottom:14px/);
assert.match(css,/\.bk-scope-destination\s*\{[^}]*margin-left:0/);
assert.match(heading,/ref=\{scopeDestinationRef\}/);
assert.match(toolbar,/signedIn && !requestedId && showStickyScope && <button/);
assert.match(page,/setShowStickyScope\(button\.getBoundingClientRect\(\)\.bottom<=top\)/);
assert.match(page,/window\.addEventListener\("scroll",schedule,true\)/);
assert.match(page,/window\.removeEventListener\("scroll",schedule,true\)/);
assert.match(css,/@container \(max-width:460px\)/);

// Both entry points into the catalog intentionally reset all list filters.
const browse=page.slice(page.indexOf("function browseBookList()"),page.indexOf("function returnToMyBooks()"));
for(const reset of ['desk.setGrades([])','desk.setCountry("all")','setSubject("")','setQuery("")','setTerm("all")','desk.setBookScope("all")']) assert.ok(browse.includes(reset));
assert.match(page,/onClick=\{browseBookList\}>View Full Book List/);
assert.match(page,/onClick=\{signedInScope==="school"\?browseBookList:returnToMyBooks\}/);
assert.match(page,/myBooksFilters\.current=null/);

// Adding scope must not redistribute the shared List/Planning and density
// controls. Transfer the Course List's trailing auto margin to the wrapper.
assert.match(css,/\.bk-detail-scope-controls\s*\{[^}]*margin-right:auto;/);
assert.match(css,/\.bk-detail-scope-controls \.pd-detail-switch\s*\{\s*margin-right:0;/);
