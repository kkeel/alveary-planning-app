// Fixed SQL contract; source values are encoded, never interpolated as SQL.
export const YEAR='2027-28';
export const RELEASE='2f0d2641-be1c-4f60-833a-4f09b10accf6';
// Parent tables first. "retain" means retire absent rows rather than deleting IDs.
export const TABLES=[
 ['catalog_subjects','source_subject_id','title subject_sort',true],
 ['catalog_grades','source_grade_id','grade title suggested_morning_minutes',true],
 ['catalog_plans','source_plan_id','plan_type display_title grade_plus grade_display plan_sort plan_status country_scope cycle_label cycle_title course_list_description combining_and_placement_tips',true],
 ['catalog_plan_subjects','source_plan_id source_subject_id',''],
 ['catalog_plan_grades','source_plan_id source_grade_id',''],
 ['catalog_plan_rotations','source_plan_id rotation',''],
 ['catalog_editions','source_edition_id','source_plan_id edition_display_title writing_status edition_development_notes focus_term_1 focus_term_2 focus_term_3 scheduling_method app_presentation_sort',true],
 ['catalog_edition_year_roles','school_year source_edition_id','publication_role source_status_field'],
 ['catalog_edition_topics','parent_source_edition_id child_source_edition_id','display_order'],
 ['catalog_edition_schedule_recommendations','source_edition_id source_schedule_id','display_text sessions_per_week weekly_plus minutes_per_session minutes_plus lesson_period teacher_attention grade_band extra_note'],
 ['catalog_resources','source_resource_id','title author_creator isbn_asin resource_type rationale notes availability_status review_status member_only delay_live_link substitution_note alternate_format_tags image_attachment_id save_for_preparation print_for_preparation discount_note discount_code',true],
 ['catalog_resource_links','source_resource_id link_position','link_label link_url member_only'],
 ['catalog_resource_assignments','source_assignment_id','source_edition_id role optional choose_one display_order term_1_usage term_2_usage term_3_usage term_1_note term_2_note term_3_note rationale notes grade_level_tag term_sort',true],
 ['catalog_resource_assignment_items','source_assignment_id source_resource_id','item_order'],
 ['catalog_course_choice_groups','source_group_id','title guidance_message publication_status',true],
 ['catalog_course_choice_tags','source_tag_id','source_group_id label sort_order publication_status',true],
 ['catalog_course_choice_tag_options','source_tag_id source_plan_id',''],
 ['catalog_supplies','source_supply_id','title quantity isbn_asin location_hint household rationale notes substitution_note image_attachment_id',true],
 ['catalog_supply_links','source_supply_id link_position','link_label link_url'],
 ['catalog_supply_assignments','source_assignment_id','source_edition_id choose_one optional group_supply display_order quantity_override scope term_1_usage term_2_usage term_3_usage rationale notes',true],
 ['catalog_supply_assignment_items','source_assignment_id source_supply_id','item_order'],
 ['catalog_sample_schedules','source_sample_id','title source_grade_id rotation publication_status notes',true],
 ['catalog_sample_placements','source_placement_id','source_sample_id source_edition_ids course_context_ids source_schedule_ids day lesson_period position notes ready_for_import',true],
 ['catalog_publishers','source_publisher_id','title imprint',true],
 ['catalog_resource_publishers','source_resource_id source_publisher_id','']
];
const split=s=>s?s.split(' '):[];
const encoded=x=>Buffer.from(JSON.stringify(x),'utf8').toString('base64');
export function buildRefreshSql(normalized,{year=YEAR,releaseId=RELEASE,expectedRevision,commit=false}={}){
 if(year!==YEAR||releaseId!==RELEASE||!Number.isSafeInteger(expectedRevision)||expectedRevision<1)throw Error('Invalid refresh target');
 if(!normalized?.rows||typeof normalized.rows!=='object')throw Error('Missing normalized catalog');
 const known=new Set(TABLES.map(t=>t[0]));
 for(const t of Object.keys(normalized.rows))if(!known.has(t))throw Error('Unexpected table');
 // A missing entity set is not evidence of deletion. These tables must exist and be nonempty.
 for(const t of ['catalog_subjects','catalog_grades','catalog_plans','catalog_editions','catalog_edition_year_roles','catalog_resources','catalog_resource_assignments','catalog_edition_schedule_recommendations','catalog_supplies','catalog_supply_assignments','catalog_sample_schedules'])if(!normalized.rows[t]?.length)throw Error('Empty required table: '+t);
 if(normalized.rows.catalog_editions.length!==normalized.rows.catalog_edition_year_roles.length)throw Error('Missing edition role');
 const q=["begin;","set local lock_timeout='10s';","set local statement_timeout='120s';",
 "select pg_advisory_xact_lock(hashtext('alveary-catalog-2027-28'));",
 `do $$ begin if not exists(select 1 from public.catalog_releases where id='${RELEASE}' and school_year='${YEAR}' and lifecycle='draft' and revision=${expectedRevision} for update) or exists(select 1 from public.catalog_release_routes where release_id='${RELEASE}' and status='active') then raise exception 'Catalog target changed or is not a private draft'; end if; end $$;`,
 "create temporary table refresh_counts(name text primary key, added bigint, changed bigint, missing bigint) on commit drop;"];
 for(const [t,keyText,fieldText,retain] of TABLES){
  const keys=['release_id',...split(keyText)],fields=split(fieldText),cols=[...keys,...fields];
  const data=(normalized.rows[t]??[]).map(r=>{
   if(r.release_id!==releaseId||cols.some(k=>!Object.hasOwn(r,k)||r[k]===undefined))throw Error('Missing or cross-year row: '+t);
   if(t==='catalog_edition_year_roles'&&(r.school_year!==year||r.publication_role!=='Primary'))throw Error('Invalid edition year role');
   return Object.fromEntries(cols.map(k=>[k,r[k]]));
  });
  const tmp='incoming_'+t;
  q.push(`create temporary table ${tmp} on commit drop as select ${cols.join(',')} from jsonb_populate_recordset(null::public.${t},convert_from(decode('${encoded(data)}','base64'),'UTF8')::jsonb);`);
  q.push(`alter table ${tmp} add primary key(${keys.join(',')});`);
  const match=keys.map(k=>'old.'+k+'=src.'+k).join(' and ');
  const changed=fields.length?`row(${fields.map(k=>'old.'+k).join(',')}) is distinct from row(${fields.map(k=>'src.'+k).join(',')})`:'false';
  const active=retain?' and old.catalog_active':t==='catalog_edition_year_roles'?" and old.publication_role='Primary'":'';
  q.push(`insert into refresh_counts select '${t}',(select count(*) from ${tmp} src where not exists(select 1 from public.${t} old where ${match})),(select count(*) from ${tmp} src join public.${t} old on ${match} where ${changed}${retain?' or not old.catalog_active':''}),(select count(*) from public.${t} old where old.release_id='${RELEASE}'${active} and not exists(select 1 from ${tmp} src where ${match}));`);
  // Existing item_order has a uniqueness constraint. Remove only changed-order rows
  // before reinsertion to allow swaps, plus stale relationship rows.
  if(!retain&&t!=='catalog_edition_year_roles'){
   const reorder=t==='catalog_resource_assignment_items'?' or exists(select 1 from '+tmp+' src where '+match+' and old.item_order is distinct from src.item_order)':'';
   q.push(`delete from public.${t} old where old.release_id='${RELEASE}' and (not exists(select 1 from ${tmp} src where ${match})${reorder});`);
  }
  if(retain)q.push(`update public.${t} old set catalog_active=false where old.release_id='${RELEASE}' and old.catalog_active and not exists(select 1 from ${tmp} src where ${match});`);
  if(t==='catalog_edition_year_roles')q.push(`update public.${t} old set publication_role='Retired' where old.release_id='${RELEASE}' and old.school_year='${YEAR}' and old.publication_role='Primary' and not exists(select 1 from ${tmp} src where ${match});`);
  const set=fields.map(k=>k+'=excluded.'+k);
  if(retain)set.push('catalog_active=true');
  const distinct=fields.length?`row(${fields.map(k=>'target.'+k).join(',')}) is distinct from row(${fields.map(k=>'excluded.'+k).join(',')})`:'false';
  q.push(`insert into public.${t} as target(${cols.join(',')}) select ${cols.join(',')} from ${tmp} where true on conflict(${keys.join(',')}) ${set.length?'do update set '+set.join(',')+' where '+distinct+(retain?' or not target.catalog_active':''):'do nothing'};`);
 }
 // No member table or publication route writes. Only record a successful change.
 q.push(`update public.catalog_releases set revision=revision+1, validated_at=now(),validation_report=(select jsonb_object_agg(name,jsonb_build_object('added',added,'changed',changed,'missing',missing)) from refresh_counts) where id='${RELEASE}' and exists(select 1 from refresh_counts where added+changed+missing>0);`);
 q.push(`insert into public.catalog_refresh_runs(release_id,revision,report) select id,revision,validation_report from public.catalog_releases where id='${RELEASE}' and exists(select 1 from refresh_counts where added+changed+missing>0);`);
 q.push("select jsonb_object_agg(name,jsonb_build_object('added',added,'changed',changed,'missing',missing)) from refresh_counts;");
 q.push(commit?'commit;':'rollback;');
 return q.join('\n')+'\n';
}
