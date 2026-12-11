import { spawnSync } from 'node:child_process';
import { extractYear } from './extract.mjs';
import { normalizeCatalog } from './normalize.mjs';
import { buildRefreshSql,YEAR,RELEASE } from './refresh-sql.mjs';

function execute(sql,url){
 // Secret passed to libpq in the runner's environment, never logged or put in SQL.
 const parsed=new URL(url);
 if(!['postgres:','postgresql:'].includes(parsed.protocol))throw Error('Expected PostgreSQL connection URI');
 const expectedHost='db.fzitmrzuxxdmvrhftdkr.supabase.co';
 const direct=parsed.hostname===expectedHost;
 const pooled=parsed.hostname.endsWith('.pooler.supabase.com')&&decodeURIComponent(parsed.username).endsWith('.fzitmrzuxxdmvrhftdkr');
 if(!direct&&!pooled)throw Error('Database connection does not identify the Alveary Development project');
 if(parsed.port&&parsed.port!=='5432')throw Error('Use the session pooler or direct port 5432');
 // Do not allow arbitrary connection-string query parameters to override host/user.
 for(const key of parsed.searchParams.keys())if(!['sslmode','connect_timeout'].includes(key))throw Error('Unsupported connection URI parameter');
 const env={...process.env,PGHOST:parsed.hostname,PGPORT:parsed.port||'5432',PGUSER:decodeURIComponent(parsed.username),PGPASSWORD:decodeURIComponent(parsed.password),PGDATABASE:decodeURIComponent(parsed.pathname.slice(1))||'postgres',PGSSLMODE:'require',PGCONNECT_TIMEOUT:'15'};
 delete env.SUPABASE_CURRICULUM_DB_URL;
 delete env.AIRTABLE_CURRICULUM_READ_TOKEN;
 const result=spawnSync('psql',['-X','-q','-t','-A','-w','-v','ON_ERROR_STOP=1','-v','VERBOSITY=sqlstate'],{input:sql,encoding:'utf8',env,timeout:300000,maxBuffer:1024*1024});
 if(result.status!==0){
   const state=result.stderr?.match(/(?:ERROR|FATAL):\s+([0-9A-Z]{5})\b/)?.[1];
   // Do not echo SQL, row values, connection strings, or raw database errors.
   throw Error('Database transaction failed'+(state?' (SQLSTATE '+state+')':'')+'. No successful commit confirmed.');
 }
 return result.stdout.trim();
}
async function main(){
 const year=process.env.PUBLICATION_YEAR;
 const mode=process.env.REFRESH_MODE;
 const url=process.env.SUPABASE_CURRICULUM_DB_URL;
 if(year!==YEAR||!['dry-run','refresh'].includes(mode)||!url)throw Error('Missing approved year, mode or database credential');
 // Capture revision before fetching Airtable so stale/concurrent runs fail closed.
 const revision=Number(execute(`select revision from public.catalog_releases where id='${RELEASE}' and school_year='${YEAR}' and lifecycle='draft';`,url));
 if(!Number.isSafeInteger(revision)||revision<1)throw Error('Expected exactly one development catalog');
 const {selected,report}=await extractYear(year,process.env.AIRTABLE_CURRICULUM_READ_TOKEN);
 console.log(JSON.stringify(report,null,2));
 if(!report.valid)throw Error('Airtable validation failed');
 const normalized=normalizeCatalog(selected,RELEASE,year);
 console.log(JSON.stringify({normalizedCounts:normalized.counts,warnings:normalized.warnings},null,2));
 const sql=buildRefreshSql(normalized,{year,releaseId:RELEASE,expectedRevision:revision,commit:mode==='refresh'});
 const result=execute(sql,url);
 // Only the final aggregate report is output by the SQL generator.
 const counts=JSON.parse(result.split('\n').filter(Boolean).at(-1));
 console.log(JSON.stringify({year,mode,previousRevision:revision,counts,committed:mode==='refresh'},null,2));
}
main().catch(error=>{const msg=String(error.message);console.error(/^(Database transaction failed|Expected |Missing |Invalid |Unsupported |Use the |Airtable validation failed|Database connection does not identify)/.test(msg)?msg:'Curriculum refresh failed. Inspect configuration; no successful commit confirmed.');process.exitCode=1;});
