"use client";

import { useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { UsersRound } from "lucide-react";
import { useDemoPlan, type SavedCourse, type PlanningGroup } from "./DemoPlanContext";
import { effectiveTopicCount, isTopicAssigned, shouldPromoteChoiceOnDone } from "./topic-assignment.mjs";
import SharedPriorityEditor from "./SharedPriorityEditor";
import SharedArrangementEditor from "./SharedArrangementEditor";
import StudentPriorityControl from "./StudentPriorityControl";
import StudentArrangementControl from "./StudentArrangementControl";
import { effectivePlanningPriority, priorityRollup } from "./shared-priority.mjs";

export default function StudentAssignmentEditor({
  course, topicId, onAssigned, onClose, onCancel, nestedScreen,
}: { course: SavedCourse; topicId?: string; onAssigned?: (added:string[]) => void;
  onClose?: () => void; onCancel?: () => void; nestedScreen?: boolean }) {
  const demo = useDemoPlan();
  const fieldId = useId();
  // One editor and one student UI for both scopes. The clicked parent is always
  // the source of truth; a topic checkbox never creates a standalone choice.
  const topicChoice = topicId ? course.topics.find(topic =>
    topic.topicId === topicId && topic.included) : null;
  const [groupEditing, setGroupEditing] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupName, setGroupName] = useState("");
  const [groupStudentIds, setGroupStudentIds] = useState<string[]>([]);
  const [addingStudent, setAddingStudent] = useState(false);
  const [studentName, setStudentName] = useState("");
  const [studentGrade, setStudentGrade] = useState("");
  const [studentSaving, setStudentSaving] = useState(false);
  const [studentError, setStudentError] = useState<string | null>(null);
  // Selections save immediately. An untouched editor can be canceled; once
  // edits have been sent to the save queue, call the exit action "Close" so
  // it cannot be mistaken for undoing already-saved assignments.
  const [hasSavedEdits, setHasSavedEdits] = useState(false);
  const assigned = new Set(topicId
    ? demo.students.filter(student => isTopicAssigned(course, topicId, student.id))
      .map(student => student.id)
    : course.studentIds);
  const topicOnlyStudents = topicId ? [] : demo.students.filter(student =>
    !assigned.has(student.id) && effectiveTopicCount(course, student.id) > 0);
  const assignedPriorityValues = topicId ?
    demo.students.filter(student=>isTopicAssigned(course,topicId,student.id))
      .map(student=>effectivePlanningPriority(
        demo.sharedPriorities,demo.assignmentPriorities,
        course.courseId,topicId,student.id)) :
    course.topics.filter(topic=>topic.included).flatMap(topic=>
      demo.students.filter(student=>isTopicAssigned(course,topic.topicId,student.id))
        .map(student=>effectivePlanningPriority(
          demo.sharedPriorities,demo.assignmentPriorities,
          course.courseId,topic.topicId,student.id)));
  if (!topicId && !assignedPriorityValues.length) for(const student of demo.students){
    if(assigned.has(student.id)) assignedPriorityValues.push(
      effectivePlanningPriority(demo.sharedPriorities,demo.assignmentPriorities,
        course.courseId,null,student.id));
  }
  const displayPriority=assignedPriorityValues.length ?
    priorityRollup(assignedPriorityValues) : undefined;

  function setStudentAssignments(ids: string[], checked: boolean) {
    if (!ids.length || (topicId && !topicChoice)) return;
    setHasSavedEdits(true);
    if (topicId) for (const studentId of ids) {
      demo.assignTopic(course.courseId, topicId, studentId, checked);
    }
    else demo.assignStudents(course.courseId, ids, checked);
    if (checked) onAssigned?.(ids.filter(id=>!assigned.has(id)));
  }
  function assign(ids: string[]) {
    setStudentAssignments(ids, true);
  }
  function finishEditing() {
    // The existing editor autosaves checkbox changes. But an idea can contain
    // previously checked students after Return to Think Tank. Those checkboxes
    // don't fire an onChange when simply viewed, so Done must finalize its
    // status, too, rather than only closing the editor.
    if (shouldPromoteChoiceOnDone(course, topicId, demo.students)) {
      demo.setStage(course.courseId, "planned");
    }
    onClose?.();
  }
  const groupInput = useRef<HTMLInputElement>(null);
  const groupButton = useRef<HTMLButtonElement>(null);
  const studentInput = useRef<HTMLInputElement>(null);
  const studentButton = useRef<HTMLButtonElement>(null);
  const returning = useRef<"student"|"group"|null>(null);
  useLayoutEffect(() => {
    if (groupEditing || addingStudent) {
      returning.current = groupEditing ? "group" : "student";
      const input = groupEditing ? groupInput.current : studentInput.current;
      const popup = input?.closest(".student-editor-popup");
      if (popup) popup.scrollTop = 0;
      input?.focus({preventScroll:true});
    } else if (returning.current) {
      if (returning.current==="group") groupButton.current?.focus({preventScroll:true});
      else studentButton.current?.focus({preventScroll:true});
      returning.current = null;
    }
  }, [groupEditing,addingStudent]);

  function openGroup(group?: PlanningGroup) {
    setAddingStudent(false);
    setGroupEditing(true);
    setEditingGroupId(group?.id ?? null);
    setGroupName(group?.name ?? "");
    setGroupStudentIds(group?.studentIds ?? []);
  }
  function saveGroup() {
    if (!groupName.trim() || !demo.ready) return;
    void demo.saveGroup(groupName.trim(), groupStudentIds, editingGroupId ?? undefined);
    setGroupEditing(false);
    setHasSavedEdits(true);
  }
  async function submitStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (studentSaving || !studentName.trim()) return;
    setStudentSaving(true);
    setStudentError(null);
    const gradeLevel = studentGrade === "" ? null : Number(studentGrade);
    const ok = await demo.addStudent(studentName, gradeLevel);
    setStudentSaving(false);
    if (ok) {
      setHasSavedEdits(true);
      setStudentName("");
      setStudentGrade("");
      setAddingStudent(false);
    } else setStudentError("We couldn't add that student. Your other assignments are unchanged.");
  }

  if (topicId && !topicChoice) return <p className="plan-microcopy" role="status">
    This topic isn't included in the saved course. Restore it before assigning students.
  </p>;

  function cancelStudent() {
    if (studentSaving) return;
    setStudentName("");
    setStudentGrade("");
    setStudentError(null);
    setAddingStudent(false);
  }

  if (addingStudent) return <div className="plan-editor" onKeyDown={event=>{
    if(event.key==="Escape"){
      event.preventDefault();
      event.stopPropagation();
      cancelStudent();
    }
  }}>
    <div className="plan-assign-head">
      <strong>New student</strong>
      <div className="pd-assignment-quick-actions">
        <button type="button" className="pd-cancel-action" disabled={studentSaving}
          onClick={cancelStudent}>Cancel</button>
      </div>
    </div>
    <form className="pd-student-inline-form" onSubmit={event => void submitStudent(event)}>
      <label htmlFor={fieldId+"-student"}>Name or nickname</label>
      <input ref={studentInput} disabled={studentSaving} id={fieldId+"-student"} value={studentName} maxLength={60} required
        placeholder="Student's name" onChange={event => setStudentName(event.target.value)}/>
      <label htmlFor={fieldId+"-grade"}>Grade for 2027–28</label>
      <select disabled={studentSaving} id={fieldId+"-grade"} value={studentGrade}
        onChange={event => setStudentGrade(event.target.value)}>
        <option value="">Decide later</option>
        <option value="0">Kindergarten</option>
        {Array.from({length:12},(_,index) => index+1).map(grade =>
          <option key={grade} value={grade}>Grade {grade}</option>)}
      </select>
      <button type="submit" disabled={studentSaving || !studentName.trim()}>
        {studentSaving ? "Adding…" : "Save student"}
      </button>
      {studentError && <span role="alert" className="pd-inline-student-error">{studentError}</span>}
    </form>
  </div>;

  if (groupEditing) return <div className="plan-editor">
    <div className="plan-assign-head">
      <strong><UsersRound size={14} aria-hidden="true"/> {editingGroupId ? "Edit group" : "New group"}</strong>
    </div>
    <form className="plan-group-form" onSubmit={event => { event.preventDefault(); saveGroup(); }}
      onKeyDown={event => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          setGroupEditing(false);
        }
      }}>

      <label htmlFor={fieldId+"-group-name"}>Group name</label>
      <input ref={groupInput} id={fieldId+"-group-name"} value={groupName} maxLength={50}
        onChange={event=>setGroupName(event.target.value)}
        placeholder="e.g. Younger Students"/>
      <div className="plan-individuals">
        {demo.students.map(student=><label key={student.id}>
          <input type="checkbox" checked={groupStudentIds.includes(student.id)}
            onChange={event=>setGroupStudentIds(prev=>
              event.target.checked ? [...prev,student.id] :
                prev.filter(id=>id!==student.id))}/>
          {student.displayName}
        </label>)}
      </div>
      <div className="plan-group-form-actions">
        <button type="submit"
          disabled={!groupName.trim()||!demo.ready}>Save group</button>
        <button type="button" onClick={()=>setGroupEditing(false)}>Cancel</button>
        {editingGroupId && <button type="button" className="plan-group-delete"
          onClick={()=>{
            if(window.confirm("Delete this group shortcut? Existing course assignments remain unchanged.")){
              void demo.deleteGroup(editingGroupId);
              setHasSavedEdits(true);
              setGroupEditing(false);
            }
          }}>Delete group</button>}
      </div>
      <p className="plan-microcopy">
        Groups are shortcuts. Changing a group doesn't change saved assignments.
      </p>
    </form>
  </div>;

  return <div className="plan-editor">
    <div className="plan-assign-head">
      <strong><UsersRound size={14} aria-hidden="true"/> Students</strong>
      <div className="pd-assignment-quick-actions">
        {(onCancel || onClose) && <button type="button" className="pd-cancel-action"
          onClick={() => (onCancel ?? onClose)?.()}
          title={nestedScreen ? "Back to arrangement" : hasSavedEdits
            ? "Close editing; earlier changes are already saved"
            : "Cancel editing without changing this assignment"}>
          {nestedScreen ? "Back" : hasSavedEdits ? "Close" : "Cancel"}
        </button>}
        {onClose && <button type="button" className="pd-done-action"
          onClick={finishEditing} title="Finish student editing and save this selection to My Plan">
          Done
        </button>}
      </div>
    </div>
    {demo.error&&<p role="alert" className="pd-inline-student-error">{demo.error}</p>}
    <div className="plan-assign-layout">
      <div className="plan-assign-main">
        <div className="plan-group-shortcuts" aria-label="Choose students and set priority">
          <button type="button" className="plan-select-all"
            disabled={!demo.students.length}
            onClick={() => assign(demo.students.map(student => student.id))}
            title={topicId ? "Assign this topic to every student" :
              "Assign the included course to every student"}>
            All
          </button>
          {demo.studentGroups.map(group => <div className="plan-group-pill" key={group.id}>
            <button type="button" onClick={() => assign(group.studentIds)}
              disabled={!group.studentIds.length}>{group.name}</button>
            <button type="button" className="plan-group-edit" onClick={() => openGroup(group)}
              disabled={group.id.startsWith("pending-group:")}
              title={group.id.startsWith("pending-group:")?"Saving group…":undefined}
              aria-label={"Edit " + group.name}>Edit</button>
          </div>)}
          <button type="button" className="plan-group-create" ref={groupButton}
            onClick={() => openGroup()}>
            + Group
          </button>
          <button type="button" className="plan-add-student-action"
            ref={studentButton} onClick={() => setAddingStudent(true)}>
            + Student
          </button>
          <SharedPriorityEditor courseId={course.courseId} topicId={topicId ?? null}
            selectedTopicIds={topicId ? [] : course.topics.filter(t => t.included).map(t => t.topicId)}
            displayPriority={displayPriority}/>
          <SharedArrangementEditor courseId={course.courseId} topicId={topicId ?? null}
            selectedTopicIds={topicId ? [] : course.topics.filter(t => t.included).map(t=>t.topicId)}/>
        </div>
        <div className="plan-student-list" aria-label="Assign individual students">
          {demo.students.map(student => {
            const isAssigned=assigned.has(student.id);
            return <div className={"plan-student-row" + (isAssigned?" is-assigned":"")}
              key={student.id}>
              <label className="plan-student-check">
                <input type="checkbox" checked={isAssigned}
                  onChange={event=>setStudentAssignments([student.id],event.target.checked)}/>
                <span>{student.displayName}</span>
              </label>
              {isAssigned && <div className="plan-student-tools">
                <StudentPriorityControl
                  courseId={course.courseId} topicId={topicId ?? null}
                  studentId={student.id} studentName={student.displayName}
                  onChanged={() => setHasSavedEdits(true)}/>
                <StudentArrangementControl
                  courseId={course.courseId} topicId={topicId ?? null}
                  studentId={student.id} studentName={student.displayName}
                  onChanged={() => setHasSavedEdits(true)}/>
              </div>}
            </div>;
          })}
        </div>
        {!!topicOnlyStudents.length && <p className="plan-microcopy">
          {topicOnlyStudents.map(student=>student.displayName).join(", ")}
          {" "}{topicOnlyStudents.length===1?"has":"have"} individual topics selected.
          Selecting a name above assigns the included course.
        </p>}
      </div>
    </div>
  </div>;
}
