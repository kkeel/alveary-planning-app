import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const row=readFileSync(new URL("../app/books/BookResourceRow.tsx",import.meta.url),"utf8");
const editor=readFileSync(new URL("../app/books/BookStatusEditor.tsx",import.meta.url),"utf8");
const css=readFileSync(new URL("../app/books/book-planning.css",import.meta.url),"utf8");
assert.ok(row.indexOf('className="bk-book-actions"')>row.indexOf('className="bk-book-description"'));
assert.match(row,/has-book-actions/);
assert.match(editor,/const displayStatus=status==="use"\?"unreviewed":status;/);
assert.match(editor,/data-book-status=\{displayStatus\}/);
assert.match(editor,/resourceDecisionIcons\[displayStatus\]/);
assert.match(editor,/Acquisition not decided/);
assert.match(editor,/filter\(option=>option.value!=="use"\)/);
for(const status of ["use","have","need","borrow","not_using"])assert.ok(css.includes('[data-book-status="'+status+'"]'));
assert.match(css,/\.bk-book-line\.has-book-actions\s*\{\s*grid-template-columns:64px minmax\(0,1fr\) auto/);
assert.match(css,/\.bk-book-line\.has-book-actions \.bk-book-rationale\s*\{\s*max-width:none/);

assert.match(css,/\.bk-book-line\.has-book-actions \.bk-book-heading-links\s*\{\s*margin-left:auto; justify-content:flex-end;/,"Main book list links stay right aligned");
assert.match(css,/\.bp-mini-content \.bk-book-line\.has-book-actions \.bk-book-heading-links\s*\{\s*margin-left:0; justify-content:flex-start;/,"Mini desk links align left beneath book title");
