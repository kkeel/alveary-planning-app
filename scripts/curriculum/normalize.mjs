// Normalize REST-shaped Airtable records; no I/O or member-owned data.
const f=(r,n)=>r.fields[n];
const txt=(r,n)=>{const v=f(r,n);if(v==null||v==='')return null;if(typeof v!=='string')throw Error('Expected text: '+n);return v};
const required=(r,n)=>{const v=txt(r,n);if(!v?.trim())throw Error('Missing text: '+n);return v};
const num=(r,n)=>{const v=f(r,n);if(v==null)return null;if(!Number.isSafeInteger(v))throw Error('Expected integer: '+n);return v};
const flag=(r,n)=>{const v=f(r,n);if(v==null)return false;if(typeof v!=='boolean')throw Error('Expected checkbox: '+n);return v};
const list=(r,n)=>{const v=f(r,n);if(v==null)return [];if(!Array.isArray(v)||v.some(x=>typeof x!=='string'))throw Error('Expected array: '+n);return v};
const one=(r,n)=>{const a=list(r,n);if(a.length!==1)throw Error('Expected one link: '+n);return a[0]};
const idx=rs=>new Map(rs.map(r=>[r.id,r]));
export function normalizeCatalog(selected,releaseId,year){
 if(year!=='2027-28'||!releaseId)throw Error('Unsupported catalog target');
 const rows={},warnings={};
 const put=(t,v)=>{(rows[t]??=[]).push({release_id:releaseId,...v})};
 const warn=k=>warnings[k]=(warnings[k]??0)+1;
 const plans=idx(selected['Curriculum Plans']),editions=idx(selected['Lesson Plan Editions']),subjects=idx(selected.Subjects),grades=idx(selected.Grades);
 for(const r of selected.Subjects)put('catalog_subjects',{source_subject_id:r.id,title:required(r,'Subjects'),subject_sort:num(r,'Subject Sort')});
 for(const r of selected.Grades)put('catalog_grades',{source_grade_id:r.id,grade:num(r,'Grades'),title:required(r,'Grade Level Title'),suggested_morning_minutes:num(r,'Suggested Morning Lesson Time')});
 for(const r of plans.values()){
   put('catalog_plans',{source_plan_id:r.id,plan_type:required(r,'Plan Type'),display_title:required(r,'Display Title'),grade_plus:flag(r,'Grade+'),grade_display:txt(r,'Display Grade'),plan_sort:txt(r,'Plan Sort'),plan_status:txt(r,'Plan Status'),country_scope:txt(r,'Country'),cycle_label:txt(r,'Cycle'),cycle_title:txt(r,'Cycle Title'),course_list_description:txt(r,'Course List Description'),combining_and_placement_tips:txt(r,'Combining & Placement Tips')});
   for(const id of list(r,'Subject'))put('catalog_plan_subjects',{source_plan_id:r.id,source_subject_id:id});
   for(const id of list(r,'Grade(s)'))put('catalog_plan_grades',{source_plan_id:r.id,source_grade_id:id});
   for(const rotation of list(r,'Rotation(s)'))put('catalog_plan_rotations',{source_plan_id:r.id,rotation});
 }
 for(const r of editions.values()){
   const p=plans.get(one(r,'Curriculum Plan'));if(!p)throw Error('Missing edition plan');
   const method=required(r,'Scheduling Method');if(!['Use all','Choose one','From topics'].includes(method))throw Error('Invalid scheduling method');
   put('catalog_editions',{source_edition_id:r.id,source_plan_id:p.id,edition_display_title:required(r,'Edition Display Title'),writing_status:txt(r,'Writing Status'),edition_development_notes:txt(r,'Edition Development Notes'),focus_term_1:txt(r,'Focus Term 1'),focus_term_2:txt(r,'Focus Term 2'),focus_term_3:txt(r,'Focus Term 3'),scheduling_method:method,app_presentation_sort:presentationSort(r,p,plans,editions,subjects,grades)});
   put('catalog_edition_year_roles',{school_year:year,source_edition_id:r.id,publication_role:'Primary',source_status_field:'Next Publication Status'});
   list(r,'Connected Topic Editions').forEach((id,i)=>put('catalog_edition_topics',{parent_source_edition_id:r.id,child_source_edition_id:id,display_order:i+1}));
 }
 for(const r of selected.Scheduling)for(const id of list(r,'Lesson Plan Editions').filter(id=>editions.has(id))){
   put('catalog_edition_schedule_recommendations',{source_edition_id:id,source_schedule_id:r.id,display_text:required(r,'Schedule Info'),sessions_per_week:num(r,'WK'),weekly_plus:flag(r,'WK+'),minutes_per_session:num(r,'MIN'),minutes_plus:flag(r,'MIN+'),lesson_period:txt(r,'*/_'),teacher_attention:txt(r,'TEACH'),grade_band:txt(r,'(Opt) Grade Band'),extra_note:txt(r,'(Opt) Note')});
 }
 for(const r of selected['MA Library']){
   const member=flag(r,'Is Member ONLY'),delay=flag(r,'Delay Live Link');
   put('catalog_resources',{source_resource_id:r.id,title:required(r,'Resource Title'),author_creator:txt(r,'Author/Creator'),isbn_asin:txt(r,'ISBN-ASIN'),resource_type:txt(r,'Resource Type'),rationale:txt(r,'➜ RATIONALE'),notes:txt(r,'NOTE:'),availability_status:txt(r,'Availability'),review_status:txt(r,'Review Status'),member_only:member,delay_live_link:delay,substitution_note:txt(r,'➜ May sub'),alternate_format_tags:list(r,'Alt. Resource Tag'),image_attachment_id:f(r,'Image')?.[0]?.id??null,save_for_preparation:flag(r,'SAVE'),print_for_preparation:flag(r,'PRINT'),discount_note:txt(r,'DISCOUNT:'),discount_code:txt(r,'with code')});
   for(const n of [1,2]){const url=txt(r,'Link '+n+' URL');if(!url)continue;let valid=false;try{valid=url.startsWith('https://')&&new URL(url).protocol==='https:'}catch{}if(!valid){warn('nonHttpsOrInvalidResourceLink');continue;}put('catalog_resource_links',{source_resource_id:r.id,link_position:n,link_label:txt(r,'Link '+n+' Text'),link_url:url,member_only:member||delay||flag(r,'Link '+n+' Member ONLY')});}
 }
 for(const r of selected['Resource Assignments']){
   put('catalog_resource_assignments',{source_assignment_id:r.id,source_edition_id:one(r,'Lesson Plan Edition'),role:txt(r,'Resource Role'),optional:flag(r,'Optional'),choose_one:flag(r,'Choose One'),display_order:num(r,'Display Order'),term_1_usage:txt(r,'Assigned T1'),term_2_usage:txt(r,'Assigned T2'),term_3_usage:txt(r,'Assigned T3'),term_1_note:txt(r,'Add note T1'),term_2_note:txt(r,'Add note T2'),term_3_note:txt(r,'Add note T3'),rationale:txt(r,'Course/Topic Level Rationale'),notes:txt(r,'Course/Topic Level Note(s)'),grade_level_tag:txt(r,'Grade Level Tag'),term_sort:num(r,'Term Sort')});
   list(r,'Resource').forEach((id,i)=>put('catalog_resource_assignment_items',{source_assignment_id:r.id,source_resource_id:id,item_order:i+1}));
 }
 for(const r of selected['Planning Choice Groups'])put('catalog_course_choice_groups',{source_group_id:r.id,title:required(r,'Choice Group'),guidance_message:txt(r,'Guidance Message'),publication_status:'Active'});
 for(const r of selected['Planning Choice Tags']){
   put('catalog_course_choice_tags',{source_tag_id:r.id,source_group_id:one(r,'Planning Choice Groups'),label:required(r,'Choice Tag'),sort_order:num(r,'Opt. Tag Sort Order'),publication_status:'Active'});
   for(const id of list(r,'Curriculum Plans').filter(id=>plans.has(id)))put('catalog_course_choice_tag_options',{source_tag_id:r.id,source_plan_id:id});
 }
 for(const r of selected['MA Supply Library']??[]){
   put('catalog_supplies',{source_supply_id:r.id,title:required(r,'Supply'),quantity:txt(r,'QTY'),isbn_asin:txt(r,'ISBN/ASIN'),location_hint:txt(r,'Location to Find (Optional)'),household:flag(r,'Household Supply'),rationale:txt(r,'➜ RATIONALE:'),notes:txt(r,'➜ NOTE:'),substitution_note:txt(r,'➜ MAY SUB'),image_attachment_id:f(r,'Image')?.[0]?.id??null});
   for(const n of [1,2]){const url=txt(r,'Link '+n+' URL');if(!url)continue;if(!url.startsWith('https://')){warn('nonHttpsSupplyLink');continue;}put('catalog_supply_links',{source_supply_id:r.id,link_position:n,link_label:txt(r,'Link '+n+' Text'),link_url:url});}
 }
 for(const r of selected['Supply Assignments']??[]){
   put('catalog_supply_assignments',{source_assignment_id:r.id,source_edition_id:one(r,'Lesson Plan Edition'),choose_one:flag(r,'Choose One'),optional:flag(r,'Optional'),group_supply:flag(r,'Group Supply'),display_order:num(r,'Display Order'),quantity_override:txt(r,'QTY Override'),scope:txt(r,'Scope'),term_1_usage:txt(r,'Assigned T1'),term_2_usage:txt(r,'Assigned T2'),term_3_usage:txt(r,'Assigned T3'),rationale:txt(r,'Course/Topic Level Rationale'),notes:txt(r,'Course/Topic Level Note(s)')});
   list(r,'Supply').forEach((id,i)=>put('catalog_supply_assignment_items',{source_assignment_id:r.id,source_supply_id:id,item_order:i+1}));
 }
 for(const r of selected['Sample Schedules']??[])put('catalog_sample_schedules',{source_sample_id:r.id,title:required(r,'Sample Schedule Title'),source_grade_id:one(r,'Grade'),rotation:txt(r,'Rotation'),publication_status:required(r,'Sample Schedule Status'),notes:txt(r,'Notes')});
 for(const r of selected['Sample Schedule Placements']??[]){
   const e=list(r,'Lesson Plan Edition'),course=list(r,'Course Level Connection'),rec=list(r,'Placement Schedule Info');
   // Draft provenance can reference retired editions; never fabricate replacements.
   put('catalog_sample_placements',{source_placement_id:r.id,source_sample_id:one(r,'Sample Schedule'),source_edition_ids:e,course_context_ids:course,source_schedule_ids:rec,day:txt(r,'Day'),lesson_period:txt(r,'*/_'),position:num(r,'Position'),notes:txt(r,'Notes'),ready_for_import:e.length===1&&editions.has(e[0])&&course.length===1&&editions.has(course[0])&&rec.length===1&&rows.catalog_edition_schedule_recommendations?.some(x=>x.source_edition_id===e[0]&&x.source_schedule_id===rec[0])===true&&!!txt(r,'Day')&&!!txt(r,'*/_')&&num(r,'Position')!=null});
 }
 for(const r of selected['MA Publishers']??[])put('catalog_publishers',{source_publisher_id:r.id,title:required(r,'Name'),imprint:txt(r,'Imprint')});
 const publisherIds=new Set((selected['MA Publishers']??[]).map(r=>r.id));
 for(const r of selected['MA Library'])for(const id of list(r,'MA Publishers').filter(id=>publisherIds.has(id)))put('catalog_resource_publishers',{source_resource_id:r.id,source_publisher_id:id});
 return {rows,warnings,counts:Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,v.length]))};
}
// Port of the existing subject-specific presentation order migration.
export function presentationSort(r,p,plans,editions,subjects,grades){
 const source=txt(p,'Plan Sort'),type=required(p,'Plan Type'),title=required(p,'Display Title');
 const subIds=list(p,'Subject'),ss=subIds.map(id=>subjects.get(id)).filter(Boolean).sort((a,b)=>(num(a,'Subject Sort')??Infinity)-(num(b,'Subject Sort')??Infinity)||required(a,'Subjects').localeCompare(required(b,'Subjects')));
 const subject=ss[0]?required(ss[0],'Subjects'):null;
 const children=list(r,'Connected Topic Editions').map(id=>editions.get(id)).filter(Boolean).map(e=>plans.get(one(e,'Curriculum Plan'))).filter(x=>x&&list(x,'Subject').some(id=>subIds.includes(id))).map(x=>txt(x,'Plan Sort')).filter(Boolean).sort();
 const base=type==='Combined Course'?(children[0]??source):source;
 if(!base||type==='Topic')return base;
 const gs=list(p,'Grade(s)').map(id=>grades.get(id)).filter(Boolean).map(g=>num(g,'Grades')).filter(x=>x!=null);
 const g=gs.length?String(Math.min(...gs)).padStart(2,'0'):null;
 const prefix=base.slice(0,2),country={'U.S.':'1',Canada:'2'}[txt(p,'Country')]??'0';
 if(subject==='Citizenship'&&title==='Plutarch: Beginner Track')return prefix+'Z'+base;
 if(['History','Citizenship','Math','Modern Language'].includes(subject)&&g==null)return null;
 if(['History','Citizenship'].includes(subject))return prefix+'G'+g+'C'+country+'-'+base;
 if(subject==='Math'){if(title.startsWith('Story of '))return prefix+'Z'+g+'-'+base;const k=title.startsWith('RightStart Math:')?'10':title.startsWith('Beast Academy Math:')?'20':title.startsWith('Mathematics:')?'25':title.startsWith('Denison')?'30':'40';return prefix+'G'+g+'P'+k+'-'+base;}
 if(subject==='Modern Language')return prefix+'L'+(title.includes('Spanish')?'1':title.includes('French')?'2':'9')+'G'+g+'-'+base;
 return base;
}
