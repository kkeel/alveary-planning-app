// New planning-tool tutorials are not yet recorded. Keep stable destinations
// so the overview can link to the eventual videos without changing its tasks.
export const planningTutorials = {
  "welcome": { title: "Welcome to Alveary Planning", area: "getting-started" },
  "getting-started": { title: "Getting Started with the Planning Tools", area: "getting-started" },
  "courses": { title: "Choose Your Courses", area: "courses" },
  "course-tools": { title: "Using the Course Planning Tools", area: "courses" },
  "schedule": { title: "Draft Your Schedule", area: "schedule" },
  "avoiding-overwhelm": { title: "Using Alveary as a Tool and Avoiding Overwhelm", area: "schedule" },
  "schedule-tools": { title: "Using the Scheduling Tools", area: "schedule" },
  "books": { title: "Gather Your Books", area: "books" },
  "book-tools": { title: "Using the Book Planning Tools", area: "books" },
} as const;

export type PlanningTutorialId = keyof typeof planningTutorials;

export const tutorialByTask: Partial<Record<string, PlanningTutorialId>> = {
  "getting-started:welcome": "welcome",
  "getting-started:tutorial": "getting-started",
  "courses:video": "courses",
  "courses:tutorial": "course-tools",
  "schedule:video": "schedule",
  "schedule:overwhelm": "avoiding-overwhelm",
  "schedule:tutorial": "schedule-tools",
  "books:video": "books",
  "books:tutorial": "book-tools",
};
