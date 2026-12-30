// Read-only projections of authored placements. Never change the source rows.
export const sampleBlockDefinitions=[
 {id:"together",title:"Together",period:"Morning",color:"#788d79"},
 {id:"guided",title:"Guided Work",period:"Morning",color:"#9690aa"},
 {id:"independent",title:"Independent Work",period:"Morning",color:"#b5a176"},
 {id:"other",title:"Other Morning Work",period:"Morning",color:"#9ca7a4"},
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
 if(row.guidance==="Independent")return "independent";
 return "other";
}
// A common projection drives both Time views. The suggested arrangement may
// change relative order across groups, but never loses or duplicates a lesson.
export function projectSampleTime(rows,days,arrangement,morningStart,afternoonStart){
 const defs=arrangement==="suggested"?sampleBlockDefinitions:originalDefinitions;
 const cursors=new Map(days.map(day=>[day,morningStart]));
 const sections=[];
 for(const def of defs){
  const cells=days.map(day=>{
   const selected=rows.filter(row=>row.day===day&&sampleBlockId(row,arrangement)===def.id)
    .sort((a,b)=>a.position-b.position||a.id.localeCompare(b.id));
   let start=cursors.get(day)??morningStart;
   if(def.period==="Afternoon")start=Math.max(start,afternoonStart);
   let end=start;
   const lessons=selected.map(row=>{const lesson={row,start:end,end:end+row.minutes};end=lesson.end;return lesson;});
   cursors.set(day,end);
   return {day,lessons,start,end,minutes:end-start};
  });
  const nonempty=cells.filter(c=>c.lessons.length);
  if(!nonempty.length)continue;
  const start=Math.min(...nonempty.map(c=>c.start)),end=Math.max(...nonempty.map(c=>c.end));
  sections.push({...def,cells,start,end,height:end-start});
 }
 return sections;
}
