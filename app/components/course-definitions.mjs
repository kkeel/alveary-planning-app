// Shared, source-aware course definitions. This is a read-model boundary,
 // not an authorization mechanism or a replacement for saved planning choices.
export function courseKey(source, id) {
  if (!["catalog", "custom"].includes(source) || typeof id !== "string" || !id.trim())
    throw new TypeError("Invalid course identity");
  return source + ":" + id;
}

export function catalogCourseDefinition(course) {
  return { ...course, source: "catalog", key: courseKey("catalog", course.id) };
}

export function customCourseDefinition(course) {
  const title = course.title?.trim();
  const subject = course.subject?.trim();
  if (!title || !subject) throw new TypeError("Course title and subject are required");
  return {
    source: "custom", key: courseKey("custom", course.id), id: course.id,
    // Custom definitions never masquerade as published editions.
    editionId: null, title, editionTitle: title, subject,
    type: course.type ?? "Single-Topic Course",
    grades: [...new Set(course.grades ?? [])].sort((a,b)=>a-b),
    gradeDisplay: null, description: course.description ?? null,
    tips: course.tips ?? null, schedules: (course.schedules ?? []).map(customSchedule),
    subjectSort: course.subjectSort ?? null,
  };
}

export function customSchedule(row) {
  const weekly = row.weekly ?? null, minutes = row.minutes ?? null;
  for (const value of [weekly, minutes])
    if (value !== null && (!Number.isSafeInteger(value) || value <= 0))
      throw new TypeError("Schedule values must be positive integers");
  const period = row.period ?? null, teacher = row.teacher ?? null;
  if (![null,"*","_","*or_"].includes(period) || ![null,"🅃","⬔","☐"].includes(teacher))
    throw new TypeError("Invalid schedule symbol");
  const weeklyPlus = weekly !== null && Boolean(row.weeklyPlus);
  const minutesPlus = minutes !== null && Boolean(row.minutesPlus);
  const gradeBand = row.gradeBand?.trim() || null, note = row.note?.trim() || null;
  const text = [gradeBand ? gradeBand + ":" : "",
    weekly === null ? "" : weekly + (weeklyPlus ? "+" : "") + (weekly === 1 && !weeklyPlus ? " time/week" : " times/week"),
    minutes === null ? "" : minutes + (minutesPlus ? "+" : "") + " min",
    period, teacher, note].filter(Boolean).join(" ");
  return {id: row.id, weekly, minutes, weeklyPlus, minutesPlus, period, teacher, gradeBand, note, text};
}

// Call only with already authorized custom definitions. Never use this
// private combined index as a public catalog or entitlement check.
export function buildCourseDefinitionIndex(catalogCourses, customCourses = []) {
  const index = new Map();
  for (const definition of [...catalogCourses.map(catalogCourseDefinition), ...customCourses.map(customCourseDefinition)]) {
    if (index.has(definition.key)) throw new Error("Duplicate course identity: " + definition.key);
    index.set(definition.key, definition);
  }
  return index;
}
