export type Localized = { tr: string; en: string };
export type LearningSource = { title: string; url: string };
export type LearningSection = { title: Localized; paragraphs: Localized[] };
export type LearningUnit = {
  id: string;
  title: Localized;
  summary: Localized;
  sections: LearningSection[];
  practice: Localized;
  check: { question: Localized; options: Localized[]; correct: number; explanation: Localized };
  sources: LearningSource[];
};
export type LearningCourse = { id: string; title: Localized; intro: Localized; outcomes: Localized[]; units: LearningUnit[] };
