// Routing only; invoked after verified entitlement and canonical workspace resolution.
export function privateBookRoute(p){
 if(!p||typeof p!=="object"||Array.isArray(p))return null;
 const commands=["delete_custom_book","create_custom_substitution","create_connected_book","create_book","edit_book","connect_book","disconnect_book","library_add_book","library_remove_book","set_library_status","substitute_book","undo_book_substitution","set_book_purchase_purpose"];
 if(!commands.includes(p.action))return null;
 const invalid=()=>({error:"invalid_private_book_request"});
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,80}$/.test(x);
 const uuid=x=>typeof x==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x);
 const optional=(x,n)=>x==null||(typeof x==="string"&&x.length<=n);
 const validLinks=links=>links===undefined||(Array.isArray(links)&&links.length<=10&&links.every(l=>{if(!l||typeof l.label!=="string"||!l.label.trim()||l.label.length>100||typeof l.url!=="string"||l.url.length>2048||!/^https?:\/\//.test(l.url))return false;try{return ["http:","https:"].includes(new URL(l.url).protocol);}catch{return false;}}));
 if(p.action==="delete_custom_book"){
  if(typeof p.resourceId!=="string"||!p.resourceId.startsWith("custom-")||!uuid(p.resourceId.slice(7)))return invalid();
  return {rpc:"demo_delete_custom_book",args:{p_resource_id:p.resourceId}};
 }
 if(p.action==="create_custom_substitution"){
  const d=p.definition;
  if(!d||typeof d.title!=="string"||!d.title.trim()||d.title.length>300||!optional(d.author,300)||!optional(d.isbn,80)||!optional(d.notes,20000)||!validLinks(d.links)||!uuid(p.requestId)||!uuid(p.courseChoiceId)||!id(p.originalId)||(p.topicId!=null&&!id(p.topicId)))return invalid();
  return {rpc:"demo_create_book_substitution",args:{p_request_id:p.requestId,p_title:d.title,p_author:d.author??null,p_isbn:d.isbn??null,p_notes:d.notes??null,p_links:d.links??[],p_course_choice_id:p.courseChoiceId,p_topic_id:p.topicId??null,p_original_id:p.originalId}};
 }
 if(p.action==="create_connected_book"){
  const d=p.definition,terms=p.terms??[];
  if(!d||typeof d.title!=="string"||!d.title.trim()||d.title.length>300||!optional(d.author,300)||!optional(d.isbn,80)||!optional(d.notes,20000)||!uuid(p.requestId)||typeof p.library!=="boolean"||(p.courseChoiceId!=null&&!uuid(p.courseChoiceId))||(!p.courseChoiceId&&!p.library)||(p.topicId!=null&&(!p.courseChoiceId||!id(p.topicId)))||!Array.isArray(terms)||terms.length>3||!terms.every(t=>[1,2,3].includes(t)))return invalid();
  if(!validLinks(d.links)||p.libraryStatus!=null&&!["owned","borrowed","wish"].includes(p.libraryStatus))return invalid();
  return {rpc:d.links!==undefined?"demo_create_book_with_links":p.libraryStatus!=null?"demo_create_library_book":"demo_create_connected_book",args:{p_request_id:p.requestId,p_title:d.title,p_author:d.author??null,p_isbn:d.isbn??null,p_notes:d.notes??null,p_course_choice_id:p.courseChoiceId??null,p_topic_id:p.topicId??null,p_terms:[...new Set(terms)].sort(),p_library:p.library,...(d.links!==undefined?{p_collection_status:p.libraryStatus??"wish",p_links:d.links}:p.libraryStatus!=null?{p_collection_status:p.libraryStatus}:{})}};
 }
 if(p.action==="create_book"||p.action==="edit_book"){
  const d=p.definition;
  if(!d||typeof d!=="object"||Array.isArray(d)||typeof d.title!=="string"||!d.title.trim()||d.title.length>300||!optional(d.author,300)||!optional(d.isbn,80)||!optional(d.notes,20000)||(p.action==="edit_book"&&!id(p.resourceId)))return invalid();
  if(!validLinks(d.links))return invalid();
  if(p.action==="edit_book"&&d.links!==undefined)return {rpc:"demo_edit_private_book_details",args:{p_resource_id:p.resourceId,p_title:d.title,p_author:d.author??null,p_isbn:d.isbn??null,p_notes:d.notes??null,p_links:d.links}};
  return {rpc:"demo_plan_private_books",args:{p_action:p.action==="create_book"?"create":"edit",p_resource_id:p.action==="edit_book"?p.resourceId:null,p_title:d.title,p_author:d.author??null,p_isbn:d.isbn??null,p_notes:d.notes??null}};
 }
 if(p.action==="set_book_purchase_purpose"){
  if(!id(p.resourceId)||!uuid(p.formatId)||!["school","library"].includes(p.purpose))return invalid();
  return {rpc:"demo_set_book_purchase_purpose",args:{p_resource_id:p.resourceId,p_format_id:p.formatId,p_purpose:p.purpose}};
 }
 if(p.action==="set_library_status"){
  if(!id(p.resourceId)||!["owned","borrowed","wish"].includes(p.status))return invalid();
  return {rpc:"demo_plan_private_books",args:{p_action:"library_status",p_resource_id:p.resourceId,p_title:p.status}};
 }
 if(p.action==="library_add_book"||p.action==="library_remove_book"){
  if(!id(p.resourceId))return invalid();
  return {rpc:"demo_plan_private_books",args:{p_action:p.action==="library_add_book"?"library_add":"library_remove",p_resource_id:p.resourceId}};
 }
 if(!uuid(p.courseChoiceId)||(p.topicId!=null&&!id(p.topicId)))return invalid();
 const context={p_course_choice_id:p.courseChoiceId,p_topic_id:p.topicId??null};
 if(p.action==="substitute_book"||p.action==="undo_book_substitution"){
  if(!id(p.originalId)||(p.action==="substitute_book"&&(!id(p.replacementId)||p.originalId===p.replacementId)))return invalid();
  return {rpc:"demo_plan_book_substitution",args:{...context,p_original_id:p.originalId,p_replacement_id:p.action==="substitute_book"?p.replacementId:null}};
 }
 if(!id(p.resourceId))return invalid();
 const terms=p.terms??[];
 if(!Array.isArray(terms)||terms.length>3||!terms.every(t=>[1,2,3].includes(t)))return invalid();
 return {rpc:"demo_plan_private_books",args:{...context,p_action:p.action==="connect_book"?"connect":"disconnect",p_resource_id:p.resourceId,p_terms:[...new Set(terms)].sort()}};
}
