import {resolveDailyAlignment} from "./daily-alignment.mjs";
import {dailyLayout,contiguousRuns} from "./daily-layout.mjs";

// Read-only print projection. Use the board's shared timing and compact tracks;
// express the same cells as table row/column spans so paper can paginate.
export function dailyPrintProjection(input){
 return alignedPrintProjection(resolveDailyAlignment(input),input.studentIds);
}
// Reuse already-resolved full-roster alignment. Filtering a visible student
// must not change the absolute clock or ordinal combined partners.
export function alignedPrintProjection(full,studentIds){
 const alignment={...full,lanes:studentIds.flatMap(id=>full.lanes.filter(l=>l.studentId===id)),nodes:full.nodes.filter(n=>n.studentIds.some(id=>studentIds.includes(id)))};
 const layout=dailyLayout(alignment);
 const totals=alignment.lanes.map(l=>l.scheduledMinutes);
 const columns=studentIds.length;
 const unresolvedSpacing=alignment.lanes.some(l=>l.unresolvedSpacing.length>0);
 const note=alignment.conflict?"Combined lesson order unresolved; individual sequences shown.":!layout?"Some lesson times are unknown; individual sequences shown.":unresolvedSpacing?"Some displaced open time is not shown.":null;
 if(!layout){
  const count=Math.max(1,...alignment.lanes.map(l=>l.activities.length));
  return {totals,note,rows:Array.from({length:count},(_,i)=>({height:30,offset:null,cells:alignment.lanes.map(l=>{
   const a=l.activities[i];return a?{kind:"activity",placementId:a.placementId,minutes:a.minutes,studentIds:[l.studentId],colSpan:1,rowSpan:1}:{kind:"empty",colSpan:1,rowSpan:1};
  })}))};
 }
 const {boundaries,tracks}=layout;
 const index=new Map(boundaries.map((t,i)=>[t,i]));
 const totalRows=Math.max(1,tracks.length);
 const occupancy=Array.from({length:totalRows},()=>Array(columns).fill(false));
 const starts=Array.from({length:totalRows},()=>new Map());
 function cell(start,end,colStart,colEnd,content){
  const row=index.get(start),last=index.get(end);
  if(row===undefined||last===undefined||last<=row)return;
  const rowSpan=last-row,colSpan=colEnd-colStart;
  starts[row].set(colStart,{...content,rowSpan,colSpan});
  for(let r=row;r<last;r++)for(let c=colStart;c<colEnd;c++)occupancy[r][c]=true;
 }
 for(const node of alignment.nodes){
  for(const run of contiguousRuns(studentIds,node.studentIds)){
   const lane=alignment.lanes[run.start],a=lane.activities.find(a=>a.nodeId===node.id);
   if(a)cell(node.start,node.end,run.start,run.end,{kind:"activity",placementId:a.placementId,minutes:node.minutes,studentIds:node.studentIds,shared:node.shared});
  }
 }
 alignment.lanes.forEach((lane,c)=>{
  let end=0;
  for(const a of lane.activities){
   if(a.start>end)cell(end,a.start,c,c+1,{kind:"gap",minutes:a.start-end});
   end=a.end;
  }
  if(lane.elapsedMinutes>end)cell(end,lane.elapsedMinutes,c,c+1,{kind:"gap",minutes:lane.elapsedMinutes-end});
 });
 return {totals,note,rows:Array.from({length:totalRows},(_,r)=>{
  const cells=[];
  for(let c=0;c<columns;c++){
   if(starts[r].has(c))cells.push(starts[r].get(c));
   else if(!occupancy[r][c])cells.push({kind:"empty",colSpan:1,rowSpan:1});
  }
  return {offset:boundaries[r]??null,height:Math.max(1,Math.ceil((tracks[r]??30)*.72)),cells};
 })};
}
