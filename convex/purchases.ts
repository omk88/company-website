import { Id } from "./_generated/dataModel";
import { internalMutation, mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const recordCompletedPurchase = internalMutation({
  args: {
    seriesId: v.id("series"),
    userId: v.string(),
    authorId: v.string(),
    amountPaid: v.number(),
    currency: v.string(),
    stripeSessionId: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("purchases")
      .withIndex("by_user_and_series", (q) =>
        q.eq("userId", args.userId).eq("seriesId", args.seriesId)
      )
      .first();

    if (existing) return;

    await ctx.db.insert("purchases", {
      userId: args.userId,
      seriesId: args.seriesId,
      authorId: args.authorId,
      amountPaid: args.amountPaid,
      currency: args.currency,
      stripeSessionId: args.stripeSessionId,
      status: "completed",
    });
  },
});

export const recordCompletedPurchaseFromWebhook = mutation({
  args: {
    webhookSecret: v.string(),
    seriesId: v.id("series"),
    userId: v.string(),
    authorId: v.string(),
    amountPaid: v.number(),
    currency: v.string(),
    stripeSessionId: v.string(),
  },
  handler: async (ctx, args) => {
    const expectedSecret = process.env.CONVEX_WEBHOOK_SECRET;
    if (!expectedSecret || args.webhookSecret !== expectedSecret) {
      throw new Error("Unauthorized webhook mutation call.");
    }

    const existing = await ctx.db
      .query("purchases")
      .withIndex("by_user_and_series", (q) =>
        q.eq("userId", args.userId).eq("seriesId", args.seriesId)
      )
      .first();

    if (existing) return;

    await ctx.db.insert("purchases", {
      userId: args.userId,
      seriesId: args.seriesId,
      authorId: args.authorId,
      amountPaid: args.amountPaid,
      currency: args.currency,
      stripeSessionId: args.stripeSessionId,
      status: "completed",
    });
  },
});

export const getPurchaseState = query({
  args: { seriesId: v.id("series") },
  handler: async (ctx, args) => {

    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return {
      hasPurchased: false,
      status: null,
      purchase: null,
    };

    const purchase = await ctx.db
      .query("purchases")
      .withIndex("by_user_and_series", (q) =>
        q.eq("userId", identity.subject).eq("seriesId", args.seriesId)
      )
      .first();

    const hasPurchased = purchase?.status === "completed";

    return {
      hasPurchased,
      status: purchase?.status ?? null,
      purchase,
    };
  },
});