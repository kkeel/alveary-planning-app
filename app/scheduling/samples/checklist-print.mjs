// Pack measured day panels in reading order, keeping whole days together unless
// a single day exceeds a column. Oversized days split at lesson boundaries.
export function planChecklistPages(days,capacity,columnCount,gap=8){
 if(!(capacity>0)||!Number.isInteger(columnCount)||columnCount<1)return null;
 const pieces=[];
 for(const day of days){
  if(day.height+1<=capacity){
   pieces.push({part:{day:day.day,slices:day.sections.map((s,section)=>({section,start:0,end:s.rows.length}))},height:day.height+1});
   continue;
  }
  // Repeat the day and period headers for every continuation, leaving room
  // for the label and normal browser rounding.
  const head=day.heading+4;
  for(let section=0;section<day.sections.length;section++){
   const s=day.sections[section];let start=0;
   do{
    let end=start,height=head+s.heading+2;
    while(end<s.rows.length&&height+s.rows[end]<=capacity){height+=s.rows[end++];}
    if(height>capacity||end===start&&end<s.rows.length)return null;
    pieces.push({part:{day:day.day,slices:[{section,start,end}]},height});
    start=end;
   }while(start<s.rows.length);
  }
 }
 const pages=[];let columns=[],heights=[];
 const finish=()=>{if(columns.length)pages.push({columns,used:Math.max(...heights)});columns=[];heights=[];};
 for(const {part,height} of pieces){
  let i=columns.length-1;
  if(i<0||heights[i]+gap+height>capacity){
   if(columns.length===columnCount)finish();
   columns.push([]);heights.push(0);i=columns.length-1;
  }
  heights[i]+=(columns[i].length?gap:0)+height;
  columns[i].push(part);
 }
 finish();return pages.length?pages:null;
}
