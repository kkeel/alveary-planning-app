export declare function compareText(a:string,b:string):number;
export declare function comparePlan(a:{id:string;presentationSort?:string|null;sort?:string|null},b:{id:string;presentationSort?:string|null;sort?:string|null}):number;
export declare function curriculumSubjects(courses:readonly {subject:string;subjectSort?:number|null}[]):string[];
export {sortTopicsForCourse} from "./topic-order.mjs";
