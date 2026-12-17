import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { slugify } from "./blogs";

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

        const series = quiz.seriesId ? await ctx.db.get(quiz.seriesId) : null;

        const authorUserId = quiz.authorId ?? series?.authorId;
        const profile = authorUserId
            ? await ctx.db
                .query("profiles")
                .withIndex("by_userId", (q) => q.eq("userId", authorUserId))
                .first()
            : null;

        return {
            ...quiz,
            questions,
            seriesTitle: series?.title ?? null,
            seriesSlug: series?.slug ?? null,
            authorUsername: profile?.username ?? null,
            authorDisplayName: profile?.displayName ?? profile?.username ?? null,
        };
    },
});

export const submitQuizAttempt = mutation({
    args: {
        quizId: v.id("quizzes"),
        answers: v.array(
            v.object({
                questionId: v.id("quizQuestions"),
                selectedOptionIndex: v.number(),
            })
        ),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) {
            throw new Error("Unauthenticated.");
        }

        const userId = identity.subject;

        const quiz = await ctx.db.get(args.quizId);
        if (!quiz) {
            throw new Error("Quiz not found.");
        }

        const questions = await ctx.db
            .query("quizQuestions")
            .withIndex("by_quiz_and_order", (q) => q.eq("quizId", args.quizId))
            .collect();

        if (questions.length === 0) {
            throw new Error("This quiz has no questions.");
        }

        const submittedMap = new Map<string, number>();

        for (const answer of args.answers) {
            if (submittedMap.has(answer.questionId)) {
                throw new Error(`Duplicate answer for question ${answer.questionId}.`);
            }
            submittedMap.set(answer.questionId, answer.selectedOptionIndex);
        }

        if (submittedMap.size !== questions.length) {
            throw new Error("Please answer all questions before submitting.");
        }

        let score = 0;
        let maxScore = 0;

        const answersForDb: {
            questionId: typeof questions[number]["_id"];
            selectedOptionIndex: number;
            isCorrect: boolean;
            pointsEarned: number;
        }[] = [];

        const reviewAnswers: {
            questionId: typeof questions[number]["_id"];
            selectedOptionIndex: number;
            correctOptionIndex: number;
            isCorrect: boolean;
            pointsEarned: number;
        }[] = [];

        for (const question of questions) {
            const selectedOptionIndex = submittedMap.get(question._id);
            const questionPoints = question.points ?? 1;
            maxScore += questionPoints;

            if (
                selectedOptionIndex === undefined || 
                !Number.isInteger(selectedOptionIndex) ||
                selectedOptionIndex < 0 ||
                selectedOptionIndex >= question.options.length
            ) {
                throw new Error(`Invalid option selected for question ${question._id}`);
            }

            const isCorrect = selectedOptionIndex === question.correctOptionIndex;
            const pointsEarned = isCorrect ? questionPoints : 0;
            score += pointsEarned;

            answersForDb.push({
                questionId: question._id,
                selectedOptionIndex,
                isCorrect,
                pointsEarned,
            });

            reviewAnswers.push({
                questionId: question._id,
                selectedOptionIndex,
                correctOptionIndex: question.correctOptionIndex,
                isCorrect,
                pointsEarned,
            });
        }

        const previousAttempts = await ctx.db
            .query("quizAttempts")
            .withIndex("by_user_and_quiz", (q) => 
                q.eq("userId", userId).eq("quizId", args.quizId)
            )
            .collect();

        const attemptNumber = previousAttempts.length + 1;
        const percentage = 
            maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
        const submittedAt = Date.now();

        const attemptId = await ctx.db.insert("quizAttempts", {
            quizId: args.quizId,
            seriesId: quiz.seriesId,
            userId,
            attemptNumber,
            answers: answersForDb,
            score,
            maxScore,
            percentage,
            submittedAt,
        });

        return {
            attemptId,
            attemptNumber,
            score,
            maxScore,
            percentage,
            submittedAt,
            answers: reviewAnswers,
        };
    },
});

export const getUserQuizAttempts = query({
    args: {
        quizId: v.id("quizzes"),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) {
            return [];
        }

        const questions = await ctx.db
            .query("quizQuestions")
            .withIndex("by_quiz_and_order", (q) => q.eq("quizId", args.quizId))
            .collect();

        const correctIndexByQuestionId = new Map<string, number>();
        for (const q of questions) {
            correctIndexByQuestionId.set(String(q._id), q.correctOptionIndex);
        }

        const attempts = await ctx.db
            .query("quizAttempts")
            .withIndex("by_user_and_quiz", (q) =>
                q.eq("userId", identity.subject).eq("quizId", args.quizId)
            )
            .collect();

        attempts.sort((a, b) => a.attemptNumber - b.attemptNumber);

        return attempts.map((attempt) => ({
            attemptId: attempt._id,
            attemptNumber: attempt.attemptNumber,
            score: attempt.score,
            maxScore: attempt.maxScore,
            percentage: attempt.percentage,
            submittedAt: attempt.submittedAt,
            answers: attempt.answers.map((ans) => ({
                ...ans,
                correctOptionIndex:
                    correctIndexByQuestionId.get(String(ans.questionId)) ?? 0,
            })),
        }));
    },
});

export const createQuiz = mutation({
    args: {
        seriesId: v.optional(v.id("series")),
        title: v.string(),
        description: v.string(),
        order: v.optional(v.number()),
        questions: v.array(
            v.object({
                prompt: v.string(),
                type: v.union(
                    v.literal("multiple_choice"),
                    v.literal("true_false"),
                ),
                options: v.array(v.string()),
                correctOptionIndex: v.number(),
                explanation: v.optional(v.string()),
                points: v.optional(v.number()),
            })
        ),
    },
    handler: async (ctx, args) => {
        const identity = await ctx.auth.getUserIdentity();
        if (!identity) {
            throw new Error("Unauthenticated.");
        }

        const userId = identity.subject;
        const trimmedTitle = args.title.trim();
        const trimmedDescription = args.description.trim();

        const baseQuizSlug = slugify(trimmedTitle) || "quiz";
        let quizSlug = baseQuizSlug;
        const chars = "abcdefghijklmnopqrstuvwxyz0123456789";

        while (true) {
            const existingQuiz = await ctx.db
                .query("quizzes")
                .withIndex("by_slug", (q) => q.eq("slug", quizSlug))
                .first();

            if (!existingQuiz) break;

            let suffix = "";
            for (let i = 0; i < 6; i++) {
                suffix += chars[Math.floor(Math.random() * chars.length)];
            }
            quizSlug = `${baseQuizSlug}-${suffix}`;
        }

        const quizId = await ctx.db.insert("quizzes", {
            ...(args.seriesId ? { seriesId: args.seriesId } : {}),
            slug: quizSlug,
            title: trimmedTitle,
            description: trimmedDescription,
            authorId: userId,
            ...(args.order !== undefined ? { order: args.order } : {}),
        });

        for (let qIndex = 0; qIndex < args.questions.length; qIndex++) {
            const question = args.questions[qIndex];
            await ctx.db.insert("quizQuestions", {
                quizId,
                prompt: question.prompt.trim(),
                type: question.type,
                options: question.options.map((opt) => opt.trim()),
                correctOptionIndex: question.correctOptionIndex,
                explanation: question.explanation?.trim() || undefined,
                ...(question.points !== undefined ? { points: question.points } : {}),
                order: qIndex,
            });
        }

        const insertedQuiz = await ctx.db.get(quizId);

        return {
            quizId,
            slug: quizSlug,
            quiz: insertedQuiz,
        };
    },
});