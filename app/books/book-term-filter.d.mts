import type {ResourceBook} from "./book-relationships.mjs";
import type {GroupedBookCourses} from "./book-course-groups.mjs";
export type BookTerm="all"|"1"|"2"|"3"|"new1"|"new2"|"new3";
export function normalizeBookTerm(value:unknown):BookTerm;
export function bookTermLabel(value:BookTerm):string;
export function firstBookTerm(book:ResourceBook):number|null;
export function firstBookTerms(grouped:GroupedBookCourses,eligible?:(book:ResourceBook,courseId:string,topicId:string|null)=>boolean):Map<string,number>;
