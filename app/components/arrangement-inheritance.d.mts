export type ArrangementValue="Combined"|"Separate"|"Later"|"Both";
export type SharedArrangementValue="Combined"|"Separate"|"Later";
export type AssignmentArrangement={
  courseId:string;studentId:string;topicId:string|null;arrangement:ArrangementValue;
};
export type SharedArrangement={
  courseId:string;topicId:string|null;arrangement:SharedArrangementValue;crossCourse?:boolean;
};
export declare function sharedCourseArrangement(
  shared:readonly SharedArrangement[],courseId:string,
):SharedArrangementValue|null;
export declare function sharedTopicArrangementOverride(
  shared:readonly SharedArrangement[],courseId:string,topicId:string,
):SharedArrangementValue|"inherit";
export declare function sharedTopicArrangement(
  shared:readonly SharedArrangement[],courseId:string,topicId:string,
):SharedArrangementValue|null;
export declare function sharedArrangementSummary(
  shared:readonly SharedArrangement[],courseId:string,topicIds:readonly string[],
):SharedArrangementValue|"Varied"|null;
export declare function courseArrangement(
  records:readonly AssignmentArrangement[],courseId:string,studentId:string,
  shared?:readonly SharedArrangement[],
):ArrangementValue;
export declare function topicArrangementOverride(
  records:readonly AssignmentArrangement[],courseId:string,studentId:string,topicId:string,
):ArrangementValue|"inherit";
export declare function effectiveArrangement(
  records:readonly AssignmentArrangement[],courseId:string,studentId:string,
  topicId?:string|null,shared?:readonly SharedArrangement[],
):ArrangementValue;
export declare function arrangementRollup(
  values:readonly (ArrangementValue|null)[],
):ArrangementValue|"Varied"|null;

export declare function normalizedArrangement(value:ArrangementValue|null|undefined):"Combined"|"Separate"|"Both";
export declare function effectiveArrangementSummary(values:readonly (ArrangementValue|null)[]):"Combined"|"Separate"|"Varied";
export declare function previewArrangementScope(records:readonly AssignmentArrangement[],shared:readonly SharedArrangement[],courseId:string,topicId:string|null,value:"Combined"|"Separate"):{assignmentArrangements:AssignmentArrangement[];sharedArrangements:SharedArrangement[]};
export declare function studentArrangementToggle(records:readonly AssignmentArrangement[],shared:readonly SharedArrangement[],courseId:string,studentId:string,topicId:string|null):"Combined"|"Separate"|null;

type TopicContextCourse={courseId:string;topics:readonly {topicId:string;topicEditionId:string;included:boolean}[]};
export declare function sharedArrangementTargets(courses:readonly TopicContextCourse[],courseId:string,topicId:string|null):{courseId:string;topicId:string|null}[];
export declare function previewSharedArrangementScope(records:readonly AssignmentArrangement[],shared:readonly SharedArrangement[],courses:readonly TopicContextCourse[],courseId:string,topicId:string|null,value:"Combined"|"Separate",keepShared?:boolean,crossCourse?:boolean):{assignmentArrangements:AssignmentArrangement[];sharedArrangements:SharedArrangement[]};

export declare function protectedSharedTopics(shared:readonly SharedArrangement[],courseId:string):string[];

export declare function isExplicitSharedGroup(shared:readonly SharedArrangement[],courseId:string,topicId:string|null):boolean;
export declare function arrangementRollupTargets(courses:readonly TopicContextCourse[],shared:readonly SharedArrangement[],courseId:string,topicId:string|null):{courseId:string;topicId:string|null}[];
export declare function teachingGroupKey(courses:readonly TopicContextCourse[],shared:readonly SharedArrangement[],records:readonly AssignmentArrangement[],courseId:string,topicId:string|null,studentId:string):string;

type AssignedCourse=TopicContextCourse&{studentIds:readonly string[];overrides:readonly {studentId:string;topicId:string;assigned:boolean}[]};
type NamedStudent={id:string;displayName:string};
export declare function assignedArrangementStudents<T extends NamedStudent>(course:AssignedCourse|undefined,topicId:string|null,students:readonly T[]):T[];
export declare function topicTeachingGroups<T extends NamedStudent>(courses:readonly AssignedCourse[],shared:readonly SharedArrangement[],records:readonly AssignmentArrangement[],students:readonly T[],courseId:string,topicId:string|null,includePeers?:boolean):{key:string;students:T[];combined:boolean}[];
export declare function courseCombiningEligibility<T extends NamedStudent>(courses:readonly AssignedCourse[],students:readonly T[],courseId:string):{whole:T[];opportunities:{topicId:string;students:T[];localCount:number}[];canCombineCourse:boolean};

export declare function courseTeachingGroups<T extends NamedStudent>(courses:readonly AssignedCourse[],shared:readonly SharedArrangement[],records:readonly AssignmentArrangement[],students:readonly T[],courseId:string):{key:string;students:T[];combined:boolean}[];
