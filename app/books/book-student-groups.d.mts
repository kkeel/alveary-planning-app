import type {GroupedBookCourses,BookUseContext} from "./book-course-groups.mjs";
import type {ResourceBook} from "./book-relationships.mjs";
export type BookStudent={id:string;displayName:string;gradeLevel:number|null};
export type SharedBookConnections={paths:string[];students:BookStudent[]};
export function sharedBookConnections(grouped:GroupedBookCourses,courses:any[],students:BookStudent[]):Map<string,SharedBookConnections>;
export function studentBookGroups(grouped:GroupedBookCourses,courses:any[],students:BookStudent[],selectedIds?:string[]):{student:BookStudent;books:ResourceBook[];contexts:Map<string,BookUseContext[]>}[];
