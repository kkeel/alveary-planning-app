import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const shared=read("app/components/SharedArrangementEditor.tsx");
const student=read("app/components/StudentArrangementControl.tsx");
const css=read("app/planning-icon-controls.css");
const list=read("app/courses/CourseExplorer.tsx");
const cloud=read("app/components/DemoPlanContext.tsx");

test("Shared and individual arrangements retain common icons and direct toggles",()=>{
 assert.match(student,/<UserRound size=\{size\}/);
 assert.match(student,/<UsersRound size=\{size\}/);
 assert.match(shared,/ArrangementSymbol value=\{shown\}/);
 assert.match(shared,/Layers3/);
 assert.match(shared,/Keep current arrangement and close/);
 assert.match(shared,/Set all to \{value\}/);
 assert.match(shared,/plan\.setArrangementScope/);
 assert.match(student,/onClick=\{toggle\}/);
 assert.match(student,/studentArrangementToggle/);
 assert.doesNotMatch(student,/FloatingChoiceMenu/);
 assert.doesNotMatch(shared,/is-unset/);
 assert.doesNotMatch(student,/is-unset/);
});
test("a combined or nested student editor opens from an optimistic parent",()=>{
  assert.match(cloud,/const preview=previewTopicsForCourse\(catalog,courseId\)/);
  assert.match(cloud,/topics:preview,studentIds:\[\],overrides:\[\]/);
  assert.match(list,/cloud\.prepareListPlan\(courseId,topicId\)/);
  assert.match(list,/setPlanningTarget\(\{courseId,topicId\}\)/);
  assert.match(list,/canOpenListStudentEditor\(parentChoice, course\.type, nested\)/);
  assert.match(list,/SharedTopicStudentEditor/);
  assert.match(list,/StudentAssignmentEditor/);
});

test("Arrangement menus present current students before a single roster shortcut and topic actions",()=>{
  const summary=shared.indexOf('className="arrangement-current"');
  const shortcut=shared.indexOf('className="priority-option arrangement-students"');
  const topic=shared.indexOf('className="priority-option arrangement-topic"');
  assert.ok(summary>=0 && summary<shortcut && shortcut<topic);
  assert.equal(shared.match(/setRoster\(true\)/g)?.length,1);
  assert.match(shared,/Add another student/);
  assert.ok(shared.includes('value={together?"Separate":"Combined"}'));
});

test("Student tasks replace the current screen and return to the opening arrangement",()=>{
  const roster=read("app/components/StudentAssignmentEditor.tsx");
  assert.equal(shared.match(/<FloatingChoiceMenu /g)?.length,1);
  assert.ok(shared.includes("const menuVisible=showMenu||needsChoice||session"));
  assert.ok(shared.includes("onBack={roster?back:"));
  assert.equal(shared.match(/onClose=\{back\} onCancel=\{back\}/g)?.length,2);
  assert.match(roster,/if \(addingStudent\) return [\s\S]*?Save student[\s\S]*?if \(groupEditing\) return/);
  assert.match(roster,/if \(ok\) \{[\s\S]*?setAddingStudent\(false\)/);
});
