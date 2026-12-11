import { create } from "zustand";
import { Doc } from "@/convex/_generated/dataModel";

export type StagedSeriesBlog = Doc<"blogs"> & {
  maxScrollPercent?: number;
};

export interface StagedQuizQuestion {
  prompt: string;
  type: "multiple_choice" | "true_false";
  options: string[];
  correctOptionIndex: number;
  explanation?: string;
}

export interface StagedQuiz {
  _id?: string;
  _creationTime?: number;
  slug?: string;
  questionCount?: number;
  title: string;
  description: string;
  questions: Array<{
    _id?: string;
    prompt: string;
    type: "multiple_choice" | "true_false";
    options: string[];
    correctOptionIndex: number;
    explanation?: string;
  }>
}

interface SeriesState {
  seriesTitle: string;
  description: string;
  stagedBlogs: StagedSeriesBlog[];
  stagedQuizzes: StagedQuiz[];
  setSeriesTitle: (title: string) => void;
  setDescription: (desc: string) => void;
  setStagedBlogs: (blogs: Doc<"blogs">[]) => void;
  setStagedQuizzes: (quizzes: StagedQuiz[]) => void;
  addStagedQuiz: (quiz: StagedQuiz) => void;
  hydrateSeries: (data: {
    title: string;
    description?: string;
    blogs: StagedSeriesBlog[];
    quizzes?: StagedQuiz[];
  }) => void;
  resetSeries: () => void;
}

export const useSeriesStore = create<SeriesState>((set) => ({
  seriesTitle: "",
  description: "",
  stagedBlogs: [],
  stagedQuizzes: [],
  setSeriesTitle: (title) => set({ seriesTitle: title }),
  setDescription: (description) => set({ description }),
  setStagedBlogs: (stagedBlogs) => set({ stagedBlogs }),
  setStagedQuizzes: (stagedQuizzes) => set({ stagedQuizzes }),
  addStagedQuiz: (quiz) => set((state) => ({ stagedQuizzes: [...state.stagedQuizzes, quiz] })),
  hydrateSeries: ({ title, description, blogs, quizzes }) => 
    set({ 
      seriesTitle: title, 
      description: description || "", 
      stagedBlogs: blogs ?? [],
      stagedQuizzes: quizzes ?? [],
    }),
  resetSeries: () => set({ seriesTitle: "", description: "", stagedBlogs: [], stagedQuizzes: [] }),
}));