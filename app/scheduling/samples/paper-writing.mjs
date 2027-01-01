// Never add a page for writing space. Reserve the card gap, heading, and
// bottom inset before selecting complete writing lines.
export function planPaperWritingSpace(capacity,used,notes,planning){
 if(!notes||!Number.isFinite(capacity)||!Number.isFinite(used))return null;
 const height=Math.floor(capacity-used-12),lines=Math.floor((height-32)/24);
 if(lines<2)return null;
 return {height,lines,sections:planning&&lines>=3?["Priorities","Goals","Notes"]:["Notes"]};
}
