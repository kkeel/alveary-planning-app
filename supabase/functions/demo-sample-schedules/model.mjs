// Pure, fail-closed projection of reviewed sample placements. No member objects or edits.
export const YEAR="2027-28";
export const RELEASE="2f0d2641-be1c-4f60-833a-4f09b10accf6";
export const DAYS=["Monday","Tuesday","Wednesday","Thursday","Friday"];
const dayNames={M:"Monday",T:"Tuesday",W:"Wednesday",TH:"Thursday",F:"Friday"};
const periodNames={"*":"Morning","_":"Afternoon"};
const recommendationPeriods={"*":"Morning","_":"Afternoon","*or_":"Either"};
const index=(rows,key)=>new Map(rows.map(r=>[r[key],r]));
const uniqueLink=(v)=>Array.isArray(v)&&v.length===1?v[0]:null;
export function guidance(value){return value==="🅃"?"Guided":value==="⬔"?"Partly Guided":value==="☐"?"Independent":null;}
export function projectSamples({samples,placements,editions,recommendations,grades,subjects,planSubjects}){
 const editionById=index(editions,"source_edition_id"),gradeById=index(grades,"source_grade_id"),subjectById=index(subjects,"source_subject_id");
 const recommendationById=new Map(recommendations.map(r=>[JSON.stringify([r.source_edition_id,r.source_schedule_id]),r]));
 const result=[];
 for(const sample of samples){
  // Ready for Review is deliberately available only inside the private demo year.
  if(sample.publication_status!=="Ready for Review"||!sample.catalog_active)continue;
  const grade=gradeById.get(sample.source_grade_id)?.grade;
  if(!Number.isInteger(grade)||grade<1||grade>12)continue;
  const source=placements.filter(p=>p.catalog_active&&p.source_sample_id===sample.source_sample_id);
  if(!source.length)continue;
  const rows=[];let valid=true;
  for(const p of source){
   const edition=editionById.get(uniqueLink(p.source_edition_ids)),parent=editionById.get(uniqueLink(p.course_context_ids));
   const rec=recommendationById.get(JSON.stringify([edition?.source_edition_id,uniqueLink(p.source_schedule_ids)]));
   const day=dayNames[p.day],period=periodNames[p.lesson_period];
   if(!p.ready_for_import||!edition?.catalog_active||!parent?.catalog_active||!rec||!day||!period||!Number.isInteger(p.position)||!Number.isFinite(rec.minutes_per_session)||rec.minutes_per_session<=0||typeof edition.edition_display_title!=="string"){valid=false;break;}
   const subjectLink=planSubjects.find(r=>r.source_plan_id===parent.source_plan_id);
   const subject=subjectById.get(subjectLink?.source_subject_id)?.title??null;
   const qualifier=typeof rec.extra_note==="string"?rec.extra_note.trim():"";
   const baseTitle=edition.edition_display_title.replace(/^↔\s*/,"");
   rows.push({editionId:edition.source_edition_id,recommendationId:rec.source_schedule_id,courseContextId:parent.source_edition_id,id:p.source_placement_id,day,period,position:p.position,title:baseTitle+(qualifier?" — "+qualifier:""),recommendationPeriod:recommendationPeriods[rec.lesson_period]??null,shared:/^↔/.test(edition.edition_display_title),minutes:rec.minutes_per_session,minutesPlus:rec.minutes_plus===true,guidance:guidance(rec.teacher_attention),subject,note:p.notes??null});
  }
  if(!valid)continue;
  rows.sort((a,b)=>DAYS.indexOf(a.day)-DAYS.indexOf(b.day)||a.period.localeCompare(b.period)*-1||a.position-b.position||a.id.localeCompare(b.id));
  result.push({id:sample.source_sample_id,grade,rotation:sample.rotation,notes:sample.notes??null,rows});
 }
 return result.sort((a,b)=>a.grade-b.grade||a.id.localeCompare(b.id));
}
export function totalMinutes(rows){return rows.reduce((n,r)=>n+r.minutes,0);}
export function timeLabel(n){const h=Math.floor(n/60),m=n%60;return h?h+"h"+(m?" "+m+"m":""):m+"m";}
