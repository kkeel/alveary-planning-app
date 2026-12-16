// Display order is independent of assignments and placement data.
export function orderStudents(students,preferred){
 const byId=new Map(students.map(s=>[s.id,s]));
 const ordered=[];
 for(const id of preferred){if(byId.has(id)){ordered.push(byId.get(id));byId.delete(id);}}
 return [...ordered,...byId.values()];
}
export function moveStudent(ids,source,target){
 if(source===target||!ids.includes(source)||!ids.includes(target))return ids;
 const next=ids.filter(id=>id!==source);
 next.splice(ids.indexOf(target),0,source);
 return next;
}
