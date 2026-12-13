/** Four-level arrangement inheritance, matching the priority model:
 * student-topic > shared-topic > student-course > shared-course.
 * Unset is a valid non-decision. Older "Later" rows act as unset/inherit,
 * never an override that blocks a subsequently chosen parent arrangement.
 * The internal "Later" fallback is kept for existing consumers, not offered
 * as a menu selection. No member records are rewritten by these reads. */
const chosen = value => value === "Later" ? null : value;
export function sharedCourseArrangement(shared,courseId) {
  return chosen(shared.find(item=>item.courseId===courseId&&item.topicId===null)?.arrangement)??null;
}
export function sharedTopicArrangementOverride(shared,courseId,topicId) {
  return chosen(shared.find(item=>item.courseId===courseId&&item.topicId===topicId)?.arrangement)??"inherit";
}
export function sharedTopicArrangement(shared,courseId,topicId) {
  const topic=sharedTopicArrangementOverride(shared,courseId,topicId);
  return topic==="inherit"?sharedCourseArrangement(shared,courseId):topic;
}
export function sharedArrangementSummary(shared,courseId,topicIds) {
  if(!topicIds.length) return sharedCourseArrangement(shared,courseId);
  return arrangementRollup(topicIds.map(id=>sharedTopicArrangement(shared,courseId,id)??"Later"));
}
export function courseArrangement(records,courseId,studentId,shared=[]) {
  return chosen(records.find(item=>item.courseId===courseId&&
    item.studentId===studentId&&item.topicId===null)?.arrangement)??
    sharedCourseArrangement(shared,courseId)??"Later";
}
export function topicArrangementOverride(records,courseId,studentId,topicId) {
  return chosen(records.find(item=>item.courseId===courseId&&
    item.studentId===studentId&&item.topicId===topicId)?.arrangement)??"inherit";
}
export function effectiveArrangement(records,courseId,studentId,topicId=null,shared=[]) {
  if(topicId){
    const studentTopic=topicArrangementOverride(records,courseId,studentId,topicId);
    if(studentTopic!=="inherit") return studentTopic;
    const sharedTopic=sharedTopicArrangementOverride(shared,courseId,topicId);
    if(sharedTopic!=="inherit") return sharedTopic;
  }
  return courseArrangement(records,courseId,studentId,shared);
}
export function arrangementRollup(values) {
  if(!values.length) return null;
  const found=new Set(values.map(value=>value??"Later"));
  return found.size>1?"Varied":[...found][0];
}

/** UI-facing default; preserve legacy records and existing resolver contracts. */
export function normalizedArrangement(value){
  return value==="Combined"?"Combined":value==="Both"?"Both":"Separate";
}
export function effectiveArrangementSummary(values){
  const result=arrangementRollup(values.map(normalizedArrangement));
  return result==="Both"?"Varied":result??"Separate";
}
/** Pure scoped set-all preview. Topic actions preserve course-level choices;
 * a shared topic override is necessary if an individual course default conflicts.
 * Course actions clear descendants within this course, never another course. */
export function previewArrangementScope(records,shared,courseId,topicId,value){
  if(value!=="Combined"&&value!=="Separate")throw new Error("Invalid arrangement");
  const assignments=records.filter(x=>x.courseId!==courseId||(topicId!==null&&x.topicId!==topicId));
  const defaults=shared.filter(x=>x.courseId!==courseId||(topicId!==null&&x.topicId!==topicId));
  const parent=normalizedArrangement(sharedCourseArrangement(defaults,courseId));
  const conflict=topicId!==null&&assignments.some(x=>x.courseId===courseId&&x.topicId===null&&normalizedArrangement(x.arrangement)!==value&&x.arrangement!=="Later");
  if((topicId===null&&value!=="Separate")||(topicId!==null&&(value!==parent||conflict)))defaults.push({courseId,topicId,arrangement:value});
  return {assignmentArrangements:assignments,sharedArrangements:defaults};
}
export function studentArrangementToggle(records,shared,courseId,studentId,topicId){
  const current=normalizedArrangement(effectiveArrangement(records,courseId,studentId,topicId,shared));
  const next=current==="Combined"?"Separate":"Combined";
  const remaining=records.filter(x=>!(x.courseId===courseId&&x.studentId===studentId&&x.topicId===topicId));
  const inherited=normalizedArrangement(effectiveArrangement(remaining,courseId,studentId,topicId,shared));
  return next===inherited?null:next;
}

/** Only a direct topic action crosses parent boundaries. */
export function sharedArrangementTargets(courses,courseId,topicId){
 if(topicId===null)return [{courseId,topicId}];
 const source=courses.find(c=>c.courseId===courseId);
 const edition=source?.topics.find(t=>t.included&&t.topicId===topicId)?.topicEditionId;
 return [{courseId,topicId},...courses.filter(c=>c.courseId!==courseId).flatMap(c=>c.topics.filter(t=>t.included&&edition&&t.topicEditionId===edition).map(t=>({courseId:c.courseId,topicId:t.topicId})))];
}
export function protectedSharedTopics(shared,courseId){
 return shared.filter(x=>x.courseId===courseId&&x.topicId!==null&&x.crossCourse===true&&x.arrangement==="Combined").map(x=>x.topicId);
}
export function previewSharedArrangementScope(records,shared,courses,courseId,topicId,value,keepShared=true,crossCourse=true){
 if(topicId===null){
  const protectedIds=new Set(keepShared?protectedSharedTopics(shared,courseId):[]);
  const result=previewArrangementScope(records,shared,courseId,null,value);
  result.assignmentArrangements.push(...records.filter(x=>x.courseId===courseId&&protectedIds.has(x.topicId)));
  result.sharedArrangements.push(...shared.filter(x=>x.courseId===courseId&&protectedIds.has(x.topicId)));
  return result;
 }
 const targets=crossCourse?sharedArrangementTargets(courses,courseId,topicId):[{courseId,topicId}];
 let result={assignmentArrangements:[...records],sharedArrangements:[...shared]};
 for(const target of targets){
  result=previewArrangementScope(result.assignmentArrangements,result.sharedArrangements,target.courseId,target.topicId,value);
  if(value==="Combined"&&targets.length>1){
   result.sharedArrangements=result.sharedArrangements.filter(x=>!(x.courseId===target.courseId&&x.topicId===target.topicId));
   result.sharedArrangements.push({...target,arrangement:value,crossCourse:true});
  }
 }
 return result;
}

export function isExplicitSharedGroup(shared,courseId,topicId){
 return topicId!==null&&shared.some(x=>x.courseId===courseId&&x.topicId===topicId&&x.crossCourse===true&&x.arrangement==="Combined");
}
/** Only participants of the explicit group contribute peer values to a topic rollup. */
export function arrangementRollupTargets(courses,shared,courseId,topicId){
 const local={courseId,topicId};
 if(!isExplicitSharedGroup(shared,courseId,topicId))return [local];
 return sharedArrangementTargets(courses,courseId,topicId).filter(x=>isExplicitSharedGroup(shared,x.courseId,x.topicId));
}
export function teachingGroupKey(courses,shared,records,courseId,topicId,studentId){
 if(normalizedArrangement(effectiveArrangement(records,courseId,studentId,topicId,shared))!=="Combined")return JSON.stringify(["student",studentId,courseId,topicId]);
 const edition=courses.find(c=>c.courseId===courseId)?.topics.find(t=>t.topicId===topicId&&t.included)?.topicEditionId;
 return isExplicitSharedGroup(shared,courseId,topicId)&&edition?JSON.stringify(["shared",edition]):JSON.stringify(["course",courseId,topicId]);
}
