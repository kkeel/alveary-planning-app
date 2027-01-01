// Layout complete loop cards on Letter paper. Daily and Afternoon Work span
// the page. Search actual measured card heights, never shrink text or split a loop.
export function planLoopPrintPages(groups,capacity,gap=8,columnCount=2){
 if(!Number.isFinite(capacity)||capacity<=0||groups.some(g=>!Number.isFinite(g.height)||g.height<=0))return null;
 if(!groups.length)return [];
 const count=columnCount===3?3:2;
 function candidate(slice){
  const top=slice.find(g=>g.id==="daily"),bottom=slice.find(g=>g.id==="afternoon");
  const rotations=slice.filter(g=>g!==top&&g!==bottom);
  let columns=Array.from({length:count},()=>[]),rotationHeight=0,best=Infinity;
  // Keep the measured number of tracks even on pages with fewer cards.
  for(let mask=0;mask<count**Math.max(0,rotations.length-1);mask++){
   const cols=Array.from({length:count},()=>[]),heights=Array(count).fill(0);
   let assignment=mask;
   rotations.forEach((g,i)=>{const j=i===0?0:assignment%count;if(i>0)assignment=Math.floor(assignment/count);heights[j]+=(cols[j].length?gap:0)+g.height;cols[j].push(g.id);});
   const height=Math.max(...heights),score=height*1000+height-Math.min(...heights);
   if(score<best){best=score;columns=cols;rotationHeight=height;}
  }
  const blocks=[top?.height,rotations.length?rotationHeight:null,bottom?.height].filter(h=>h!=null);
  const used=blocks.reduce((n,h)=>n+h,0)+gap*Math.max(0,blocks.length-1);
  return {top:top?.id??null,columns,bottom:bottom?.id??null,used};
 }
 const cache=new Map();
 function fit(i){
  if(i===groups.length)return {pages:[],cost:0};
  if(cache.has(i))return cache.get(i);
  let best=null;
  for(let j=i+1;j<=groups.length;j++){
   const page=candidate(groups.slice(i,j));if(page.used>capacity)continue;
   const next=fit(j);if(!next)continue;
   const pages=[page,...next.pages],cost=next.cost+(capacity-page.used)**2;
   if(!best||pages.length<best.pages.length||pages.length===best.pages.length&&cost<best.cost)best={pages,cost};
  }
  cache.set(i,best);return best;
 }
 return fit(0)?.pages??null;
}

// The two anchor blocks keep their established appearance. Custom loop
// cards can supply their own colorMode; preview overrides apply to subjects.
export function loopPaperColorMode(group,override="as-shown"){
 if(group.id==="daily")return "full";
 if(group.id==="afternoon")return "header";
 return override==="full"||override==="header"?override:group.colorMode==="full"?"full":"header";
}
