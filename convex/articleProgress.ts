import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const COMPLETE_SCROLL_THRESHOLD = 85;

export const recordProgress = mutation({
    args: {
        readerKey: v.string(),
        userId: v.optional(v.string()),
        blogId: v.id("blogs"),
        scrollPercent: v.number(),
        deltaActiveSeconds: v.number(),
        estimatedReadSeconds: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const clampedScroll = Math.max(0, Math.min(100, Math.round(args.scrollPercent)));
        const safeDeltaSeconds = Math.max(0, Math.min(60, args.deltaActiveSeconds));
        const now = Date.now();

        const existing = await ctx.db
            .query("articleProgress")
            .withIndex("by_reader_and_blog", (q) => 
                q.eq("readerKey", args.readerKey).eq("blogId", args.blogId)
            )
            .unique();

        if (!existing) {
            const meetsScroll = clampedScroll >= COMPLETE_SCROLL_THRESHOLD;
            const requiredSeconds = args.estimatedReadSeconds
                ? Math.min(300, Math.round(args.estimatedReadSeconds * 0.5))
                : 15;
            const isCompleted = meetsScroll && safeDeltaSeconds >= requiredSeconds;

            return await ctx.db.insert("articleProgress", {
                readerKey: args.readerKey,
                userId: args.userId,
                blogId: args.blogId,
                maxScrollPercent: clampedScroll,
                currentScrollPercent: clampedScroll,
                activeSeconds: safeDeltaSeconds,
                completed: isCompleted,
                completedAt: isCompleted ? now : undefined,
                lastSeenAt: now,
            });
        }

        const nextMaxScroll = Math.max(existing.maxScrollPercent, clampedScroll);
        const nextActiveSeconds = existing.activeSeconds + safeDeltaSeconds;

        const minSecondsNeeded = args.estimatedReadSeconds
            ? Math.min(300, Math.round(args.estimatedReadSeconds * 0.5))
            : 15;

        const newlyCompleted = 
            !existing.completed && 
            nextMaxScroll >= COMPLETE_SCROLL_THRESHOLD && 
            nextActiveSeconds >= minSecondsNeeded;

        const completed = existing.completed || newlyCompleted;

        await ctx.db.patch(existing._id, {
            userId: args.userId ?? existing.userId,
            maxScrollPercent: nextMaxScroll,
            currentScrollPercent: clampedScroll,
            activeSeconds: nextActiveSeconds,
            completed,
            completedAt: newlyCompleted ? now : existing.completedAt,
            lastSeenAt: now,
        });

        return existing._id;
    },
});

export const getProgressForBlog = query({
    args: {
        readerKey: v.string(),
        blogId: v.id("blogs"),
    },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("articleProgress")
            .withIndex("by_reader_and_blog", (q) =>
                q.eq("readerKey", args.readerKey).eq("blogId", args.blogId)
            )
            .unique();
    },
});