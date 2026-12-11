import type { SavedCourse, PlanningStudent } from "./DemoPlanContext";

import { isTopicAssigned } from "./topic-assignment.mjs";
import { buildTopicPresence } from "./topic-presence.mjs";



export type TopicUse = {
  courseId: string;
  courseTitle: string;
  studentNames: string[];
};
export type TopicSharingIndex = Map<string, TopicUse[]>;

/**
 * Only a household's already-authorized, planned, INCLUDED topics count.
 * Compare stable topic edition IDs, not labels or their parent course IDs.
 * A topic must actually be assigned to a student to count as shared.
 */
export function buildTopicSharingIndex(
  courses: SavedCourse[], students: PlanningStudent[], catalogCourses: readonly {id:string;title:string}[],
): TopicSharingIndex {
  const titles = new Map(catalogCourses.map(course => [course.id, course.title]));
  const index: TopicSharingIndex = new Map();
  for (const course of courses) {
    if (course.stage !== "planned") continue;
    for (const topic of course.topics) {
      if (!topic.included) continue;
      const studentNames = students.filter(student =>
        isTopicAssigned(course, topic.topicId, student.id)
      ).map(student => student.displayName);
      if (!studentNames.length) continue;
      const existing = index.get(topic.topicEditionId) ?? [];
      existing.push({
        courseId: course.courseId,
        courseTitle: titles.get(course.courseId) ?? "Another planned course",
        studentNames,
      });
      index.set(topic.topicEditionId, existing);
    }
  }
  return index;
}

export function otherUses(
  index: TopicSharingIndex, editionId: string, currentCourseId: string,
): TopicUse[] {
  return (index.get(editionId) ?? []).filter(use => use.courseId !== currentCourseId);
}

export function hasSharedTopic(index: TopicSharingIndex, course: SavedCourse): boolean {
  // A course-only ↔ means its *assigned* topic is also assigned through
  // another grouping. Inclusion in an otherwise unassigned plan is not enough.
  return course.topics.some(topic => topic.included &&
    (index.get(topic.topicEditionId) ?? []).some(use => use.courseId === course.courseId) &&
    otherUses(index, topic.topicEditionId, course.courseId).length > 0);
}

/** A course-list cue for repeated source topic editions, including
 * unassigned Think Tank ideas. It describes OTHER parent contexts only;
 * no selection or assignment is copied across contexts. */
export type TopicPresence = {
  courseId: string;
  courseTitle: string;
  location: "Think Tank" | "My Plan";
};
export type TopicPresenceIndex = Map<string, TopicPresence[]>;
export function buildTopicPresenceIndex(
  courses: SavedCourse[], students: PlanningStudent[], catalogCourses: readonly {id:string;title:string}[],
): TopicPresenceIndex {
  const titles = new Map(catalogCourses.map(course => [course.id, course.title]));
  const entries=buildTopicPresence(courses,students);
  const index:TopicPresenceIndex=new Map();
  for(const [editionId,uses] of entries) {
    index.set(editionId,uses.map(use=>({
      ...use, courseTitle:titles.get(use.courseId)??"Another course",
    })));
  }
  return index;
}
export function otherTopicPresence(
  index: TopicPresenceIndex, editionId:string, courseId:string,
): TopicPresence[] {
  return (index.get(editionId)??[]).filter(place=>place.courseId!==courseId);
}
