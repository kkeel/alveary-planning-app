// Protected resource overlay for the private 2027-28 development catalog.
import {createClient} from "npm:@supabase/supabase-js@2.119.0";
const year="2027-28",release="2f0d2641-be1c-4f60-833a-4f09b10accf6";
const origins=new Set(["https://plan.alveary.org","https://kkeel.github.io","http://localhost:3000"]);
function reply(req:Request,status:number,body:object){
 const headers=new Headers({"Content-Type":"application/json","Cache-Control":"private, no-store","Vary":"Origin, Authorization"});
 const origin=req.headers.get("Origin");
 if(origin&&origins.has(origin)){headers.set("Access-Control-Allow-Origin",origin);headers.set("Access-Control-Allow-Methods","POST, OPTIONS");headers.set("Access-Control-Allow-Headers","authorization, apikey, content-type, x-client-info");}
 return new Response(status===204?null:JSON.stringify(body),{status,headers});
}
function secretKey(){try{return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")??"{}").default;}catch{return undefined;}}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return reply(req,204,{});
 if(req.method!=="POST")return reply(req,405,{error:"method_not_allowed"});
 const bearer=req.headers.get("Authorization")??"";
 if(!/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(bearer)||bearer.length>9000)return reply(req,401,{error:"sign_in_required"});
 const url=Deno.env.get("SUPABASE_URL"),key=secretKey();
 if(!url||!key)return reply(req,503,{error:"unavailable"});
 try{
  const admin=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
  const {data:auth,error:authError}=await admin.auth.getUser(bearer.slice(7));
  if(authError||!auth.user||auth.user.is_anonymous)return reply(req,401,{error:"sign_in_required"});
  const entitlement=await fetch(url+"/functions/v1/memberstack-plan-access",{method:"POST",headers:{Authorization:bearer,apikey:key,"Content-Type":"application/json"},body:"{}",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
  if(!entitlement.ok)return reply(req,403,{error:"testing_access_required"});
  const grant=await entitlement.json();
  if(grant?.access!=="demo"||grant?.schoolYear!==year)return reply(req,403,{error:"testing_access_required"});
  const {data:catalog,error:catalogError}=await admin.from("catalog_releases").select("revision").eq("id",release).eq("school_year",year).eq("lifecycle","draft").single();
  if(catalogError||!catalog)return reply(req,503,{error:"catalog_unavailable"});
  const {data:books,error:bookError}=await admin.from("catalog_resources").select("source_resource_id,member_only,delay_live_link,discount_note,discount_code").eq("release_id",release).eq("catalog_active",true).order("source_resource_id").limit(1000);
  const {data:links,error:linkError}=await admin.from("catalog_resource_links").select("source_resource_id,link_position,link_label,link_url,member_only").eq("release_id",release).order("source_resource_id").order("link_position").limit(1000);
  if(bookError||linkError||!books||!links||books.length>=1000||links.length>=1000)return reply(req,503,{error:"catalog_unavailable"});
  const {data:after,error:afterError}=await admin.from("catalog_releases").select("revision").eq("id",release).eq("lifecycle","draft").single();
  if(afterError||after?.revision!==catalog.revision)return reply(req,503,{error:"catalog_changed"});
  const resources=books.map(b=>({id:b.source_resource_id,discount:b.discount_note,discountCode:b.discount_code,links:b.delay_live_link?[]:links.filter(l=>l.source_resource_id===b.source_resource_id&&(b.member_only||l.member_only)&&/^https:\/\//.test(l.link_url)).map(l=>({label:l.link_label||"Resource",url:l.link_url}))})).filter(b=>b.discount||b.discountCode||b.links.length);
  return reply(req,200,{schoolYear:year,revision:catalog.revision,resources});
 }catch{return reply(req,503,{error:"unavailable"});}
});
