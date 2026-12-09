import type {BookDecisions} from "./book-decisions.mjs";
import type {ResourceBook} from "./book-relationships.mjs";

export type CourseContext = {
  id:string; editionId:string; title:string; subject:string; type:string;
  presentationSort?:string; subjectSort?:number; gradeDisplay?:string;
};
export type TopicBookGroup = {topic:CourseContext;books:ResourceBook[]};
export type CourseBookGroup = {
  course:CourseContext;directBooks:ResourceBook[];topics:TopicBookGroup[];count:number;
};
export type SubjectBookGroup = {
  subject:string;subjectSort:number;courses:CourseBookGroup[];count:number;
};
export type GroupedBookCourses = {
  sections:SubjectBookGroup[];appearances:number;distinctResources:number;
};
export declare function buildBookCourseGroups(bookCatalog:any,courseCatalog:any,options?:{
  scope?:"all"|"school";savedCourses?:any[];students?:any[];
  privateBooks?:import("../components/DemoPlanContext").PrivateBooksSnapshot|null;
  customCourses?:import("../components/DemoPlanContext").PrivateCustomCourse[];
  subject?:string;grades?:number[];country?:string;
  bookDecisions?:BookDecisions|null;confirmedOnly?:boolean;
  query?:string;term?:string;focusCourseId?:string|null;focusTopicId?:string|null;
}):GroupedBookCourses;
export declare function booksFromCourseGroups(grouped:GroupedBookCourses):ResourceBook[];

export type BookUseContext={courseId:string;topicId:string|null;path:string;book:ResourceBook};
export declare function bookContextsFromGroups(grouped:GroupedBookCourses):Map<string,BookUseContext[]>;
