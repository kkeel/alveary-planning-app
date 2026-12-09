import assert from "node:assert/strict";
import {applyPreparation,isPreparationReady,taskComplete,preparationSummary,preparationDetails,validPreparationSnapshot} from "../app/books/book-preparation.mjs";
let rows=[];
const change=(command)=>{rows=applyPreparation(rows,"book",command);assert.ok(validPreparationSnapshot(rows));};
change({action:"resource_ready",ready:true});
assert.equal(isPreparationReady(rows[0]),true);
change({action:"add_format",formatId:"physical",format:"physical"});
assert.equal(isPreparationReady(rows[0]),false);
change({action:"set_method",formatId:"physical",method:"purchase"});
change({action:"set_task",formatId:"physical",task:"purchase",progress:"ordered"});
assert.equal(preparationSummary(rows[0]),"ordered");
change({action:"add_format",formatId:"audio",format:"audio"});
change({action:"set_method",formatId:"audio",method:"borrow"});
change({action:"set_task",formatId:"audio",task:"request",progress:"requested"});
assert.equal(rows[0].formats[0].tasks[0].progress,"ordered");
change({action:"resource_ready",ready:true});
assert.equal(isPreparationReady(rows[0]),true);
assert.equal(rows[0].formats[0].tasks[0].progress,"ordered","Ready must not invent receipt");
change({action:"set_task",formatId:"audio",task:"request",progress:"received"});
assert.equal(rows[0].formats[0].ready,true);
assert.equal(rows[0].formats[1].ready,false);
assert.equal(preparationSummary(rows[0]),"mixed");
change({action:"format_ready",formatId:"audio",ready:true});
assert.equal(isPreparationReady(rows[0]),true);
change({action:"remove_format",formatId:"audio"});
assert.equal(rows[0].formats.length,1);
assert.equal(taskComplete({action:"print",progress:"printed"}),true);
assert.equal(taskComplete({action:"print",progress:"ordered"}),false);
assert.equal(validPreparationSnapshot([{...rows[0],formats:[{...rows[0].formats[0],tasks:[{action:"print",progress:"ordered"}]}]}]),false);
assert.equal(validPreparationSnapshot(null),false);
console.log("Book preparation: independent formats, quick Ready, valid task states and reopening passed.");

import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const row=read("app/books/BookResourceRow.tsx");
const editor=read("app/books/BookPreparationEditor.tsx");
assert.match(row,/canPrepare=Boolean\(canDecide&&plan.bookPreparation&&status!=="unreviewed"&&status!=="not_using"/);
assert.match(row,/\{\(!fullLedger\|\|!showPreparation\)&&preparationControl\}\s*\{statusControl\}/,"Keep preparation summary when inline preparation is hidden, and always retain book choice");
assert.doesNotMatch(editor,/FloatingChoiceMenu/);
assert.match(editor,/onView\(\);else onAdd\(\)/);
assert.match(editor,/taskProgress\[t.action\]/);
assert.match(row,/crypto\.randomUUID\(\)/);
assert.doesNotMatch(editor,/studentIds|localStorage/);

change({action:"add_default",formatId:"new"});
assert.equal(rows[0].formats.find(f=>f.id==="new").method,"purchase");
assert.equal(rows[0].formats.find(f=>f.id==="new").tasks[0].progress,"pending");
change({action:"set_format",formatId:"new",format:"pdf"});
change({action:"replace_task",formatId:"new",previousTask:"purchase",method:"save"});
assert.equal(rows[0].formats.find(f=>f.id==="new").method,"undecided");
change({action:"set_task",formatId:"new",task:"save",progress:"saved"});
change({action:"set_task",formatId:"new",task:"print",progress:"pending"});
assert.equal(rows[0].formats.find(f=>f.id==="new").tasks.length,1,"Second task is not added");
assert.deepEqual(rows[0].formats.map(f=>f.id),["physical","new"]);
change({action:"replace_task",formatId:"new",previousTask:"save",method:"save"});
assert.equal(rows[0].formats.find(f=>f.id==="new").tasks.length,1);
assert.equal(rows[0].formats.find(f=>f.id==="new").tasks[0].progress,"saved");
assert.equal(rows[0].formats.find(f=>f.id==="physical").tasks[0].progress,"ordered");

assert.doesNotMatch(editor,/window\.confirm|bk-prep-extra-task/);
assert.match(editor,/View preparation/);
assert.match(read("app/books/book-preparation-icons.ts"),/unset:ListChecks/);
assert.match(editor,/import \{formatIcons,readinessIcons\}/);
assert.equal((editor.match(/className="bk-prep-inline-small bk-prep-inline-add"/g)||[]).length,1);

// Every row uses identical tracks regardless of its selected status text.
const prepCss=read("app/books/book-planning.css");
assert.match(prepCss,/\.bk-prep-inline-row \{[^}]*grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\) min\(82px,34%\) 16px;/);
assert.match(prepCss,/\.bk-prep-lines \{[^}]*width:100%; max-width:320px;/);

const fixture=(...states)=>({resourceId:"example",quickReady:false,revision:0,formats:states.map((progress,i)=>({id:String(i),format:"physical",method:"purchase",quantity:null,ready:progress==="ready",tasks:[{action:"purchase",progress:progress==="ready"?"pending":progress}]}))});
assert.equal(preparationSummary(undefined),"unset");
assert.equal(preparationSummary(fixture("ordered","ordered")),"ordered");
assert.equal(preparationSummary(fixture("ordered","requested")),"mixed");
assert.equal(preparationSummary(fixture("received","saved","printed")),"complete");
assert.equal(preparationSummary(fixture("ordered","backordered")),"waiting");
assert.equal(preparationSummary(fixture("ready","ready")),"ready");
assert.deepEqual(preparationDetails(fixture("unavailable","ready","ordered")).colors,["#d1b358","#6db4b2","#b75d55"]);
assert.equal(taskComplete({action:"purchase",progress:"unavailable"}),false);
assert.equal(taskComplete({action:"save",progress:"saved"}),true);

const deskContent=read("app/books/BookPlanningContent.tsx");
assert.match(deskContent,/if\(handledFocus.current===focus\)return;/);
assert.match(deskContent,/if\(!select\)return;[\s\S]*?handledFocus.current=focus;[\s\S]*?select.focus/);

assert.doesNotMatch(editor,/title=\{summary\}/);
assert.match(editor,/role="tooltip"/);
assert.match(editor,/!dismissed&&\(hover\|\|focused\)/);
assert.match(editor,/details\.counts\.map/);
assert.match(editor,/createPortal/);

const deskDefaults=read("app/components/PlanningDeskContext.tsx");
assert.match(deskDefaults,/bookDetails: "detailed", bookDeskDetails: "topics"/);
assert.match(deskDefaults,/bookDeskDetails: saved.bookDeskDetails === "detailed" \? "detailed" : saved.bookDeskDetails === "compact" \? "compact" : "topics"/);

import {filterPersonalBookGroups,effectiveBookFilters,emptyBookFilters,preparationMatches,personalFilterCount} from "../app/books/book-personal-filters.mjs";
const book={id:"shared",uses:[{optional:false,chooseOne:false}]};
const g={sections:[{subject:"Art",courses:[{course:{id:"c"},directBooks:[book],topics:[{topic:{id:"t"},books:[book]}],count:2}],count:2}],appearances:2,distinctResources:1};
const coursesForFilters=[{courseId:"c",stage:"planned",studentIds:["a"],topics:[{topicId:"t",included:true}],overrides:[{topicId:"t",studentId:"a",assigned:false},{topicId:"t",studentId:"b",assigned:true}]}];
const decisionsForFilters={resources:[{resourceId:"shared",status:"have"}],contexts:[{courseId:"c",topicId:"t",resourceId:"shared",decision:"not_using"}]};
assert.equal(filterPersonalBookGroups(g,{studentIds:["a"],decisions:["have"]},coursesForFilters,decisionsForFilters).appearances,1);
assert.equal(filterPersonalBookGroups(g,{studentIds:["b"],decisions:["have"]},coursesForFilters,decisionsForFilters).appearances,0);
assert.equal(filterPersonalBookGroups(g,{studentIds:["b"],decisions:["not_using"]},coursesForFilters,decisionsForFilters).appearances,1);
assert.deepEqual(effectiveBookFilters({studentIds:["a","missing"],decisions:["have","not_using"]},[{id:"a"}],true),{...emptyBookFilters(),studentIds:["a"],decisions:["have"]});

const personalMenu=read("app/books/BookPersonalFilter.tsx");
assert.match(personalMenu,/useState<Section\|null>\(null\)/);
assert.match(personalMenu,/\(wide\|\|!selected\)&&/);
assert.match(personalMenu,/fitContent/);
assert.match(personalMenu,/bk-personal-detail-panel/);
assert.match(personalMenu,/bk-personal-footer/);
assert.match(personalMenu,/onTermChange\("all"\);setExpanded\(null\)/);
assert.match(personalMenu,/section\("terms","Terms",bookTermLabel\(term\)/);
assert.match(read("app/components/FloatingChoiceMenu.tsx"),/if\(fitContent\)menu!\.style\.maxHeight="none"/);
assert.match(read("app/books/page.tsx"),/personalEnabled\?<BookPersonalFilter[^>]*term=\{term\}[^>]*>.*:<BookTermPicker/);

assert.match(read("app/books/page.tsx"),/className="bk-empty-actions"/);
assert.match(deskContent,/className="bp-empty-actions"><button/);
assert.match(prepCss,/\.bk-empty-actions \{[^}]*gap:8px/);
assert.match(prepCss,/\.bp-mini-content \.bp-empty-actions \{ margin-inline:12px; \}/);

const mixedPrep={resourceId:"shared",quickReady:false,revision:1,formats:[
 {id:"p",format:"physical",method:"purchase",ready:false,quantity:null,tasks:[{action:"purchase",progress:"backordered"}]},
 {id:"a",format:"audio",method:"undecided",ready:false,quantity:null,tasks:[{action:"save",progress:"saved"}]},
 {id:"d",format:"pdf",method:"borrow",ready:true,quantity:null,tasks:[{action:"request",progress:"received"}]}
]};
const pf=v=>({...emptyBookFilters(),...v});
assert.equal(preparationMatches(mixedPrep,pf({formats:["physical"],methods:["save"]})),false,"Different formats must not satisfy a combined filter");
assert.equal(preparationMatches(mixedPrep,pf({formats:["physical"],methods:["purchase"],readiness:["backordered"]})),true);
assert.equal(preparationMatches(mixedPrep,pf({formats:["audio"],readiness:["saved"]})),true);
assert.equal(preparationMatches(mixedPrep,pf({methods:["borrow"],readiness:["ready"]})),true);
assert.equal(preparationMatches(mixedPrep,pf({readiness:["received"]})),false,"Ready overrides previous progress");
assert.equal(preparationMatches(undefined,pf({readiness:["unset"]})),true);
assert.equal(preparationMatches(undefined,pf({formats:["physical"],readiness:["unset"]})),false);
assert.equal(preparationMatches({quickReady:true,formats:[]},pf({readiness:["ready"]})),true);
assert.equal(preparationMatches({quickReady:true,formats:[]},pf({readiness:["unset"]})),false);
assert.equal(filterPersonalBookGroups(g,pf({readiness:["backordered"]}),coursesForFilters,decisionsForFilters,[mixedPrep]).appearances,1,"Excluded context does not inherit preparation filter match");
assert.equal(personalFilterCount(effectiveBookFilters(pf({formats:["physical"],readiness:["ready"]}),[],false,false)),0,"Unavailable snapshot must not be interpreted as unspecified");
assert.equal(personalFilterCount(pf({formats:["physical"],methods:["purchase"],readiness:["backordered"]})),3);

assert.match(personalMenu,/resourceDecisionIcons\[s\]/);
assert.match(personalMenu,/formatIcons\[v\]/);
assert.match(personalMenu,/readinessIcons\[v\]/);
assert.match(personalMenu,/data-book-status=\{s\}/);
assert.match(personalMenu,/data-prep-progress=\{v\}/);

import {smartPreparationDefault} from "../app/books/book-smart-preparation.mjs";
assert.deepEqual(smartPreparationDefault({id:"recVeOwNBE3xaEBx5",links:[],print:true,save:true},"need"),{format:"physical",method:"purchase"});
assert.deepEqual(smartPreparationDefault({links:[],print:true,save:true},"need"),{format:"pdf",method:"print"});
assert.deepEqual(smartPreparationDefault({links:[],save:true},"need"),{format:"pdf",method:"save"});
assert.deepEqual(smartPreparationDefault({links:[],save:true},"borrow"),{format:"physical",method:"borrow"});
const firstSmart=applyPreparation([],"smart",{action:"ensure_smart",formatId:"first",format:"physical",method:"borrow"});
assert.deepEqual(firstSmart[0].formats[0].tasks,[{action:"request",progress:"pending"}]);
assert.deepEqual(applyPreparation(firstSmart,"smart",{action:"ensure_smart",formatId:"second",format:"pdf",method:"print"}),firstSmart);
assert.equal(applyPreparation(firstSmart,"smart",{action:"add_smart",formatId:"second",format:"pdf",method:"print"})[0].formats.length,2);

const costRecord=applyPreparation([],"cost",{action:"add_smart",formatId:"cost-line",format:"physical",method:"purchase"});
const readyCost=applyPreparation(costRecord,"cost",{action:"format_ready",formatId:"cost-line",ready:true});
const editedCost=applyPreparation(readyCost,"cost",{action:"set_cost",formatId:"cost-line",quantity:2,unitPriceCents:1850});
assert.equal(editedCost[0].formats[0].unitPriceCents,1850);
assert.equal(editedCost[0].formats[0].quantity,2);
assert.equal(editedCost[0].formats[0].ready,true);
assert.equal(validPreparationSnapshot(editedCost),true);

// All preparation lines reserve the financial column while Budget is shown.
assert.match(prepCss,/\.bk-prep-inline-row\.has-inline-cost \{ grid-template-columns:/);
const alignedCostEditor=readFileSync(new URL("../app/books/BookPreparationEditor.tsx",import.meta.url),"utf8");
assert.match(alignedCostEditor,/showCosts\?" has-inline-cost":""/);
assert.match(alignedCostEditor,/showCosts&&\(cost\?<BookInlineCost[^>]*\/>:<span className="bk-inline-cost-placeholder" aria-hidden="true"\/>\)/);

import {syncPreparationStatus,acquiredBookStatus} from "../app/books/book-preparation.mjs";
let sync=applyPreparation([],"sync",{action:"add_smart",formatId:"digital",format:"ebook",method:"have"});
sync=syncPreparationStatus(sync,"sync","have","need");
assert.equal(sync[0].formats[0].format,"ebook");
assert.equal(sync[0].formats[0].tasks[0].action,"purchase");
assert.equal(sync[0].formats[0].ready,false);
sync=syncPreparationStatus(sync,"sync","need","have");
assert.equal(sync[0].formats[0].method,"have");
assert.equal(sync[0].formats[0].ready,false);
assert.equal(syncPreparationStatus(sync,"sync","have","have"),sync);
sync=syncPreparationStatus(sync,"sync","have","need");
sync=applyPreparation(sync,"sync",{action:"set_task",formatId:"digital",task:"purchase",progress:"received"});
assert.equal(acquiredBookStatus(sync[0],"need"),"have");
assert.equal(syncPreparationStatus(sync,"sync","need","have"),sync,"Preserve paid purchase history");
sync=applyPreparation(sync,"sync",{action:"add_smart",formatId:"print",format:"pdf",method:"print"});
assert.equal(acquiredBookStatus(sync[0],"need"),"need");
assert.equal(syncPreparationStatus(sync,"sync","need","have"),sync,"Preserve multiple lines");
sync=applyPreparation(sync,"sync",{action:"set_task",formatId:"print",task:"print",progress:"printed"});
assert.equal(acquiredBookStatus(sync[0],"need"),"have");
const borrowed=applyPreparation(applyPreparation([],"borrowed",{action:"add_smart",formatId:"physical",format:"physical",method:"borrow"}),"borrowed",{action:"set_task",formatId:"physical",task:"request",progress:"received"});
assert.equal(acquiredBookStatus(borrowed[0],"borrow"),"borrow");
console.log("Acquisition synchronization: format retention, readiness, paid history, multiple lines and borrowed receipt passed.");
