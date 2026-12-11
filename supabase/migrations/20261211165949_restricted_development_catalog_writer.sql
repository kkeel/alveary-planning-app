create role alveary_catalog_writer nologin nosuperuser nocreatedb nocreaterole noinherit nobypassrls;
grant usage on schema public to alveary_catalog_writer;
grant temporary on database postgres to alveary_catalog_writer;
do $$
declare t text;
begin
 foreach t in array array['catalog_subjects','catalog_grades','catalog_plans','catalog_plan_subjects','catalog_plan_grades','catalog_plan_rotations','catalog_editions','catalog_edition_year_roles','catalog_edition_topics','catalog_edition_schedule_recommendations','catalog_resources','catalog_resource_links','catalog_resource_assignments','catalog_resource_assignment_items','catalog_course_choice_groups','catalog_course_choice_tags','catalog_course_choice_tag_options','catalog_supplies','catalog_supply_links','catalog_supply_assignments','catalog_supply_assignment_items','catalog_sample_schedules','catalog_sample_placements','catalog_publishers','catalog_resource_publishers'] loop
 execute format('grant select,insert,update,delete on public.%I to alveary_catalog_writer',t);
 execute format('create policy curriculum_writer_2027 on public.%I for all to alveary_catalog_writer using (release_id = %L::uuid) with check (release_id = %L::uuid)',t,'2f0d2641-be1c-4f60-833a-4f09b10accf6','2f0d2641-be1c-4f60-833a-4f09b10accf6');
 end loop;
end $$;
grant select on public.catalog_releases, public.catalog_release_routes to alveary_catalog_writer;
grant update(revision,validated_at,validation_report) on public.catalog_releases to alveary_catalog_writer;
create policy curriculum_writer_release_read on public.catalog_releases for select to alveary_catalog_writer using (id='2f0d2641-be1c-4f60-833a-4f09b10accf6');
create policy curriculum_writer_release_update on public.catalog_releases for update to alveary_catalog_writer using (id='2f0d2641-be1c-4f60-833a-4f09b10accf6' and lifecycle='draft') with check (id='2f0d2641-be1c-4f60-833a-4f09b10accf6' and lifecycle='draft');
create policy curriculum_writer_routes_read on public.catalog_release_routes for select to alveary_catalog_writer using (release_id='2f0d2641-be1c-4f60-833a-4f09b10accf6');
grant select,insert on public.catalog_refresh_runs to alveary_catalog_writer;
create policy curriculum_writer_history on public.catalog_refresh_runs for all to alveary_catalog_writer using (release_id='2f0d2641-be1c-4f60-833a-4f09b10accf6') with check (release_id='2f0d2641-be1c-4f60-833a-4f09b10accf6');
