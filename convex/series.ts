import { paginationOptsValidator } from "convex/server";
import { internalQuery, mutation, query, QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import { Doc, Id } from "./_generated/dataModel";
import { slugify } from "./blogs";

export const getSeriesById = query({
  args: { seriesId: v.id("series") },
  handler: async (ctx, args) => {
    const series = await ctx.db.get(args.seriesId);
    if (!series) return null;

    const seriesItems = await ctx.db
      .query("seriesItems")
      .withIndex("by_series_and_order", (q) => q.eq("seriesId", series._id))
      .collect();

    seriesItems.sort((a, b) => a.order - b.order);

    const articleItems = seriesItems.filter(
      (item): item is typeof item & { articleId: NonNullable<typeof item.articleId> } =>
        item.itemType === "article" && Boolean(item.articleId)
    );

    const quizItems = seriesItems.filter(
      (item): item is typeof item & { quizId: NonNullable<typeof item.quizId> } =>
        item.itemType === "quiz" && Boolean(item.quizId)
    );

    const [articles, quizzes] = await Promise.all([
      Promise.all(
        articleItems.map(async (item) => {
          const blog = await ctx.db.get(item.articleId);
          return blog ? { ...blog, itemType: "article" as const, order: item.order } : null;
        })
      ),
      Promise.all(
        quizItems.map(async (item) => {
          const quiz = await ctx.db.get(item.quizId);
          if (!quiz) return null;

          const questions = await ctx.db
            .query("quizQuestions")
            .withIndex("by_quiz_and_order", (q) => q.eq("quizId", quiz._id))
            .collect();

          return {
            ...quiz,
            itemType: "quiz" as const,
            order: item.order,
            questionCount: questions.length,
          };
        })
      ),
    ]);

    return {
      ...series,
      articles: articles.filter((a): a is NonNullable<typeof a> => a !== null),
      quizzes: quizzes.filter((q): q is NonNullable<typeof q> => q !== null),
    };
  },
});

export const updateSeriesWithItems = mutation({
  args: {
  slug: v.string(),
  title: v.string(),
  description: v.optional(v.string()),
  coverImage: v.optional(v.string()),
  coverImagePng: v.optional(v.string()),
  isCourse: v.optional(v.boolean()),
  price: v.optional(v.number()),
  currency: v.optional(v.string()),
  articleIds: v.array(v.id("blogs")),
  quizzes: v.optional(
    v.array(
      v.object({
        _id: v.optional(v.id("quizzes")),
        slug: v.optional(v.string()),
        title: v.string(),
        description: v.string(),
        questions: v.array(
          v.object({
            _id: v.optional(v.id("quizQuestions")),
            prompt: v.string(),
            type: v.union(
              v.literal("multiple_choice"),
              v.literal("true_false")
            ),
            options: v.array(v.string()),
            correctOptionIndex: v.number(),
            explanation: v.optional(v.string()),
          })
        ),
      })
    )
  ),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthenticated: You must be logged in.");
    }

    const series = await ctx.db
      .query("series")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();

    if (!series) {
      throw new Error("Series not found.");
    }

    if (series.authorId !== identity.subject) {
      throw new Error("Unauthorised. You do not own this series");
    }

    const baseSlug = 
      args.title
        .toLowerCase()
        .trim()
        .replace(/[^\w\a-]/g, "")
        .replace(/[\s_-]+/g, "-")
        .replace(/^-+|-+$/g, "") || "series";

    let slug = baseSlug;
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";

    while (true) {
      const existing = await ctx.db
        .query("series")
        .withIndex("by_slug", (q) => q.eq("slug", slug))
        .first();

      if (!existing || existing._id === series._id) break;

      let suffix = "";
      for (let i = 0; i < 6; i++) {
        suffix += chars[Math.floor(Math.random() * chars.length)];
      }
      slug = `${baseSlug}-${suffix}`;
    }

    await ctx.db.patch(series._id, {
      title: args.title,
      slug,
      description: args.description,
      coverImage: args.coverImage,
      coverImagePng: args.coverImagePng,
      isCourse: args.isCourse,
      price: args.price,
      currency: args.currency,
    });

    const existingItems = await ctx.db
      .query("seriesItems")
      .withIndex("by_series_and_order", (q) => q.eq("seriesId", series._id))
      .collect();

    for (const item of existingItems) {
      await ctx.db.delete(item._id);
    }

    let nextOrder = 0;

    for (const articleId of args.articleIds) {
      await ctx.db.insert("seriesItems", {
        seriesId: series._id,
        itemType: "article",
        articleId,
        order: nextOrder++,
      });
    }


    if (args.quizzes && args.quizzes.length > 0) {
      for (const quiz of args.quizzes) {
        const trimmedTitle = quiz.title.trim();
        const trimmedDescription = quiz.description.trim();

        let quizId = quiz._id;
        const existingQuizDoc = quizId ? await ctx.db.get(quizId) : null;

        if (existingQuizDoc && existingQuizDoc.authorId === identity.subject) {
          let quizSlug = existingQuizDoc.slug;

          if (!quizSlug) {
            const baseQuizSlug = slugify(trimmedTitle);
            quizSlug = baseQuizSlug;

            while (true) {
              const collision = await ctx.db
                .query("quizzes")
                .withIndex("by_slug", (q) => q.eq("slug", quizSlug!))
                .first();

              if (!collision || collision._id === existingQuizDoc._id) break;

              let suffix = "";
              for (let i = 0; i < 6; i++) {
                suffix += chars[Math.floor(Math.random() * chars.length)];
              }
              quizSlug = `${baseQuizSlug}-${suffix}`;
            }
          }

          await ctx.db.patch(existingQuizDoc._id, {
            seriesId: series._id,
            title: trimmedTitle,
            description: trimmedDescription,
            slug: quizSlug,
          });

          const oldQuestions = await ctx.db
            .query("quizQuestions")
            .withIndex("by_quiz_and_order", (q) => 
              q.eq("quizId", existingQuizDoc._id)
            )
            .collect();

          for (const oldQuestion of oldQuestions) {
            await ctx.db.delete(oldQuestion._id);
          }

          for (let qIndex = 0; qIndex < quiz.questions.length; qIndex++) {
            const question = quiz.questions[qIndex];
            await ctx.db.insert("quizQuestions", {
              quizId: existingQuizDoc._id,
              prompt: question.prompt.trim(),
              type: question.type,
              options: question.options.map((opt) => opt.trim()),
              correctOptionIndex: question.correctOptionIndex,
              explanation: question.explanation?.trim() || undefined,
              order: qIndex,
            });
          }

          quizId = existingQuizDoc._id;
        } else {
          const baseQuizSlug = slugify(trimmedTitle);
          let quizSlug = baseQuizSlug;

          while (true) {
            const collision = await ctx.db
              .query("quizzes")
              .withIndex("by_slug", (q) => q.eq("slug", quizSlug))
              .first();

            if (!collision) break;

            let suffix = "";
            for (let i = 0; i < 6; i++) {
              suffix += chars[Math.floor(Math.random() * chars.length)];
            }
            quizSlug = `${baseQuizSlug}-${suffix}`;
          }

          quizId = await ctx.db.insert("quizzes", {
            seriesId: series._id,
            slug: quizSlug,
            title: trimmedTitle,
            description: trimmedDescription,
            authorId: identity.subject,
          });

          for (let qIndex = 0; qIndex < quiz.questions.length; qIndex++) {
            const question = quiz.questions[qIndex];
            await ctx.db.insert("quizQuestions", {
              quizId,
              prompt: question.prompt.trim(),
              type: question.type,
              options: question.options.map((opt) => opt.trim()),
              correctOptionIndex: question.correctOptionIndex,
              explanation: question.explanation?.trim()|| undefined,
              order: qIndex,
            });
          }
        }

        await ctx.db.insert("seriesItems", {
          seriesId: series._id,
          itemType: "quiz",
          quizId,
          order: nextOrder++,
        });
      }
    }

    return slug;
  },
});

export const reorderSeriesItems = mutation({
  args: {
    seriesId: v.id("series"),
    orderedItemIds: v.array(v.id("seriesItems")),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthenticated: You must be logged in.");
    }

    const series = await ctx.db.get(args.seriesId);
    if (!series || series.authorId !== identity.subject) {
      throw new Error("Unauthorized: You do not own this series.");
    }

    for (let i = 0; i < args.orderedItemIds.length; i++) {
      await ctx.db.patch(args.orderedItemIds[i], { order: i });
    }
  },
});

export const getPaginatedSeriesByAuthor = query({
  args: {
    author: v.string(),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const paginatedSeries = await ctx.db
      .query("series")
      .withIndex("by_authorId", (q) => q.eq("authorId", args.author))
      .order("desc")
      .paginate(args.paginationOpts);

    const enrichedPage = await Promise.all(
      paginatedSeries.page.map((series) => enrichedSeriesDoc(ctx, series))
    );

    return {
      ...paginatedSeries,
      page: enrichedPage,
    };
  },
});

export async function enrichedSeriesDoc(ctx: QueryCtx, series: Doc<"series">) {
  const [seriesItems, authorProfile] = await Promise.all([
    ctx.db
      .query("seriesItems")
      .withIndex("by_series_and_order", (q) => q.eq("seriesId", series._id))
      .collect(),
    ctx.db
      .query("profiles")
      .withIndex("by_userId", (q) => q.eq("userId", series.authorId))
      .unique(),
  ]);

  seriesItems.sort((a, b) => a.order - b.order);

  const articleItems = seriesItems.filter(
    (item): item is typeof item & { articleId: Id<"blogs"> } =>
      item.itemType === "article" && Boolean(item.articleId)
  );

  const articleCount = articleItems.length;

  let storageIdToFetch: string | undefined = series.coverImage;
  let firstArticleId: string | null = null;

  if (articleCount > 0) {
    const firstBlog = await ctx.db.get(articleItems[0].articleId);

    if (firstBlog) {
      firstArticleId = firstBlog.blogTitleId || null;
      if (!storageIdToFetch) {
        storageIdToFetch = firstBlog.storageId;
      }
    }
  }

  const imageUrl = storageIdToFetch
    ? await ctx.storage.getUrl(storageIdToFetch as Id<"_storage">)
    : null;

  return {
    ...series,
    imageUrl,
    articleCount,
    firstArticleId,
    username: authorProfile?.username ?? "",
    displayName: authorProfile?.displayName ?? null,
  }
}

export const getPaginatedSeries = query({
  args: {
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    const readerKey = identity?.subject;

    const paginatedSeries = await ctx.db
      .query("series")
      .order("desc")
      .paginate(args.paginationOpts);

    const enrichedPage = await Promise.all(
      paginatedSeries.page.map(async (series) => {
        const [seriesItems, authorProfile, purchase] = await Promise.all([
          ctx.db
            .query("seriesItems")
            .withIndex("by_series_and_order", (q) => q.eq("seriesId", series._id))
            .collect(),
          ctx.db
            .query("profiles")
            .withIndex("by_userId", (q) => q.eq("userId", series.authorId))
            .unique(),
          readerKey
            ? ctx.db
                .query("purchases")
                .withIndex("by_user_and_series", (q) =>
                  q.eq("userId", readerKey).eq("seriesId", series._id)
                )
                .first()
            : Promise.resolve(null),
        ]);

        const isAuthor = Boolean(readerKey && series.authorId === readerKey);
        const hasPurchased = purchase?.status === "completed";
        const isFreeOrNotCourse = !series.isCourse || series.price <= 0;
        const hasAccess = isFreeOrNotCourse || isAuthor || hasPurchased;

        seriesItems.sort((a, b) => a.order - b.order);

        const articleItems = seriesItems.filter(
          (item): item is typeof item & { articleId: Id<"blogs"> } =>
            item.itemType === "article" && Boolean(item.articleId)
        );

        const quizItems = seriesItems.filter(
          (item): item is typeof item & { quizId: Id<"quizzes"> } =>
            item.itemType === "quiz" && Boolean(item.quizId)
        );

        const articleCount = articleItems.length;
        const quizCount = quizItems.length;

        let storageIdToFetch = series.coverImage;
        let firstArticleId: string | null = null;
        let totalReadTime = 0;

        let completedArticles = 0;
        let totalScrollSum = 0;
        let validArticlesCount = 0;

        if (articleCount > 0) {
          const blogsWithProgress = await Promise.all(
            articleItems.map(async (item, index) => {
              const blog = await ctx.db.get(item.articleId);
              if (!blog) return null;

              if (typeof blog.readTime === "number") {
                totalReadTime += blog.readTime;
              }

              if (index === 0) {
                firstArticleId = blog.blogTitleId || null;
                if (!storageIdToFetch) {
                  storageIdToFetch = blog.storageId;
                }
              }

              let maxScrollPercent = 0;
              let completed = false;

              if (readerKey) {
                const progress = await ctx.db
                  .query("articleProgress")
                  .withIndex("by_reader_and_blog", (q) =>
                    q.eq("readerKey", readerKey).eq("blogId", blog._id)
                  )
                  .unique();

                maxScrollPercent = progress?.maxScrollPercent ?? 0;
                completed = progress?.completed ?? false;
              }

              return {
                completed,
                maxScrollPercent,
              };
            })
          );

          const validBlogs = blogsWithProgress.filter(
            (b): b is NonNullable<typeof b> => b !== null
          );

          validArticlesCount = validBlogs.length;
          completedArticles = validBlogs.filter((b) => b.completed).length;
          totalScrollSum = validBlogs.reduce(
            (acc, b) => acc + b.maxScrollPercent,
            0
          );
        }

        const averageScrollPercent =
          validArticlesCount > 0
            ? Math.round(totalScrollSum / validArticlesCount)
            : 0;
        const completionPercent =
          validArticlesCount > 0
            ? Math.round((completedArticles / validArticlesCount) * 100)
            : 0;

        const imageUrl = storageIdToFetch
          ? await ctx.storage.getUrl(storageIdToFetch)
          : null;

        return {
          ...series,
          imageUrl,
          articleCount,
          quizCount,
          totalArticleCount: articleCount,
          firstArticleId,
          totalReadTime,
          username: authorProfile?.username ?? null,
          displayName: authorProfile?.displayName ?? null,
          courseProgress: {
            averageScrollPercent,
            completionPercent,
            completedArticles,
            totalArticles: validArticlesCount,
          },
          access: {
            isAuthor,
            hasPurchased,
            hasAccess,
            purchaseStatus: purchase?.status ?? null,
          },
        };
      })
    );

    return {
      ...paginatedSeries,
      page: enrichedPage,
    };
  },
});

export const createSeriesWithItems = mutation({
  args: {
    title: v.string(),
    description: v.string(),
    coverImage: v.string(),
    coverImagePng: v.optional(v.string()),
    isCourse: v.boolean(),
    price: v.number(),
    currency: v.string(),
    articleIds: v.array(v.id("blogs")),
    quizzes: v.optional(
      v.array(
        v.object({
          title: v.string(),
          description: v.string(),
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
            })
          ),
        })
      )
    ),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthenticated.");

    const userId = identity.subject;

    const baseSlug =
      args.title
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, "")
        .replace(/[\s_-]+/g, "-")
        .replace(/^-+|-+$/g, "") || "series";

    let slug = baseSlug;
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";

    while (true) {
      const existing = await ctx.db
        .query("series")
        .withIndex("by_slug", (q) => q.eq("slug", slug))
        .first();

      if (!existing) break;

      let suffix = "";
      for (let i = 0; i < 6; i++) {
        suffix += chars[Math.floor(Math.random() * chars.length)];
      }
      slug = `${baseSlug}-${suffix}`;
    }

    const seriesId = await ctx.db.insert("series", {
      title: args.title,
      slug,
      description: args.description,
      coverImage: args.coverImage,
      coverImagePng: args.coverImagePng,
      isCourse: args.isCourse,
      price: args.price,
      currency: args.currency,
      authorId: userId,
    });

    let nextOrder = 0;

    for (const articleId of args.articleIds) {
      await ctx.db.insert("seriesItems", {
        seriesId,
        itemType: "article",
        articleId,
        order: nextOrder++,
      });
    }

    if (args.quizzes && args.quizzes.length > 0) {
      for (const quiz of args.quizzes) {
        const baseQuizSlug = slugify(quiz.title) || "quiz";
        let quizSlug = baseQuizSlug;

        while (true) {
          const existingQuiz = await ctx.db
            .query("quizzes")
            .withIndex("by_slug", (q) => q.eq("slug", quizSlug))
            .first();

          if (!existingQuiz) break;

          const uniqueSuffix = Math.random().toString(36).substring(2, 7);
          quizSlug = `${baseQuizSlug}-${uniqueSuffix}`;
        }

        const quizId = await ctx.db.insert("quizzes", {
          seriesId,
          slug: quizSlug,
          title: quiz.title.trim(),
          description: quiz.description.trim(),
          authorId: userId,
        });

        for (let qIndex = 0; qIndex < quiz.questions.length; qIndex++) {
          const question = quiz.questions[qIndex];
          await ctx.db.insert("quizQuestions", {
            quizId,
            prompt: question.prompt.trim(),
            type: question.type,
            options: question.options.map((opt) => opt.trim()),
            correctOptionIndex: question.correctOptionIndex,
            explanation: question.explanation?.trim() || undefined,
            order: qIndex,
          });
        }

        await ctx.db.insert("seriesItems", {
          seriesId,
          itemType: "quiz",
          quizId,
          order: nextOrder++,
        });
      }
    }

    return slug;
  },
});

export const getSeriesWithBlogsBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const series = await ctx.db
      .query("series")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();

    if (!series) return null;

    const seriesItems = await ctx.db
      .query("seriesItems")
      .withIndex("by_series_and_order", (q) => q.eq("seriesId", series._id))
      .collect();

    const articleItems = seriesItems.filter(
      (item): item is typeof item & { articleId: NonNullable<typeof item.articleId> } =>
        item.itemType === "article" && Boolean(item.articleId)
    );

    const blogs = await Promise.all(
      articleItems.map(async (item) => {
        const blog = await ctx.db.get(item.articleId);
        if (!blog) return null;

        return {
          ...blog,
          order: item.order,
        };
      })
    );

    return {
      ...series,
      blogs: blogs.filter((b): b is NonNullable<typeof b> => b !== null),
    };
  },
});

export const getSeriesWithArticleCounts = query({
  args: {
    author: v.string(),
    articleId: v.optional(v.id("blogs")),
  },
  handler: async (ctx, args) => {

    const allSeries = await ctx.db
      .query("series")
      .withIndex("by_authorId", (q) => q.eq("authorId", args.author))
      .collect();

    const seriesWithCounts = await Promise.all(
      allSeries.map(async (series) => {
        const items = await ctx.db
          .query("seriesItems")
          .withIndex("by_series_and_order", (q) => q.eq("seriesId", series._id))
          .collect();

        const hasArticle = args.articleId
          ? items.some((item) => item.articleId === args.articleId)
          : false;

        return {
          ...series,
          articleCount: items.length,
          hasArticle,
        };
      })
    );

    return seriesWithCounts;
  },
});

export const addArticleToSeries = mutation({
  args: {
    seriesId: v.id("series"),
    articleId: v.id("blogs"),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthenticated: You must be logged in.");
    }

    const existing = await ctx.db
      .query("seriesItems")
      .withIndex("by_series_and_order", (q) => q.eq("seriesId", args.seriesId))
      .collect();

    const alreadyExists = existing.some(
      (item) => item.itemType === "article" && item.articleId === args.articleId
    );
    if (alreadyExists) {
      throw new Error("This article is already in the selected series.");
    }

    const nextOrder =
      existing.length > 0 ? Math.max(...existing.map((i) => i.order)) + 1 : 0;

    await ctx.db.insert("seriesItems", {
      seriesId: args.seriesId,
      itemType: "article",
      articleId: args.articleId,
      order: nextOrder,
    });
  },
});

export const getPaginatedSeriesItemsBySlug = query({
  args: {
    slug: v.string(),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    const readerKey = identity?.subject;

    const series = await ctx.db
      .query("series")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .first();

    if (!series) {
      return {
        page: [],
        isDone: true,
        continueCursor: "",
        access: {
          isAuthor: false,
          hasPurchase: false,
          hasAccess: false,
          purchasedStatus: null as "pending" | "completed" | null,
        },
      };
    }

    const isAuthor = Boolean(readerKey && series.authorId === readerKey);

    let purchase = null;
    if (readerKey) {
      purchase = await ctx.db
        .query("purchases")
        .withIndex("by_user_and_series", (q) =>
          q.eq("userId", readerKey).eq("seriesId", series._id)
        )
        .first();
    }

    const hasPurchased = purchase?.status === "completed";
    const isFreeOrNotCourse = !series.isCourse || series.price <= 0;
    const hasAccess = isFreeOrNotCourse || isAuthor || hasPurchased;

    const paginatedItems = await ctx.db
      .query("seriesItems")
      .withIndex("by_series_and_order", (q) => q.eq("seriesId", series._id))
      .paginate(args.paginationOpts);

    const resolvedItems = await Promise.all(
      paginatedItems.page.map(async (item) => {
        if (item.itemType === "quiz") {
          if (!item.quizId) return null;
          const quiz = await ctx.db.get(item.quizId);
          if (!quiz) return null;

          const questions = await ctx.db
            .query("quizQuestions")
            .withIndex("by_quiz_and_order", (q) => q.eq("quizId", quiz._id))
            .collect();

          let bestAttemptResult: number | null = null;
          let bestCorrectCount: number | null = null;

          if (readerKey) {
            const attempts = await ctx.db
              .query("quizAttempts")
              .withIndex("by_user_and_quiz", (q) => 
                q.eq("userId", readerKey).eq("quizId", quiz._id)
              )
              .collect();

            if (attempts.length > 0) {
              const bestAttempt = attempts.reduce((best, current) => {
                if (current.percentage !== best.percentage) {
                  return current.percentage > best.percentage ? current : best;
                }
                return current.score > best.score ? current : best;
              });

              bestAttemptResult = bestAttempt.percentage;
              bestCorrectCount = bestAttempt.answers.filter(
                (answer) => answer.isCorrect
              ).length;
            }
          }

          return {
            ...quiz,
            itemType: "quiz" as const,
            questionCount: questions.length,
            bestAttemptResult,
            bestCorrectCount,
            order: item.order,
          };
        }

        if (!item.articleId) return null;
        const blog = await ctx.db.get(item.articleId);
        if (!blog) return null;

        let maxScrollPercent = 0;
        let completed = false;

        if (readerKey) {
          const progress = await ctx.db
            .query("articleProgress")
            .withIndex("by_reader_and_blog", (q) => 
              q.eq("readerKey", readerKey).eq("blogId", blog._id)
            )
            .unique();

          maxScrollPercent = progress?.maxScrollPercent ?? 0,
          completed = progress?.completed ?? false;
        }

        return {
          ...blog,
          itemType: "article" as const,
          maxScrollPercent,
          completed,
          order: item.order,
        };
      })
    );

    return {
      ...paginatedItems,
      page: resolvedItems.filter(
        (entry): entry is NonNullable<typeof entry> => entry !== null
      ),
      access: {
        isAuthor,
        hasPurchased,
        hasAccess,
        purchasedStatus: purchase?.status ?? null,
      },
    };
  },
});

export const getSeriesBySlug = query({
  args: {
    slug: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    const readerKey = identity?.subject;

    const series = await ctx.db
      .query("series")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .first();

    if (!series) return null;

    const coverImageUrl =
      series.coverImage && series.coverImage.trim().length > 0
        ? await ctx.storage.getUrl(series.coverImage)
        : null;

    let coverImagePngUrl = null;
    if (series.coverImagePng && series.coverImagePng.trim().length > 0) {
      coverImagePngUrl = await ctx.storage.getUrl(series.coverImagePng);
    }

    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_userId", (q) => q.eq("userId", series.authorId))
      .first();

    let profilePicUrl = null;
    if (profile) {
      const validProfilePic =
        profile.profilePic && profile.profilePic.trim().length > 0
          ? profile.profilePic
          : undefined;
        const validDefaultPic =
          profile.defaultProfilePic && profile.defaultProfilePic.trim().length > 0
            ? profile.defaultProfilePic
            : undefined;
        const storageIdToFetch = validProfilePic ?? validDefaultPic;

        if (storageIdToFetch) {
          profilePicUrl = await ctx.storage.getUrl(storageIdToFetch);
        }
    }

    const authorName = profile
      ? profile.displayName || profile.username
      : "Unknown Author";

    const seriesItems = await ctx.db
      .query("seriesItems")
      .withIndex("by_series_and_order", (q) => q.eq("seriesId", series._id))
      .collect();

    seriesItems.sort((a, b) => a.order - b.order);

    const articleItems = seriesItems.filter(
      (item): item is typeof item & { articleId: NonNullable<typeof item.articleId> } =>
        item.itemType === "article" && Boolean(item.articleId)
    );

    const quizItems = seriesItems.filter(
      (item): item is typeof item & { quizId: NonNullable<typeof item.quizId> } =>
        item.itemType === "quiz" && Boolean(item.quizId)
    );

    const blogsWithProgress = await Promise.all(
      articleItems.map(async (item) => {
        const blog = await ctx.db.get(item.articleId);
        if (!blog) return null;

        let maxScrollPercent = 0;
        let completed = false;

        if (readerKey) {
          const progress = await ctx.db
            .query("articleProgress")
            .withIndex("by_reader_and_blog", (q) =>
              q.eq("readerKey", readerKey!).eq("blogId", blog._id)
            )
            .unique();

          maxScrollPercent = progress?.maxScrollPercent ?? 0;
          completed = progress?.completed ?? false;
        }

        return {
          ...blog,
          itemType: "article" as const,
          order: item.order,
          maxScrollPercent,
          completed,
        };
      })
    );

    const resolvedQuizzes = await Promise.all(
      quizItems.map(async (item) => {
        const quiz = await ctx.db.get(item.quizId);
        if (!quiz) return null;

        const questions = await ctx.db
          .query("quizQuestions")
          .withIndex("by_quiz_and_order", (q) => q.eq("quizId", quiz._id))
          .collect();

        return {
          ...quiz,
          itemType: "quiz" as const,
          order: item.order,
          questionCount: questions.length,
          questions: questions.map((q) => ({
            _id: q._id,
            prompt: q.prompt,
            type: q.type,
            options: q.options,
            correctOptionIndex: q.correctOptionIndex,
            explanation: q.explanation,
          })),
        };
      })
    );

    const validBlogs = blogsWithProgress.filter(
      (b): b is NonNullable<typeof b> => b !== null
    );

    const validQuizzes = resolvedQuizzes.filter(
      (q): q is NonNullable<typeof q> => q !== null
    );

    const articlesCount = validBlogs.length;
    const quizzesCount = validQuizzes.length;

    const totalBlogWords = validBlogs.reduce((sum, blog) => {
      const words = (blog.content ?? "").trim().split(/\s+/).filter(Boolean).length;
      return sum + words;
    }, 0);

    const blogMinutes = 
      totalBlogWords === 0 ? 0 : Math.max(1, Math.ceil(totalBlogWords / 200));

    let totalQuizSeconds = 0;

    for (const quiz of validQuizzes) {
      for (const q of quiz.questions) {
        const baseSeconds = q.type === "true_false" ? 30 : 45;
        const wordCount = [q.prompt, ...(q.options ?? [])]
          .join(" ")
          .trim()
          .split(/\s+/)
          .filter(Boolean).length;

        const extraSeconds = Math.max(0, Math.round((wordCount - 15) / 15));
        totalQuizSeconds += baseSeconds + extraSeconds;
      }
    }

    const roundedQuizSeconds =
      totalQuizSeconds === 0 ? 0 : Math.ceil(totalQuizSeconds / 15) * 15;
    const quizMinutes =
      roundedQuizSeconds === 0 ? 0 : Math.max(1, Math.ceil(roundedQuizSeconds / 60));

    const totalCompletionTime = blogMinutes + quizMinutes;

    const completedArticles = validBlogs.filter((blog) => blog.completed).length;
    const totalScrollSum = validBlogs.reduce(
      (acc, blog) => acc + blog.maxScrollPercent,
      0
    );

    const averageScrollPercent =
      articlesCount > 0 ? Math.round(totalScrollSum / articlesCount) : 0;
    const completionPercent =
      articlesCount > 0
        ? Math.round((completedArticles / articlesCount) * 100)
        : 0;

    return {
      ...series,
      coverImageUrl,
      coverImagePngUrl,
      authorName,
      profile: profile
        ? {
            ...profile,
            profilePicUrl,
          }
        : null,
      blogs: validBlogs,
      quizzes: validQuizzes,
      articlesCount,
      quizzesCount,
      totalCompletionTime,
      courseProgress: {
        averageScrollPercent,
        completionPercent,
        completedArticles,
        totalArticles: articlesCount,
      },
    };
  },
});

export const getSeriesForBlog = query({
  args: { blogId: v.id("blogs") },
  handler: async (ctx, args) => {
    const seriesItemEntries = await ctx.db
      .query("seriesItems")
      .withIndex("by_article", (q) => q.eq("articleId", args.blogId))
      .collect();

    if (seriesItemEntries.length === 0) return [];

    const seriesWithNavigation = await Promise.all(
      seriesItemEntries.map(async (entry) => {
        const series = await ctx.db.get(entry.seriesId);
        if (!series) return null;

        const profile = await ctx.db
          .query("profiles")
          .withIndex("by_userId", (q) => q.eq("userId", series.authorId))
          .unique();

        const username = profile?.username ?? "unknown";

        const allItemsInSeries = await ctx.db
          .query("seriesItems")
          .withIndex("by_series_and_order", (q) => q.eq("seriesId", series._id))
          .collect();

        allItemsInSeries.sort((a, b) => a.order - b.order);

        const currentIndex = allItemsInSeries.findIndex(
          (item) => item.itemType === "article" && item.articleId === args.blogId
        );

        const prevItem =
          currentIndex > 0 ? allItemsInSeries[currentIndex - 1] : null;
        const nextItem =
          currentIndex >= 0 && currentIndex < allItemsInSeries.length - 1
            ? allItemsInSeries[currentIndex + 1]
            : null;

        const resolveNavItem = async (item: (typeof allItemsInSeries)[number] | null) => {
          if (!item) return null;

          if (item.itemType === "quiz") {
            if (!item.quizId) return null;
            const quiz = await ctx.db.get(item.quizId);
            if (!quiz) return null;
            return {
              kind: "quiz" as const,
              title: quiz.title,
              id: quiz._id,
            };
          }

          if (!item.articleId) return null;
          const blog = await ctx.db.get(item.articleId);
          if (!blog) return null;
          return {
            kind: "article" as const,
            title: blog.title,
            id: blog._id,
            blogTitleId: blog.blogTitleId,
          };
        };

        const [prev, next] = await Promise.all([
          resolveNavItem(prevItem),
          resolveNavItem(nextItem),
        ]);

        return {
          series,
          slug: series.slug,
          username,
          currentIndex: currentIndex >= 0 ? currentIndex + 1 : 0,
          totalCount: allItemsInSeries.length,
          prev,
          next,
        };
      })
    );

    return seriesWithNavigation.filter(
      (item): item is NonNullable<typeof item> => item !== null
    );
  },
});

export const generateUploadUrl = mutation(async (ctx) => {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Unauthenticated: You must be logged in to upload an image.");
  }
  return await ctx.storage.generateUploadUrl();
});

export const getFirstArticleInSeries = query({
  args: { seriesId: v.id("series") },
  handler: async (ctx, args) => {
    const items = await ctx.db
      .query("seriesItems")
      .withIndex("by_series_and_order", (q) => q.eq("seriesId", args.seriesId))
      .collect();

    items.sort((a, b) => a.order - b.order);

    const firstArticleItem = items.find(
      (item): item is typeof item & { articleId: NonNullable<typeof item.articleId> } =>
        item.itemType === "article" && Boolean(item.articleId)
    );

    if (!firstArticleItem) return null;

    const blog = await ctx.db.get(firstArticleItem.articleId);
    return blog ? blog.blogTitleId : null;
  },
});

export const getCheckoutDetails = internalQuery({
  args: {
    seriesId: v.id("series"),
    buyerUserId: v.string(),
  },
  handler: async (ctx, args) => {
    const series = await ctx.db.get(args.seriesId);
    if (!series) return null;

    const existingPurchase = await ctx.db
      .query("purchases")
      .withIndex("by_user_and_series", (q) =>
        q.eq("userId", args.buyerUserId).eq("seriesId", args.seriesId)
      )
      .unique();

    const authorProfile = await ctx.db
      .query("profiles")
      .withIndex("by_userId", (q) => q.eq("userId", series.authorId))
      .unique();

    return {
      title: series.title,
      description: series.description,
      price: series.price ?? 0,
      currency: series.currency ?? "USD",
      slug: series.slug,
      authorId: series.authorId,
      authorUsername: authorProfile?.username ?? "user",
      authorStripeAccountId: authorProfile?.stripeAccountId,
      chargesEnabled: authorProfile?.stripeChargesEnabled ?? false,
      alreadyPurchased: !!existingPurchase,
      imageUrl: series.coverImage ? await ctx.storage.getUrl(series.coverImage) : null,
    };
  },
});