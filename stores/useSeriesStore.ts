import { create } from "zustand";
import { Doc, Id } from "@/convex/_generated/dataModel";

export type StagedSeriesBlog = Doc<"blogs"> & {
  maxScrollPercent?: number;
};

export interface StagedQuizQuestion {
  _id?: Id<"quizQuestions">;
  prompt: string;
  type: "multiple_choice" | "true_false";
  options: string[];
  correctOptionIndex: number;
  explanation?: string;
}

export interface StagedQuiz {
  _id?: Id<"quizzes"> | string;
  _creationTime?: number;
  slug?: string;
  questionCount?: number;
  title: string;
  description: string;
  questions: StagedQuizQuestion[];
}

export type SeriesOrderedItem = 
  | { uid: string; kind: "article"; blog: StagedSeriesBlog }
  | { uid: string; kind: "quiz"; quiz: StagedQuiz };

interface SeriesState {
  seriesTitle: string;
  description: string;
  orderedItems: SeriesOrderedItem[];
  stagedBlogs: StagedSeriesBlog[];
  stagedQuizzes: StagedQuiz[];
  isCourse: boolean;
  isFreeCourse: boolean;

  setSeriesTitle: (title: string) => void;
  setDescription: (desc: string) => void;

  setOrderedItems: (items: SeriesOrderedItem[]) => void;
  addOrderedItem: (item: SeriesOrderedItem) => void;
  removeOrderedItem: (uid: string) => void;

  setStagedBlogs: (blogs: StagedSeriesBlog[]) => void;
  setStagedQuizzes: (quizzes: StagedQuiz[]) => void;
  addStagedQuiz: (quiz: StagedQuiz) => void;

  setIsCourse: (checked: boolean) => void;
  setIsFreeCourse: (checked: boolean) => void;

  hydrateSeries: (data: {
    title: string;
    description?: string;
    blogs?: StagedSeriesBlog[];
    quizzes?: StagedQuiz[];
    orderedItems?: SeriesOrderedItem[];
    isCourse?: boolean;
    isFreeCourse?: boolean;
  }) => void;
  resetSeries: () => void;
}

function splitOrderedItems(orderedItems: SeriesOrderedItem[]) {
  const stagedBlogs = orderedItems
    .filter((item): item is Extract<SeriesOrderedItem, { kind: "article" }> =>
      item.kind === "article"
    )
    .map((item) => item.blog);

    const stagedQuizzes = orderedItems
      .filter((item): item is Extract<SeriesOrderedItem, { kind: "quiz" }> => 
        item.kind === "quiz"
      )
      .map((item) => item.quiz);

    return { stagedBlogs, stagedQuizzes };
}

export const useSeriesStore = create<SeriesState>((set) => ({
  seriesTitle: "",
  description: "",
  orderedItems: [],
  stagedBlogs: [],
  stagedQuizzes: [],
  isCourse: false,
  isFreeCourse: false,

  setSeriesTitle: (title) => set({ seriesTitle: title }),
  setDescription: (description) => set({ description }),

  setOrderedItems: (orderedItems) => 
    set({
      orderedItems,
      ...splitOrderedItems(orderedItems),
    }),

  addOrderedItem: (item) => 
    set((state) => {
      const next = [...state.orderedItems, item];
      return {
        orderedItems: next,
        ...splitOrderedItems(next),
      };
    }),

  removeOrderedItem: (uid) => 
    set((state) => {
      const next = state.orderedItems.filter((item) => item.uid !== uid);
      return {
        orderedItems: next,
        ...splitOrderedItems(next),
      };
    }),

  setStagedBlogs: (blogs) =>
    set((state) => {
      const nonArticles = state.orderedItems.filter(
        (item) => item.kind !== "article"
      );
      const articleItems: SeriesOrderedItem[] = blogs.map((blog) => ({
        uid: `article-${blog._id}`,
        kind: "article",
        blog,
      }));
      const next = [...articleItems, ...nonArticles];
      return {
        orderedItems: next,
        ...splitOrderedItems(next),
      };
    }),

  setStagedQuizzes: (quizzes) => 
    set((state) => {
      const nonQuizzes = state.orderedItems.filter(
        (item) => item.kind !== "quiz"
      );
      const quizItems: SeriesOrderedItem[] = quizzes.map((quiz, idx) => ({
        uid: quiz._id ? `quiz-${quiz._id}` : `quiz-${idx}-${Date.now()}`,
        kind: "quiz",
        quiz,
      }));
      const next = [...nonQuizzes, ...quizItems];
      return {
        orderedItems: next,
        ...splitOrderedItems(next),
      };
    }),

  addStagedQuiz: (quiz) =>
    set((state) => {
      const item: SeriesOrderedItem = {
        uid: quiz._id ? `quiz-${quiz._id}` : `quiz-${crypto.randomUUID()}`,
        kind: "quiz",
        quiz,
      };
      const next = [...state.orderedItems, item];
      return {
        orderedItems: next,
        ...splitOrderedItems(next),
      };
    }),

  setIsCourse: (checked) =>
    set((state) => ({
      isCourse: checked,
      isFreeCourse: checked ? state.isFreeCourse : false,
    })),

  setIsFreeCourse: (checked) =>
    set((state) => ({
      isCourse: checked ? true : state.isCourse,
      isFreeCourse: checked,
    })),

  hydrateSeries: ({
    title,
    description,
    blogs = [],
    quizzes = [],
    orderedItems,
    isCourse = false,
    isFreeCourse = false,
  }) => {
    const resolvedItems: SeriesOrderedItem[] =
      orderedItems ?? [
        ...blogs.map((blog) => ({
          uid: `article-${blog._id}`,
          kind: "article" as const,
          blog,
        })),
        ...quizzes.map((quiz, idx) => ({
          uid: quiz._id ? `quiz-${quiz._id}` : `quiz-${idx}-${Date.now()}`,
          kind: "quiz" as const,
          quiz,
        })),
      ];

    const normalisedIsCourse = isFreeCourse ? true : isCourse;
    const normalisedIsFreeCourse = normalisedIsCourse ? isFreeCourse : false;

    set({
      seriesTitle: title,
      description: description || "",
      orderedItems: resolvedItems,
      ...splitOrderedItems(resolvedItems),
      isCourse: normalisedIsCourse,
      isFreeCourse: normalisedIsFreeCourse,
    });
  },

  resetSeries: () =>
    set({
      seriesTitle: "",
      description: "",
      orderedItems: [],
      stagedBlogs: [],
      stagedQuizzes: [],
      isCourse: false,
      isFreeCourse: false,
    })
}));