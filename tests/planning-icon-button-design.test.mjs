import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const css=read("app/planning-icon-controls.css");
const layout=read("app/layout.tsx");
const shared=read("app/components/SharedArrangementEditor.tsx");
const student=read("app/components/StudentArrangementControl.tsx");
const inheritance=read("app/components/arrangement-inheritance.mjs");

test("one shared planning icon control class is used across all four surfaces",()=>{
  for(const path of [
    "app/courses/CourseExplorer.tsx",
    "app/components/CourseTopicReview.tsx",
    "app/components/MyPlanPanel.tsx",
    "app/components/PlanningDesk.tsx",
    "app/components/SharedPriorityEditor.tsx",
    "app/components/SharedArrangementEditor.tsx",
    "app/components/StudentPriorityControl.tsx",
    "app/components/StudentArrangementControl.tsx",
  ]) {
    assert.match(read(path),/planning-icon-control/,path);
  }
  assert.match(layout,/import "\.\/planning-icon-controls\.css"/);
});

test("Course List and desk course/topic controls share the topic-sized target",()=>{
  for(const [part,size] of [
    [".cx-course-actions",27],
    [".cx-course--topic .cx-course-actions",27],
    [".pd-idea-heading",27],
    [".pd-topic-row",27],
  ]) {
    const i=css.indexOf(part+" {");
    assert.ok(i>=0,part+" missing");
    assert.match(css.slice(i,i+175),new RegExp("--planning-icon-size:"+size+"px"));
  }
  assert.match(css,/\.plan-group-shortcuts \{/);
  assert.match(css,/\.plan-student-tools \{/);
  assert.match(css,/--planning-icon-size:27px/);
});

test("One source defines the neutral resting, hover, open, focus and reduced-motion states",()=>{
  for(const value of [
    "--planning-icon-border", "--planning-icon-foreground",
    "--planning-icon-hover-background","--planning-icon-hover-border",
    "--planning-icon-hover-foreground","--planning-icon-open-background",
    "--planning-icon-focus-ring",
  ]) assert.ok(css.includes(value));
  assert.match(css,/\.planning-icon-control\):where\(:not\(\.is-tone-full\)/);
  assert.match(css,/\[aria-expanded="true"\]:where\(:not\(\.is-selected\)/);
  assert.match(css,/:focus-visible/);
  assert.match(css,/prefers-reduced-motion:reduce/);
});

test("Selected subject colors and disclosure widths are preserved",()=>{
  assert.match(css,/:not\(\.is-selected\):not\(\.is-tone-full\):not\(\.is-tone-partial\)/);
  assert.match(css,/\.cx-course-actions button\.planning-icon-control\.cx-info-action \{/);
  assert.match(css,/background:var\(--cx-subject-pale\)/);
  assert.match(css,/--planning-icon-glyph:15px/);
});

test("Separate is the full-strength default and menus handle mixed or shared choices",()=>{
  assert.match(student,/<UserRound size=\{size\}/);
  assert.match(student,/<UsersRound size=\{size\}/);
  assert.match(student,/normalizedArrangement\(effectiveArrangement/);
  assert.match(shared,/effectiveArrangementSummary\(values\)/);
  assert.ok(shared.includes('open={open&&(showMenu||needsChoice)}'));
  assert.ok(shared.includes('shown==="Varied"||topicMenu||eligibilityMenu||courseMenu'));
  assert.ok(shared.includes('plan.setArrangementScope(courseId,item.topicId,'));
  assert.ok(shared.includes('onEditStudents(triggerRef.current)'));
  assert.match(shared,/Keep shared arrangements/);
  assert.match(shared,/\["Combined","Separate"\]/);
  assert.doesNotMatch(shared,/is-unset/);
  assert.doesNotMatch(student,/is-unset/);
  assert.match(inheritance,/const chosen = value => value === "Later" \? null : value/);
});
test("Labeled + All is content-width and More dots have an unboxed rest state",()=>{
  const list=read("app/courses/CourseExplorer.tsx");
  const desk=read("app/components/PlanningDesk.tsx");
  const myPlan=read("app/components/MyPlanPanel.tsx");
  const topics=read("app/components/CourseTopicReview.tsx");
  assert.match(list,/className="cx-plus-all">All/);
  assert.match(css,/\.cx-direct-plan-action:has\(\.cx-plus-all\)/);
  assert.match(css,/min-width:61px/);
  assert.match(css,/white-space:nowrap/);
  assert.match(css,/button\.planning-icon-control:is\(\.pd-more,\.pd-topic-more\)/);
  assert.match(css,/border-color:transparent;\s*background:transparent;/);
  for(const component of [desk,myPlan,topics]) assert.match(component,/<MoreHorizontal/);
});

test("Direct course/topic clicks stay saturated while neighboring controls are pale",()=>{
  const list=read("app/courses/course-explorer.css");
  const first=list.indexOf("/* Selected course / topic toolbars share a consistent visual hierarchy.");
  const generic=list.indexOf("background:var(--cx-subject-pale);",first);
  const full=list.indexOf("button.planning-icon-control:is(.cx-idea-action,.cx-direct-plan-action).is-tone-full",first);
  assert.ok(first>=0 && generic>first && full>generic,
    "Saturated clicked actions must be defined after the generic pale toolbar rule");
  assert.match(list,/\.cx-course\.cx-has-planning-selection > \.cx-course-head[\s\S]*?button\.planning-icon-control:is\(\.cx-idea-action,\.cx-direct-plan-action\)\.is-tone-full\s*\{\s*background:var\(--cx-subject\);/);
  assert.match(list,/\.is-tone-full:hover:not\(:disabled\)\s*\{\s*background:color-mix/);
  assert.match(list,/button\.planning-icon-control\.cx-info-action\.is-open\s*\{[\s\S]*?background:var\(--cx-subject-pale\)/);
});

test("Portable density control is attached to tabs, outside the scroller",()=>{
  const deskCss=read("app/components/planning-desk.css");
  const think=read("app/components/PlanningDesk.tsx");
  const plan=read("app/components/MyPlanPanel.tsx");
  assert.match(deskCss,/\.pd-desk-controls\s*\{\s*flex:0 0 auto;/);
  assert.match(deskCss,/\.pd-desk \.pd-header-density\s*\{\s*display:flex;/);
  const tabs=think.search(/className=(?:"pd-tabs"|\{"pd-tabs"\+)/);
  const density=think.indexOf('className="pd-header-density"',tabs);
  const scrolling=think.indexOf('className="pd-body"',density);
  assert.ok(tabs>0 && density>tabs && scrolling>density,
    "tabs and mode switch must both precede the scroll viewport");
  assert.match(think,/desk\.tab === "think"[\s\S]*?<DetailViewSwitch label="Think Tank"[\s\S]*?<DetailViewSwitch label="My Plan"/);
  assert.match(think,/densityControlInHeader \/>/);
  assert.match(plan,/\{!densityControlInHeader && <div className="pd-details-toolbar">/);
  assert.match(plan,/\[desk\.planDetails, densityControlInHeader\]/);
  for(const source of [think,plan]) {
    assert.match(source,/pd-planning-guidance/);
    assert.match(source,/className="pd-subject-list"/);
  }
});
test("Mini desk unset buttons inherit row backgrounds",()=>{
  const deskCss=read("app/components/planning-desk.css");
  assert.match(deskCss,/button\.planning-icon-control\.priority-control-trigger:not\(:hover\):not\(:focus-visible\):not\(\[aria-expanded="true"\]\)\s*\{\s*background:transparent !important;/);
});

test("Mini desk navigation groups are distinct and divider is above guidance",()=>{
  const css=read("app/components/planning-desk.css");
  const component=read("app/components/PlanningDesk.tsx");
  const context=read("app/components/PlanningDeskContext.tsx");
  assert.match(css,/\.pd-desk-controls\s*\{[\s\S]*?border-bottom:1px solid #dfe7da;/);
  assert.match(css,/\.pd-desk-controls \.pd-tabs\s*\{[\s\S]*?border:1px solid #e3e8dd;/);
  assert.match(css,/\.pd-desk \.pd-header-density\s*\{[\s\S]*?margin-top:11px;[\s\S]*?background:transparent;\s*border:0;/);
  assert.match(css,/\.pd-desk \.pd-body\s*\{\s*\/\* Only the description/);
  const controlIndex=component.indexOf('className="pd-desk-controls"');
  const dividerIndex=component.indexOf('className="pd-header-density"',controlIndex);
  const contentIndex=component.indexOf('className="pd-body"',dividerIndex);
  assert.ok(controlIndex>0 && dividerIndex>controlIndex && contentIndex>dividerIndex,
    "Both fixed control groups must precede all scrollable introductions and subjects");
  assert.match(context,/tab: "plan", tabExplicit: false/);
  assert.match(context,/saved\.tabExplicit === true && saved\.tab === "think" \? "think" : "plan"/);
  assert.match(context,/setTab: tab => setValue\(v => v\.tab === tab && v\.tabExplicit \? v : \{/);
  assert.match(context,/tab, tabExplicit: true/);
  assert.match(context,/setPlanDetails: mode =>/);
  assert.match(context,/setThinkDetails: mode =>/);
});

test("Full Planning columns keep density modes outside scrolling subject lists",()=>{
  const desk=read("app/components/PlanningDesk.tsx");
  const plan=read("app/components/MyPlanPanel.tsx");
  const css=read("app/components/planning-desk.css");
  const full=desk.slice(desk.indexOf('if (variant === "full")'));
  const think=full.indexOf('<section className="pd-full-column" aria-label="Think Tank">');
  const planCol=full.indexOf('<section className="pd-full-column" aria-label="My Plan">');
  assert.ok(think>=0 && planCol>think);
  for(const source of [full.slice(think,planCol),full.slice(planCol,full.indexOf('</section>;'))]){
    const heading=source.indexOf('className="pd-full-column-heading"');
    const density=source.indexOf('className="pd-full-density"');
    const body=source.indexOf('className="pd-full-column-body"');
    assert.ok(heading>=0 && density>heading && body>density,
      "Each column must render its permanent mode controls before the scrollable body");
  }
  assert.match(full,/<DetailViewSwitch label="Think Tank" value=\{desk\.thinkDetails\}/);
  assert.match(full,/<DetailViewSwitch label="My Plan" value=\{desk\.planDetails\}/);
  assert.match(full,/sideBySide densityControlInHeader \/>/,
    "My Plan must not render a duplicate inner mode control");
  assert.match(plan,/\{!densityControlInHeader && <div className="pd-details-toolbar">/);
  assert.match(css,/\.pd-full-density\s*\{[\s\S]*?border-bottom:1px solid #e3e9df;/);
  assert.match(css,/\.pd-full-column-body\s*\{[^}]*overflow-y:auto;/);
  assert.doesNotMatch(desk.slice(desk.indexOf("const thinkTankContent ="),desk.indexOf('if (variant === "full")')),
    /variant === "full" && <div className="pd-details-toolbar">/,
    "Think Tank should not inject a sticky switch inside its scrolling content");
});

test("Book actions join shared flat 27px geometry",()=>{
  assert.match(css,/\.bk-book-actions,\.bk-excluded-row \{\s*--planning-icon-size:27px;\s*--planning-icon-glyph:15px;/);
  assert.match(css,/\.bk-book-actions,\.bk-excluded-row\)\s*:is\(button\.planning-icon-control/);
});
