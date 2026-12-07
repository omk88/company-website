import { v } from "convex/values";
import { mutation } from "./_generated/server";


export const createQuizWithQuestions = mutation({
    args: {
        seriesId: v.id("series"),
        title: v.string(),
        description: v.string(),
        questions: v.array(
            v.object({
                prompt: v.string(),
                type: v.union(v.literal("multiple_choice"), v.literal("true_false")),
                options: v.array(v.string()),
                correctOptionIndex: v.number(),
                explanation: v.optional(v.string()),
            })
        ),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) {
            throw new Error("Unauthorised.");
        }

        const series = await ctx.db.get(args.seriesId);
        if (!series || series.authorId !== identity.subject) {
            throw new Error("Series not found or not authorised.");
        }

        const quizId = await ctx.db.insert("quizzes", {
            seriesId: args.seriesId,
            title: args.title.trim(),
            description: args.description.trim(),
            authorId: identity.subject,
        });

        await Promise.all(
            args.questions.map((q, index) =>
                ctx.db.insert("quizQuestions", {
                    quizId,
                    prompt: q.prompt.trim(),
                    type: q.type,
                    options: q.options.map((opt) => opt.trim()),
                    correctOptionIndex: q.correctOptionIndex,
                    explanation: q.explanation?.trim() || undefined,
                    order: index,
                })
            )
        );

        return quizId;
    },
});