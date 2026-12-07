import type {BookStatus,BookDecisions} from "./book-decisions.mjs";
import type {GroupedBookCourses} from "./book-course-groups.mjs";
export type BookPersonalFilters={studentIds:string[];decisions:BookStatus[]};
export const decisionOptions:BookStatus[];
export function emptyBookFilters():BookPersonalFilters;
export function normalizeBookFilters(value:unknown):BookPersonalFilters;
export function effectiveBookFilters(value:unknown,students:{id:string}[],confirmed?:boolean):BookPersonalFilters;
export function filterPersonalBookGroups(grouped:GroupedBookCourses,filters:BookPersonalFilters,courses:any[],snapshot?:BookDecisions):GroupedBookCourses;
