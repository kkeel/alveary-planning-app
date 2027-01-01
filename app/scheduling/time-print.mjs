// Printable clock windows use the same timed placements as the on-screen board.
export function printClockWindows(section, limit=180) {
 const windows=[];
 const lessons=section.cells.flatMap(cell=>cell.lessons);
 let start=section.start;
 while(start<section.end){
  const target=Math.min(start+limit,section.end);
  let end=target;
  if(target<section.end){
   // Prefer a nearby boundary at which no lesson would need to be continued.
   const candidates=[...new Set(lessons.map(l=>l.end))].filter(t=>t>start+limit*.75&&t<=target).sort((a,b)=>b-a);
   end=candidates.find(t=>!lessons.some(l=>l.start<t&&l.end>t))??target;
  }
  const cells=section.cells.map(cell=>({...cell,lessons:cell.lessons.filter(l=>l.start<end&&l.end>start).map(l=>({...l,visibleStart:Math.max(start,l.start),visibleEnd:Math.min(end,l.end),continued:l.start<start,continues:l.end>end}))}));
  const ticks=new Set([start,end]);
  for(let t=Math.ceil(start/15)*15;t<end;t+=15)ticks.add(t);
  for(const cell of cells)for(const l of cell.lessons){ticks.add(l.visibleStart);ticks.add(l.visibleEnd);}
  windows.push({start,end,cells,ticks:[...ticks].sort((a,b)=>a-b)});
  start=end;
 }
 return windows;
}

// A continuous elapsed-time grid. Only cut after the first visible part of
// every intersected lesson has room for its full label.
export function trueScaleWindows(timeline,capacity,minimumMinutes){
 if(!Number.isFinite(capacity)||capacity<=0||timeline.end<=timeline.start)return null;
 const lessons=timeline.cells.flatMap(cell=>cell.lessons.map(l=>({...l,key:cell.day+":"+l.row.id})));
 const natural=new Set([timeline.start,timeline.end,...timeline.sectionStarts]);
 for(const l of lessons){natural.add(l.start);natural.add(l.end);}
 const boundaries=new Set(natural);
 for(let t=Math.ceil(timeline.start);t<timeline.end;t++)boundaries.add(t);
 const safe=[...boundaries].filter(t=>t>=timeline.start&&t<=timeline.end&&
  lessons.every(l=>t<=l.start||t>=l.end||t-l.start+1e-6>=(minimumMinutes[l.key]??l.end-l.start))).sort((a,b)=>a-b);
 const cutsAt=t=>lessons.filter(l=>l.start<t&&l.end>t).length;
 const windows=[];
 let start=timeline.start;
 while(start<timeline.end){
  const target=Math.min(start+capacity,timeline.end);
  const candidates=safe.filter(t=>t>start&&t<=target+1e-6);
  if(!candidates.length)return null;
  let end=candidates[candidates.length-1];
  if(target===timeline.end)end=timeline.end;
  else{
   const near=candidates.filter(t=>t>=start+capacity*.75);
   if(near.length)end=near.sort((a,b)=>cutsAt(a)-cutsAt(b)||Number(timeline.sectionStarts.includes(b))-Number(timeline.sectionStarts.includes(a))||Number(natural.has(b))-Number(natural.has(a))||Number(b%30===0)-Number(a%30===0)||Number(b%5===0)-Number(a%5===0)||b-a)[0];
  }
  const cells=timeline.cells.map(cell=>({...cell,lessons:cell.lessons.filter(l=>l.start<end&&l.end>start).map(l=>{
   const visibleStart=Math.max(start,l.start),visibleEnd=Math.min(end,l.end);
   return {...l,visibleStart,visibleEnd,continued:l.start<start,continues:l.end>end,showLabel:visibleEnd-visibleStart+1e-6>=(minimumMinutes[cell.day+":"+l.row.id]??l.end-l.start)};
  })}));
  const ticks=new Set([start,end,...timeline.sectionStarts.filter(t=>t>start&&t<end)]);
  for(let t=Math.ceil(start/30)*30;t<end;t+=30)ticks.add(t);
  for(const cell of cells)for(const l of cell.lessons){ticks.add(l.visibleStart);ticks.add(l.visibleEnd);}
  windows.push({start,end,cells,ticks:[...ticks].sort((a,b)=>a-b)});
  start=end;
 }
 return windows;
}

// Omit only whole empty windows. Every printed grid retains its original
// start/end and fixed scale, including any gaps inside occupied windows.
export function omitEmptyScaleWindows(windows){
 const result=[];
 let skipped;
 for(const window of windows){
  if(!window.cells.some(cell=>cell.lessons.length)){
   skipped={start:skipped?.start??window.start,end:window.end};
   continue;
  }
  result.push(skipped?{...window,skippedBefore:skipped}:window);
  skipped=undefined;
 }
 return result;
}

// A rhythm page contains whole lesson-index rows, never partial cards.
// Keep whole periods together when possible; exceptionally dense periods
// may continue on the next page using the same measured slot height.
export function planRhythmPages(sections,slotHeight,capacity,gap=6){
 if(!Number.isFinite(slotHeight)||slotHeight<=0||capacity<=0)return null;
 const pages=[];let page=[],used=0;
 const finish=()=>{if(page.length)pages.push(page);page=[];used=0;};
 for(const section of sections){
  let start=0;
  if(!section.rows)continue;
  const height=section.slotHeight??slotHeight;
  if(!Number.isFinite(height)||height<=0)return null;
  const full=section.heading+section.rows*height;
  if(full<=capacity&&page.length&&used+gap+full>capacity)finish();
  while(start<section.rows){
   const cost=(page.length?gap:0)+section.heading;
   const count=Math.min(section.rows-start,Math.floor((capacity-used-cost+1e-6)/height));
   if(count<=0){if(!page.length)return null;finish();continue;}
   page.push({period:section.period,start,end:start+count});
   used+=cost+count*height;start+=count;
   if(start<section.rows)finish();
  }
 }
 finish();
 return pages;
}


// Time Blocks uses independently measured lesson-index rows. Minimize physical
// pages first, then section splits, then uneven use of space. This can split a
// whole block at a safe row boundary rather than strand it on an extra sheet.
export function planBlockPages(sections,capacity,gap=6){
 if(!Number.isFinite(capacity)||capacity<=0||!Number.isFinite(gap)||gap<0)return null;
 const flat=[];
 for(const section of sections){
  if(!Number.isFinite(section.heading)||section.heading<0)return null;
  for(let i=0;i<section.rowHeights.length;i++){
   const height=section.rowHeights[i];
   if(!Number.isFinite(height)||height<=0)return null;
   flat.push({period:section.period,index:i,height,heading:section.heading});
  }
 }
 const best=Array(flat.length+1).fill(null);
 best[flat.length]={pages:[],splits:0,waste:0};
 for(let start=flat.length-1;start>=0;start--){
  let used=0;
  const slices=[];
  for(let end=start;end<flat.length;end++){
   const item=flat[end];
   if(end===start||item.index===0){
    used+=item.heading+(end===start?0:gap);
    slices.push({period:item.period,start:item.index,end:item.index+1});
   }else slices[slices.length-1].end=item.index+1;
   used+=item.height;
   if(used>capacity+1e-6)break;
   const tail=best[end+1];
   if(!tail)continue;
   const splits=tail.splits+(end+1<flat.length&&flat[end+1].index!==0?1:0);
   const waste=tail.waste+(capacity-used)**2;
   const count=tail.pages.length+1;
   const prev=best[start];
   if(!prev||count<prev.pages.length||count===prev.pages.length&&(splits<prev.splits||splits===prev.splits&&waste<prev.waste)){
    best[start]={pages:[slices.map(slice=>({...slice})),...tail.pages],splits,waste};
   }
  }
 }
 return best[0]?.pages??null;
}

// The neighbor's colored start edge already visually closes a lesson.
// Return only the clock intervals where that neighbor has no lesson.
export function exposedEndRanges(start,end,neighbors){
 if(end<=start)return [];
 const covered=neighbors.map(n=>[Math.max(start,n.visibleStart),Math.min(end,n.visibleEnd)]).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);
 const exposed=[];let cursor=start;
 for(const [a,b] of covered){
  if(a>cursor)exposed.push([cursor,a]);
  cursor=Math.max(cursor,b);
 }
 if(cursor<end)exposed.push([cursor,end]);
 return exposed;
}
