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
