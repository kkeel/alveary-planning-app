// Authenticated, read-only development sample catalog. Never writes to a family plan.
import {createClient} from "npm:@supabase/supabase-js@2.119.0";
import {YEAR,RELEASE,projectSamples} from "./model.mjs";
const origins=new Set(["https://plan.alveary.org","https://kkeel.github.io","http://localhost:3000"]);
function reply(req:Request,status:number,body:unknown){
 const headers=new Headers({"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin"});
 const origin=req.headers.get("Origin");
 if(origin&&origins.has(origin)){headers.set("Access-Control-Allow-Origin",origin);headers.set("Access-Control-Allow-Methods","POST, OPTIONS");headers.set("Access-Control-Allow-Headers","authorization, apikey, content-type, x-client-info");}
 return new Response(status===204?null:JSON.stringify(body),{status,headers});
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return reply(req,204,null);
 if(req.method!=="POST")return reply(req,405,{error:"method_not_allowed"});
 const auth=req.headers.get("Authorization")??"";
 if(!/^Bearer [A-Za-z0-9._-]+$/.test(auth)||auth.length>9000)return reply(req,401,{error:"sign_in_required"});
 try{
  const url=Deno.env.get("SUPABASE_URL");
  const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")??"{}").default;
  if(!url||!key)return reply(req,503,{error:"samples_unavailable"});
  const admin=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
  const {data:caller,error:authError}=await admin.auth.getUser(auth.slice(7));
  if(authError||!caller.user||caller.user.is_anonymous)return reply(req,401,{error:"sign_in_required"});
  const entitlement=await fetch(url+"/functions/v1/memberstack-plan-access",{method:"POST",headers:{Authorization:auth,apikey:key,"Content-Type":"application/json"},body:"{}",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(13000)});
  if(!entitlement.ok)return reply(req,403,{error:"demo_access_required"});
  const grant=await entitlement.json();
  if(grant?.access!=="demo"||grant.schoolYear!==YEAR)return reply(req,403,{error:"demo_access_required"});
  async function revision(){
   const {data,error}=await admin.from("catalog_releases").select("revision").eq("id",RELEASE).eq("school_year",YEAR).eq("lifecycle","draft").single();
   if(error||!data)throw Error("release_unavailable");return data.revision;
  }
  // Explicit columns, fixed release and stable pagination; do not send source records or internal fields.
  async function rows(table:string,columns:string,order:string[],active=false){
   const all=[];for(let start=0;;start+=500){
    let q=admin.from(table).select(columns).eq("release_id",RELEASE);
    if(active)q=q.eq("catalog_active",true);
    for(const column of order)q=q.order(column,{ascending:true});
    const {data,error}=await q.range(start,start+499);
    if(error||!data)throw Error("catalog_read_failed");
    all.push(...data);if(data.length<500)return all;
   }
  }
  const before=await revision();
  const [samples,placements,editions,recommendations,grades,subjects,planSubjects]=await Promise.all([
   rows("catalog_sample_schedules","source_sample_id,source_grade_id,rotation,publication_status,notes,catalog_active",["source_sample_id"],true),
   rows("catalog_sample_placements","source_placement_id,source_sample_id,source_edition_ids,course_context_ids,source_schedule_ids,day,lesson_period,position,notes,ready_for_import,catalog_active",["source_placement_id"],true),
   rows("catalog_editions","source_edition_id,source_plan_id,edition_display_title,catalog_active",["source_edition_id"],true),
   rows("catalog_edition_schedule_recommendations","source_edition_id,source_schedule_id,minutes_per_session,minutes_plus,teacher_attention,lesson_period,extra_note",["source_edition_id","source_schedule_id"]),
   rows("catalog_grades","source_grade_id,grade",["source_grade_id"],true),
   rows("catalog_subjects","source_subject_id,title",["source_subject_id"],true),
   rows("catalog_plan_subjects","source_plan_id,source_subject_id",["source_plan_id","source_subject_id"])
  ]);
  if(await revision()!==before)return reply(req,503,{error:"catalog_refreshing"});
  return reply(req,200,{year:YEAR,revision:before,samples:projectSamples({samples,placements,editions,recommendations,grades,subjects,planSubjects})});
 }catch{return reply(req,503,{error:"samples_unavailable"});}
});
