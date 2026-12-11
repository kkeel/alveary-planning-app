import type {CourseCatalog} from "../components/CurriculumProvider";
import type {DemoPlanSnapshot} from "../components/DemoPlanContext";
type Schedule={id:string;text:string;weekly:number|null;minutes:number|null;weeklyPlus:boolean;minutesPlus:boolean;period:string|null;teacher:string|null;gradeBand:string|null;note:string|null};
export type Activity={key:string;identity:string;title:string;subject:string;studentId:string;studentName:string;method:string|null;recommendations:Schedule[];recommendedIds:string[];status:string;contexts:{courseId:string;topicId:string|null;arrangement:string}[];arrangement:string;arrangementUnset:boolean};
export function gradeMatch(band:string|null,grade:number|null):boolean|null;
export function resolveActivities(catalog:CourseCatalog,plan:Pick<DemoPlanSnapshot,"courses"|"students"|"customCourses"|"assignmentArrangements"|"sharedArrangements">):{activities:Activity[];issues:{courseId:string;studentId:string;message:string}[]};
