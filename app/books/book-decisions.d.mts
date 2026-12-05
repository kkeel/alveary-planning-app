import type {ResourceBook} from "./book-relationships.mjs";
import type {GroupedBookCourses} from "./book-course-groups.mjs";
export type BookStatus="unreviewed"|"use"|"have"|"need"|"borrow"|"not_using";
export type BookDecisions={resources:{resourceId:string;status:"use"|"have"|"need"|"borrow"}[];contexts:{courseId:string;topicId:string|null;resourceId:string;decision:"include"|"unreviewed"|"not_using"}[]};
export function bookDecision(snapshot:BookDecisions,book:ResourceBook,courseId:string,topicId?:string|null):BookStatus;
export function confirmedBookGroups(grouped:GroupedBookCourses,snapshot:BookDecisions):GroupedBookCourses;
