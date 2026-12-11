// Pure comparison; no database calls or deletions. Field lists are explicit
// so app-managed columns are not erased by missing source fields.
function keyOf(row, keys) {
  const parts=keys.map(k=>row[k]);
  if(parts.some(v=>!(typeof v==='string'&&v.trim())&&!Number.isSafeInteger(v)))throw Error('Missing or invalid identity');
  return JSON.stringify(parts);
}
function indexed(rows, keys, releaseId) {
  const map=new Map();
  for(const row of rows){
    if(row.release_id!==releaseId)throw Error('Cross-release row');
    const key=keyOf(row,keys);
    if(map.has(key))throw Error('Duplicate identity');
    map.set(key,row);
  }
  return map;
}
function canonical(v){
  if(Array.isArray(v))return v.map(canonical);
  if(v!==null&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]));
  return v;
}
export function compareCatalogRows({existing,candidate,releaseId,keys,fields}){
  if(typeof releaseId!=='string'||!releaseId||!keys.length||!fields.length||new Set([...keys,...fields]).size!==keys.length+fields.length||fields.includes('release_id'))throw Error('Invalid comparison contract');
  const old=indexed(existing,keys,releaseId),next=indexed(candidate,keys,releaseId);
  const insert=[],update=[],unchanged=[],missing=[];
  for(const [key,row] of next){
    const projected={release_id:releaseId,...Object.fromEntries(keys.map(k=>[k,row[k]]))};
    for(const f of fields){
      if(!Object.hasOwn(row,f)||row[f]===undefined)throw Error('Candidate field missing: '+f);
      projected[f]=row[f];
    }
    const previous=old.get(key);
    if(!previous){insert.push(projected);continue;}
    const changed=fields.filter(f=>JSON.stringify(canonical(previous[f]))!==JSON.stringify(canonical(projected[f])));
    if(changed.length)update.push({row:projected,changed});
    else unchanged.push(key);
  }
  for(const [key,row] of old)if(!next.has(key))missing.push(Object.fromEntries(keys.map(k=>[k,row[k]])));
  return {insert,update,unchanged,missing,counts:{insert:insert.length,update:update.length,unchanged:unchanged.length,missing:missing.length}};
}
