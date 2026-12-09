import { v } from "convex/values";
import { query } from "./_generated/server";

export const getQuizBySlug = query({
    args: {
        slug: v.string(),
    },
    handler: async (ctx, args) => {
        const quiz = await ctx.db
            .query("quizzes")
            .withIndex("by_slug", (q) => q.eq("slug", args.slug))
            .first();

        if (!quiz) return null;

        const questions = await ctx.db
            .query("quizQuestions")
            .withIndex("by_quiz_and_order", (q) => q.eq("quizId", quiz._id))
            .collect();

        questions.sort((a, b) => a.order - b.order);

        return {
            ...quiz,
            questions,
        };
    },
});