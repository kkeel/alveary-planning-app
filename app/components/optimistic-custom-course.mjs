// Preview only: temporary identities must never be submitted to the server.
export function previewCustomCourse(snapshot,definition,id,studentIds,editing,newId){
 const courseId="custom:"+id;
 const record={...definition,id,schedules:definition.schedules.map(s=>({...s,id:s.id??newId()}))};
 const customCourses=[...(snapshot.customCourses??[]).filter(c=>c.id!==id),record];
 if(editing)return {...snapshot,customCourses};
 const choice={courseId,stage:studentIds.length?"planned":"idea",ideaAll:true,topics:[],studentIds:[...new Set(studentIds)],overrides:[]};
 return {...snapshot,customCourses,courses:[...snapshot.courses,choice]};
}
