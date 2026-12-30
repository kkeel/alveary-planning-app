// Read-only projections of authored placements. Never change the source rows.
export const sampleBlockDefinitions=[
 {id:"together",title:"Together",period:"Morning",color:"#788d79"},
 {id:"guided",title:"Guided Work",period:"Morning",color:"#9690aa"},
 {id:"independent",title:"Independent Work",period:"Morning",color:"#b5a176"},
 {id:"afternoon",title:"Afternoon Work",period:"Afternoon",color:"#73999a"}
];
const originalDefinitions=[
 {id:"morning",title:"Morning",period:"Morning",color:"#9690aa"},
 sampleBlockDefinitions[sampleBlockDefinitions.length-1]
];
export function sampleBlockId(row,arrangement){
 if(row.period==="Afternoon")return "afternoon";
 if(arrangement!=="suggested")return "morning";
 if(row.shared===true)return "together";
 if(row.guidance==="Guided"||row.guidance==="Partly Guided")return "guided";
 // Unclassified morning lessons belong in Independent Work for this
 // suggested arrangement; their original guidance remains unchanged.
 return "independent";
}
export const SAMPLE_MORNING_START=510;
export const SAMPLE_AFTERNOON_START=840;
const rowsFor=(rows,day,id,arrangement)=>rows.filter(row=>row.day===day&&sampleBlockId(row,arrangement)===id)
 .sort((a,b)=>a.position-b.position||a.id.localeCompare(b.id));
const total=rows=>rows.reduce((sum,row)=>sum+row.minutes,0);
const longest=(rows,days,period)=>Math.max(0,...days.map(day=>total(rows.filter(row=>row.day===day&&row.period===period))));
// Keep the authored sequence and full durations. Only move the example
// morning start earlier if the longest day otherwise crosses afternoon.
export function sampleDefaultMorningStart(rows,days,afternoonStart=SAMPLE_AFTERNOON_START){
 const latest=afternoonStart-longest(rows,days,"Morning");
 return Math.max(0,Math.min(SAMPLE_MORNING_START,Math.floor(latest/15)*15));
}
export function sampleTimetableFits(rows,days,morningStart,afternoonStart){
 return Number.isInteger(morningStart)&&Number.isInteger(afternoonStart)&&morningStart>=0&&afternoonStart<1440&&
 morningStart<=afternoonStart&&morningStart+longest(rows,days,"Morning")<=afternoonStart&&
 afternoonStart+longest(rows,days,"Afternoon")<=1440;
}
// The timetable uses the authored positions and a common clock origin for
// each period on every day. No individual day bumps its afternoon forward.
export function projectSampleTimetable(rows,days,morningStart,afternoonStart){
 if(!sampleTimetableFits(rows,days,morningStart,afternoonStart))return [];
 return originalDefinitions.flatMap(def=>{
  const start=def.period==="Morning"?morningStart:afternoonStart;
  const cells=days.map(day=>{
   const selected=rowsFor(rows,day,def.id,"original");
   let end=start;
   const lessons=selected.map(row=>{const lesson={row,start:end,end:end+row.minutes};end=lesson.end;return lesson;});
   return {day,lessons,start,end,minutes:end-start};
  });
  const height=Math.max(0,...cells.map(c=>c.minutes));
  return height?[{...def,cells,start,end:start+height,height}]:[];
 });
}
// The suggested teaching blocks are deliberately clock-free: regrouping
// lessons here must not change the authored timetable or require fixed times.
export function projectSampleBlocks(rows,days){
 return sampleBlockDefinitions.flatMap(def=>{
  const cells=days.map(day=>{const lessons=rowsFor(rows,day,def.id,"suggested");return {day,lessons,minutes:total(lessons)};});
  return cells.some(cell=>cell.lessons.length)?[{...def,cells}]:[];
 });
}
