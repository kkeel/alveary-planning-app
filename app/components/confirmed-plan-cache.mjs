// Tab-local confirmed snapshots only. A cache entry is never an authorization grant.
const PREFIX="alveary:confirmed-plan:v1:";
const MAX_AGE=30*60*1000;
export const cacheKey=(account)=>PREFIX+account+":2027-28:demo";
export function readConfirmedPlan(storage,account,validate,now=Date.now()){
  if(!account)return null;
  try{
    const raw=storage.getItem(cacheKey(account));if(!raw)return null;
    const entry=JSON.parse(raw);
    if(entry.account!==account||!Number.isFinite(entry.savedAt)||entry.savedAt>now||now-entry.savedAt>MAX_AGE||!validate(entry.snapshot)){
      storage.removeItem(cacheKey(account));return null;
    }
    return entry.snapshot;
  }catch{return null;}
}
export function writeConfirmedPlan(storage,account,snapshot,now=Date.now()){
  if(!account)return;
  try{storage.setItem(cacheKey(account),JSON.stringify({account,savedAt:now,snapshot}));}catch{}
}
export function clearConfirmedPlans(storage){
  try{for(let i=storage.length-1;i>=0;i--){const k=storage.key(i);if(k?.startsWith(PREFIX))storage.removeItem(k);}}catch{}
}
export function canAcceptRefresh(startRevision,currentRevision,pending,active){
  return active&&startRevision===currentRevision&&pending===0;
}
