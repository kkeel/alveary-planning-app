// Public-safe course/book projection only. Protected resource data uses a separate JWT-verified endpoint.
import {createClient} from "npm:@supabase/supabase-js@2.119.0";
const origins=new Set(["https://plan.alveary.org","https://kkeel.github.io","http://localhost:3000"]);
function reply(req:Request,status:number,body:unknown){
 const headers=new Headers({"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin"});
 const origin=req.headers.get("Origin");
 if(origin&&origins.has(origin)){headers.set("Access-Control-Allow-Origin",origin);headers.set("Access-Control-Allow-Methods","POST, OPTIONS");headers.set("Access-Control-Allow-Headers","apikey, content-type, authorization, x-client-info");}
 return new Response(status===204?null:JSON.stringify(body),{status,headers});
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return reply(req,204,null);
 if(req.method!=="POST")return reply(req,405,{error:"method_not_allowed"});
 try{
  const url=Deno.env.get("SUPABASE_URL");
  const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")??"{}").default;
  if(!url||!key)return reply(req,503,{error:"catalog_unavailable"});
  const admin=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
  const {data,error}=await admin.rpc("read_development_curriculum");
  if(error||!data||!data.courses?.courses?.length||!data.books?.resources?.length)return reply(req,503,{error:"catalog_unavailable"});
  return reply(req,200,data);
 }catch{return reply(req,503,{error:"catalog_unavailable"});}
});
