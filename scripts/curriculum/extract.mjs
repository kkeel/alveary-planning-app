import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { validateEditions, TARGET_YEAR } from './preflight.mjs';
import { normalizeCatalog } from './normalize.mjs';
export const schema = JSON.parse(await readFile(new URL('./source-schema.json', import.meta.url), 'utf8'));
const BASE = 'appzITUxxmM6cO5m1';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
export async function readTable(name, token, fetcher = fetch, wait = pause) {
  if (!token || !Object.hasOwn(schema,name)) throw Error('Missing credential or unrecognized table');
  const config = schema[name], records = [], offsets = new Set(), ids = new Set();
  let offset;
  do {
    const url = new URL('https://api.airtable.com/v0/'+BASE+'/'+config.id);
    url.searchParams.set('returnFieldsByFieldId','true');
    url.searchParams.set('pageSize','100');
    for (const field of config.fields) url.searchParams.append('fields[]',field.id);
    if (offset) url.searchParams.set('offset',offset);
    let response;
    for (let attempt=0;attempt<5;attempt++) {
      await wait(250);
      response = await fetcher(url,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(30000),redirect:'error'});
      if (response.ok || (response.status!==429 && response.status<500)) break;
      await wait(response.status===429?30000:1000*(attempt+1));
    }
    if (!response.ok) throw Error(name+': HTTP '+response.status);
    const page=await response.json();
    if (!Array.isArray(page.records)) throw Error(name+': malformed page');
    for (const row of page.records) {
      if (!/^rec[A-Za-z0-9]{14}$/.test(row.id??'') || ids.has(row.id)) throw Error(name+': missing or duplicate ID');
      ids.add(row.id);
      const fields={};
      for (const field of config.fields) if (Object.hasOwn(row.fields??{},field.id)) fields[field.name]=row.fields[field.id];
      records.push({id:row.id,fields});
    }
    offset=page.offset;
    if (offset && (typeof offset!=='string'||offsets.has(offset))) throw Error(name+': repeated or invalid cursor');
    if (offset) offsets.add(offset);
  } while(offset);
  return records;
}
const links=(r,f)=>Array.isArray(r.fields[f])?r.fields[f]:[];
const index=rows=>new Map(rows.map(r=>[r.id,r]));
export function selectYear(tables,year) {
  const preflight=validateEditions(tables['Lesson Plan Editions'],year);
  if (!preflight.valid) throw Error('Edition year/method validation failed');
  const editions=tables['Lesson Plan Editions'].filter(r=>r.fields['Next Publication Status']==='Primary');
  const editionIds=new Set(editions.map(r=>r.id));
  const planIds=new Set(editions.flatMap(r=>links(r,'Curriculum Plan')));
  const plans=tables['Curriculum Plans'].filter(r=>planIds.has(r.id));
  const errors={}, warnings={};
  const bump=(o,k)=>{o[k]=(o[k]??0)+1};
  const check=(rows,field,target,key,required=false)=>{for(const row of rows){const values=links(row,field);if(required&&!values.length)bump(errors,key+'Missing');for(const id of values)if(!target.has(id))bump(errors,key+'Broken')}};
  check(editions,'Curriculum Plan',index(plans),'editionPlan',true);
  for(const r of editions)if(links(r,'Curriculum Plan').length!==1)bump(errors,'editionPlanMultiplicity');
  check(editions,'Connected Topic Editions',index(editions),'editionTopic');
  check(plans,'Subject',index(tables.Subjects),'planSubject',true);
  check(plans,'Grade(s)',index(tables.Grades),'planGrade');
  const assignments=tables['Resource Assignments'].filter(r=>links(r,'Lesson Plan Edition').some(id=>editionIds.has(id)));
  const supplies=tables['Supply Assignments'].filter(r=>links(r,'Lesson Plan Edition').some(id=>editionIds.has(id)));
  const resources=tables['MA Library'].filter(r=>assignments.some(a=>links(a,'Resource').includes(r.id)));
  const supplyItems=tables['MA Supply Library'].filter(r=>supplies.some(a=>links(a,'Supply').includes(r.id)));
  check(assignments,'Resource',index(resources),'resourceAssignment',true);
  check(supplies,'Supply',index(supplyItems),'supplyAssignment',true);
  for(const r of [...assignments,...supplies])if(links(r,'Lesson Plan Edition').length!==1)bump(errors,'assignmentEditionMultiplicity');
  const scheduling=tables.Scheduling.filter(r=>links(r,'Lesson Plan Editions').some(id=>editionIds.has(id)));
  const samples=tables['Sample Schedules'].filter(r=>{const y=r.fields['Publication Year'];return Array.isArray(y)?y.includes(year):y===year});
  const sampleIds=new Set(samples.map(r=>r.id));
  const placements=tables['Sample Schedule Placements'].filter(r=>links(r,'Sample Schedule').some(id=>sampleIds.has(id)));
  for(const r of placements){if(!r.fields.Day||r.fields.Position==null)bump(warnings,'incompleteSamplePlacement');if(!links(r,'Lesson Plan Edition').some(id=>editionIds.has(id)))bump(warnings,'sampleEditionOutsideSelection')}
  const tags=tables['Planning Choice Tags'].filter(r=>r.fields['Next Publication Status']==='Active');
  const groups=tables['Planning Choice Groups'].filter(r=>tags.some(t=>links(t,'Planning Choice Groups').includes(r.id)));
  check(tags,'Planning Choice Groups',index(groups),'choiceGroup',true);
  for(const r of tags)if(!links(r,'Curriculum Plans').some(id=>planIds.has(id)))bump(warnings,'choiceTagWithoutEligiblePlan');
  const publishers=tables['MA Publishers'].filter(r=>resources.some(b=>links(b,'MA Publishers').includes(r.id)));
  const selected={'Subjects':tables.Subjects,'Grades':tables.Grades,'Curriculum Plans':plans,'Lesson Plan Editions':editions,'Resource Assignments':assignments,'MA Library':resources,'Supply Assignments':supplies,'MA Supply Library':supplyItems,'Scheduling':scheduling,'Sample Schedules':samples,'Sample Schedule Placements':placements,'Planning Choice Groups':groups,'Planning Choice Tags':tags,'MA Publishers':publishers};
  for(const [name,rows] of [['book',resources],['supply',supplyItems]])for(const r of rows)if(!r.fields.Image?.length)bump(warnings,name+'MissingImage');
  return {selected,report:{year,methods:preflight.methods,sourceCounts:Object.fromEntries(Object.entries(tables).map(([n,v])=>[n,v.length])),selectedCounts:Object.fromEntries(Object.entries(selected).map(([n,v])=>[n,v.length])),errors,warnings,valid:Object.keys(errors).length===0}};
}
export async function extractYear(year,token){
  if(year!==TARGET_YEAR)throw Error('Unsupported publication year');
  const tables={};
  for(const name of Object.keys(schema))tables[name]=await readTable(name,token);
  return selectYear(tables,year);
}
export async function main(){
  const year=process.env.PUBLICATION_YEAR;
  const {selected,report}=await extractYear(year,process.env.AIRTABLE_CURRICULUM_READ_TOKEN);
  console.log(JSON.stringify(report,null,2));
  if(!report.valid){process.exitCode=1;return;}
  const normalized=normalizeCatalog(selected,'2f0d2641-be1c-4f60-833a-4f09b10accf6',year);
  console.log(JSON.stringify({normalizedCounts:normalized.counts,normalizationWarnings:normalized.warnings,normalizationOnly:true},null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(error=>{const msg=String(error.message);console.error(/^(Expected (text|integer|checkbox|array|one link): |Missing text: |Invalid scheduling method$)/.test(msg)?msg:'Full catalog extraction failed. No database or source records changed.');process.exitCode=1});
