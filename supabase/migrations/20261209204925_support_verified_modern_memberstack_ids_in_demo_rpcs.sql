DO $migration$
DECLARE r record; n integer := 0;
BEGIN
 FOR r IN SELECT oid, pg_get_functiondef(oid) AS def FROM pg_proc WHERE pronamespace='public'::regnamespace AND prokind='f' AND proname = ANY(ARRAY['demo_plan_apply','demo_plan_arrangements','demo_plan_book_decisions','demo_plan_book_substitution','demo_plan_custom_course','demo_plan_list_action','demo_plan_manage','demo_plan_priorities','demo_plan_private_books','demo_plan_shared_arrangements','demo_plan_shared_priorities','demo_students_apply']) LOOP
 IF position('p_member_id !~ ''^[0-9a-f]{24}$''' in r.def)=0 THEN RAISE EXCEPTION 'unexpected definition %',r.oid; END IF;
 EXECUTE replace(r.def,'p_member_id !~ ''^[0-9a-f]{24}$''','p_member_id !~ ''^([0-9a-f]{24}|mem_[A-Za-z0-9]{25})$''');
 n:=n+1;
 END LOOP;
 IF n<>12 THEN RAISE EXCEPTION 'unexpected function count %',n; END IF;
END $migration$;
