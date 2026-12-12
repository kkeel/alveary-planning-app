import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const shared=read("app/components/SharedArrangementEditor.tsx");
const student=read("app/components/StudentArrangementControl.tsx");
const css=read("app/planning-icon-controls.css");
const list=read("app/courses/CourseExplorer.tsx");
const cloud=read("app/components/DemoPlanContext.tsx");

test("shared and student arrangements use recognizable student icons and direct toggles",()=>{
  assert.match(student,/<UserRound size=\{size\}/);
  assert.match(student,/<UsersRound size=\{size\}/);
  for(const src of [shared,student]){
    assert.match(src,/ArrangementSymbol/);
    assert.match(src,/onClick=\{toggle\}/);
    assert.doesNotMatch(src,/FloatingChoiceMenu/);
    assert.match(src,/aria-pressed=\{combined\}/);
    assert.match(src,/combined\?"Separate":"Combined"/);
  }
});
test("unset defaults to Separate without writing redundant overrides",()=>{
  assert.match(student,/next===inheritedValue\?null:next/);
  assert.match(shared,/next===inherited\?null:next/);
  assert.match(student,/effective==="Combined"\|\|effective==="Both"/);
  assert.match(shared,/v==="Later"\?"Separate":v/);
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
