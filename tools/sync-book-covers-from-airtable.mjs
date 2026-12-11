/**
 * Publish stable WebP covers from Airtable to this app's GitHub Pages assets.
 * Use the canonical development catalog; defer newly protected covers.
 * Airtable signed attachment URLs are never stored in the repository.
 */
import { readFile, writeFile, mkdir, mkdtemp, rm, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile, spawnSync } from "node:child_process";
import { promisify } from "node:util";

const exec=promisify(execFile);
const token=process.env.AIRTABLE_PAT;
const baseId=process.env.AIRTABLE_BASE_ID || "appzITUxxmM6cO5m1";
const root=process.cwd();
const outDir=join(root,"public","book-covers");
const manifestPath=join(outDir,"manifest.json");
const mapPath=join(root,"app","books","book-cover-map.json");
if(!token){console.error("AIRTABLE_PAT is required to sync book covers.");process.exit(1);}
if(!/^app[A-Za-z0-9]{14}$/.test(baseId))throw Error("Invalid Airtable base ID");

const coverMap=JSON.parse(await readFile(mapPath,"utf8"));
const uri=new URL(process.env.SUPABASE_CURRICULUM_DB_URL||"");
if(!["postgres:","postgresql:"].includes(uri.protocol)||!uri.hostname.endsWith(".pooler.supabase.com")||decodeURIComponent(uri.username)!=="alveary_catalog_writer.fzitmrzuxxdmvrhftdkr"||(uri.port&&uri.port!=="5432"))throw Error("Expected restricted development session pooler");
const env={...process.env,PGHOST:uri.hostname,PGPORT:"5432",PGDATABASE:"postgres",PGUSER:decodeURIComponent(uri.username),PGPASSWORD:decodeURIComponent(uri.password),PGSSLMODE:"require",PGCONNECT_TIMEOUT:"15"};
delete env.SUPABASE_CURRICULUM_DB_URL;delete env.AIRTABLE_PAT;
const query="select coalesce(json_agg(json_build_object('id',r.source_resource_id,'attachment',r.image_attachment_id,'protected',r.member_only or r.delay_live_link)),'[]'::json) from public.catalog_resources r join public.catalog_releases c on c.id=r.release_id where c.school_year='2027-28' and c.lifecycle='draft' and r.catalog_active;";
const result=spawnSync("psql",["-X","-q","-t","-A","-w","-v","ON_ERROR_STOP=1"],{input:query,encoding:"utf8",env,timeout:60000});
if(result.status!==0)throw Error("Unable to read canonical catalog");
const rows=JSON.parse(result.stdout);
if(!Array.isArray(rows)||!rows.length||rows.some(r=>!/^rec[A-Za-z0-9]{14}$/.test(r.id)))throw Error("Invalid or empty canonical catalog");
 // Never introduce a previously non-public protected cover to public GitHub Pages.
const eligible=rows.filter(r=>!r.protected||Object.hasOwn(coverMap.legacyResourceIds,r.id));
const wanted=new Set(eligible.map(r=>r.id));
const expected=new Map(eligible.map(r=>[r.id,r.attachment]));
console.log(JSON.stringify({canonicalResources:rows.length,eligible:eligible.length,protectedDeferred:rows.length-eligible.length}));
let manifest={};
try{manifest=JSON.parse(await readFile(manifestPath,"utf8"));}catch{}
await mkdir(outDir,{recursive:true});
const tmp=await mkdtemp(join(tmpdir(),"alveary-covers-"));
const exists=async file=>{try{await access(file);return true;}catch{return false;}};

async function fetchRetry(url,options={},attempt=0){
  const response=await fetch(url,options);
  if((response.status===429||response.status>=500)&&attempt<4){
    const seconds=Math.max(1,Math.min(10,Number(response.headers.get("retry-after"))||2*(attempt+1)));
    await new Promise(resolve=>setTimeout(resolve,seconds*1000));
    return fetchRetry(url,options,attempt+1);
  }
  if(!response.ok)throw Error("HTTP "+response.status+" from "+new URL(url).hostname);
  return response;
}
async function readImages(){
  const found=new Map();let offset;
  do{
    const url=new URL("https://api.airtable.com/v0/"+baseId+"/MA%20Library");
    url.searchParams.set("pageSize","100");
    url.searchParams.append("fields[]","Image");
    if(offset)url.searchParams.set("offset",offset);
    const response=await fetchRetry(url.toString(),{headers:{Authorization:"Bearer "+token}});
    const page=await response.json();
    for(const record of page.records||[])if(wanted.has(record.id))found.set(record.id,record);
    offset=page.offset;
  }while(offset);
  return found;
}
const stats={unchanged:0,updated:0,withoutImage:0,missingRecord:0,failed:[]};
try{
  const images=await readImages();
  for(const id of wanted){
    const record=images.get(id);
    if(!record){stats.missingRecord++;stats.failed.push({id,reason:'Canonical resource missing from Airtable'});continue;}
    const attachment=record.fields?.Image?.[0];
    if(!attachment?.url||!attachment?.id){if(expected.get(id))stats.failed.push({id,reason:'Expected attachment missing; refresh curriculum first'});else stats.withoutImage++;continue;}
    if(attachment.id!==expected.get(id)){stats.failed.push({id,reason:'Attachment changed since curriculum refresh'});continue;}
    const dest=join(outDir,id+".webp");
    if(manifest[id]?.attachmentId===attachment.id&&await exists(dest)){stats.unchanged++;continue;}
    const tempIn=join(tmp,id+".input"),tempOut=join(tmp,id+".webp");
    try{
      const response=await fetchRetry(attachment.url);
      const data=Buffer.from(await response.arrayBuffer());
      if(data.byteLength>20_000_000)throw Error("Attachment too large");
      await writeFile(tempIn,data);
      await exec("convert",[
        tempIn+"[0]","-auto-orient","-thumbnail","160x220",
        "-background","white","-gravity","center",
        "-extent","160x220","-strip","-quality","80",tempOut
      ]);
      await writeFile(dest,await readFile(tempOut));
      manifest[id]={attachmentId:attachment.id,updatedAt:new Date().toISOString()};
      stats.updated++;
    }catch(error){stats.failed.push({id,reason:String(error.message).slice(0,120)});}
  }
  const available=[];
  for(const id of wanted)if(await exists(join(outDir,id+".webp")))available.push(id);
  coverMap.newCoverIds=available.sort();
  coverMap.totalBookCount=rows.length;
  await writeFile(mapPath,JSON.stringify(coverMap,null,2)+"\n");
  await writeFile(manifestPath,JSON.stringify(manifest,null,2)+"\n");
  console.log(JSON.stringify({...stats,available:available.length,total:wanted.size}));
  if(stats.failed.length)process.exitCode=1;
}finally{await rm(tmp,{recursive:true,force:true});}
