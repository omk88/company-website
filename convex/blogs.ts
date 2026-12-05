import { Id } from "./_generated/dataModel";
import { internalMutation, mutation, query, QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { calculateScores } from "./scoreAlgorithm";
import { internal } from "./_generated/api";
import { requireActiveUser } from "./banned";

const WORDS_PER_MINUTE = 225;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const createPost = mutation({
  args: {
    title: v.string(),
    subtitle: v.string(),
    content: v.string(),
    author: v.string(), 
    displayName: v.optional(v.string()),
    username: v.string(),
    authorAvatarUrl: v.optional(v.string()),
    tags: v.array(v.string()),
    storageId: v.string(), 
    storageIdPng: v.optional(v.string()),
    postType: v.union(v.literal("community"), v.literal("team")),
  },
  handler: async (ctx, args) => {
    const { identity, profile } = await requireActiveUser(ctx);

    await claimMarkdownImages(ctx, args.content);
    
    const generatedImageUrl = await ctx.storage.getUrl(args.storageId);
    const generatedImageUrlPng = args.storageIdPng 
      ? await ctx.storage.getUrl(args.storageIdPng) 
      : "";

    const words = args.content.trim().split(/\s+/);
    const wordCount = words.filter((word) => word.length > 0).length;
    const readTimeMinutes = Math.max(1, Math.ceil(wordCount / WORDS_PER_MINUTE));
    const now = Date.now();

    const baseSlug = slugify(args.title);
    let blogTitleId = baseSlug;

    const existing = await ctx.db
      .query("blogs")
      .withIndex("by_blogTitleId", (q) => q.eq("blogTitleId", blogTitleId))
      .first();

    if (existing) {
      const uniqueSuffix = Math.random().toString(36).substring(2, 7);
      blogTitleId = `${baseSlug}-${uniqueSuffix}`;
    }

    const blogId = await ctx.db.insert("blogs", {
      blogTitleId,
      title: args.title,
      subtitle: args.subtitle,
      content: args.content,
      author: args.author,
      displayName: args.displayName,
      username: args.username,
      authorAvatarUrl: args.authorAvatarUrl,
      tags: args.tags,
      storageId: args.storageId,
      storageIdPng: args.storageIdPng,
      imageUrl: generatedImageUrl || "",
      imageUrlPng: generatedImageUrlPng || "",
      audioStorageId: undefined,
      audioUrl: undefined,
      totalViews: 0,
      likes: 0,
      commentCount: 0,
      heartCount: 0,
      insightfulCount: 0,
      mindblownCount: 0,
      fireCount: 0,
      thinkingCount: 0,
      hotScore: 0,
      controversialScore: 0,
      featured: false,
      createdAt: now,
      readTime: readTimeMinutes,
      postType: args.postType,
      isPopular: false,
      isTrending: false,
    });

    const tagPromises = args.tags.map((tag) =>
      ctx.db.insert("blogTags", {
        blogId,
        tag,
        username: args.username,
        createdAt: now,
        likes: 0,
        hotScore: 0,
        controversialScore: 0,
        postType: args.postType,
      })
    );

    await Promise.all(tagPromises);

    await ctx.scheduler.runAfter(0, internal.tts.generateAudio, {
      blogId,
      content: args.content,
      title: args.title,
      author: args.displayName || args.username,
      subtitle: args.subtitle,
    });

    return blogId;
  },
});

export const updateBlogAudio = internalMutation({
  args: {
    blogId: v.id("blogs"),
    audioStorageId: v.id("_storage"),
    audioUrl: v.string(),
    chapters: v.array(
      v.object({
        id: v.string(),
        title: v.string(),
        startTime: v.number(),
      })
    ),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.blogId, {
      audioStorageId: args.audioStorageId,
      audioUrl: args.audioUrl,
      chapters: args.chapters,
    });
  },
});

export const recordView = mutation({
  args: { blogId: v.id("blogs") },
  handler: async (ctx, args) => {
    await ctx.db.insert("viewLogs", {
      blogId: args.blogId,
      viewedAt: Date.now(),
    });

    const blog = await ctx.db.get(args.blogId);
    if (blog) {
      await ctx.db.patch(args.blogId, {
        totalViews: (blog.totalViews ?? 0) + 1,
      });
    }
  },
});

export const getBlogInteractionState = query({
  args: { blogId: v.id("blogs") },
  handler: async (ctx, args) => {

    const identity = await ctx.auth.getUserIdentity();

    const blog = await ctx.db.get(args.blogId);
    if (!blog) return null;

    let hasVoted = false;
    let userReactions: string[] = [];
    let isFeatured = false;
    let isBookmarked = false;
    let isOwnBlog = false;

    if (identity) {
      const userId = identity.subject as Id<"profiles">;

      const [vote, reactions, featured, bookmark] = await Promise.all([
        ctx.db
          .query("blogVotes")
          .withIndex("by_user_and_blog", (q) =>
            q.eq("userId", userId).eq("blogId", args.blogId)
          )
          .unique(),

        ctx.db
          .query("blogReactions")
          .withIndex("by_user_blog_and_type", (q) =>
            q.eq("userId", userId).eq("blogId", args.blogId)
          )
          .collect(),

        ctx.db
          .query("featuredBlogs")
          .withIndex("by_user_and_blog", (q) =>
            q.eq("userId", userId).eq("blogId", args.blogId)
          )
          .unique(),

        ctx.db
          .query("bookmarks")
          .withIndex("by_user_and_blog", (q) =>
            q.eq("userId", identity.subject).eq("blogId", args.blogId)
          )
          .unique(),
      ]);

      hasVoted = !!vote;
      userReactions = reactions.map((r) => r.type);
      isFeatured = !!featured;
      isBookmarked = !!bookmark;
      isOwnBlog = blog.author === identity.subject;
    }

    return {
      voteState: {
        hasVoted,
        likes: blog.likes,
      },
      reactionState: {
        userReactions,
        counts: {
          heart: blog.heartCount ?? 0,
          insightful: blog.insightfulCount ?? 0,
          mindblown: blog.mindblownCount ?? 0,
          fire: blog.fireCount ?? 0,
          thinking: blog.thinkingCount ?? 0,
        },
      },
      featuredState: {
        isFeatured,
      },
      isBookmarked,
      commentCount: blog.commentCount ?? 0,
      isOwnBlog,
    };
  },
});

export const toggleFeatured = mutation({
  args: { 
    blogId: v.id("blogs")
  },
  handler: async (ctx, args) => {
    const { identity, profile } = await requireActiveUser(ctx);

    const userId = identity.subject as Id<"profiles">;

    const blog = await ctx.db.get(args.blogId);
    if (!blog) return null;

    const existingFeatured = await ctx.db
      .query("featuredBlogs")
      .withIndex("by_user_and_blog", (q) =>
        q.eq("userId", userId).eq("blogId", args.blogId)
      )
      .unique();

    if (existingFeatured) {
      await ctx.db.delete(existingFeatured._id);
    } else {
      await ctx.db.insert("featuredBlogs", {
        userId: userId,
        blogId: blog._id,
      })
    }

    const currentFeatured = blog.featured ?? false; 
    await ctx.db.patch(args.blogId, { featured: !currentFeatured });
    
    return { feature: !currentFeatured };
  },
});

export const toggleBlogVote = mutation({
  args: {
    blogId: v.id("blogs"),
  },
  handler: async (ctx, args) => {
    const { identity, profile } = await requireActiveUser(ctx);

    const userId = identity.subject as Id<"profiles">;

    const blog = await ctx.db.get(args.blogId);
    if (!blog) return null;

    const existingVote = await ctx.db
      .query("blogVotes")
      .withIndex("by_user_and_blog", (q) =>
        q.eq("userId", userId).eq("blogId", args.blogId)
      )
      .unique();

    let newLikes = blog.likes ?? 0;
    let likesChange = 0;

    if (existingVote) {
      await ctx.db.delete(existingVote._id);
      newLikes = Math.max(0, newLikes - 1);
      likesChange = -1;
    } else {
      await ctx.db.insert("blogVotes", {
        userId,
        blogId: args.blogId,
      });
      newLikes += 1;
      likesChange = 1;
    }

    const { hotScore, controversialScore } = calculateScores(
      blog._creationTime,
      newLikes,
      blog.commentCount ?? 0
    );

    await ctx.db.patch(args.blogId, {
      likes: newLikes,
      hotScore,
      controversialScore,
    });

    if (likesChange !== 0) {
      const authorProfile = await ctx.db
        .query("profiles")
        .withIndex("by_userId", (q) => q.eq("userId", blog.author))
        .unique();

      if (authorProfile) {
        const currentProfileLikes = authorProfile.totalLikes ?? 0;
        await ctx.db.patch(authorProfile._id, {
          totalLikes: Math.max(0, currentProfileLikes + likesChange),
        });
      }
    }
  },
});

export const deleteBlogs = mutation({
  args: {
    blogIds: v.array(v.id("blogs")),
  },
  handler: async (ctx, args) => {
    for (const blogId of args.blogIds) {
      const blog = await ctx.db.get(blogId);
      if (!blog) continue;

      const [featuredBlogs, blogVotes, comments, viewLogs, blogAuthorProfile, blogTags] = await Promise.all([
        ctx.db.query("featuredBlogs").withIndex("by_blog", (q) => q.eq("blogId", blogId)).collect(),
        ctx.db.query("blogVotes").withIndex("by_blog", (q) => q.eq("blogId", blogId)).collect(),
        ctx.db.query("comments").withIndex("by_blog", (q) => q.eq("blogId", blogId)).collect(),
        ctx.db.query("viewLogs").withIndex("by_blog", (q) => q.eq("blogId", blogId)).collect(),
        ctx.db.query("profiles").withIndex("by_userId", (q) => q.eq("userId", blog.author)).unique(),
        ctx.db.query("blogTags").withIndex("by_blogId", (q) => q.eq("blogId", blogId)).collect(),
      ]);

      const commentVotesNested = await Promise.all(
        comments.map((comment) =>
          ctx.db.query("commentVotes").withIndex("by_comment", (q) => q.eq("commentId", comment._id)).collect()
        )
      );
      const commentVotes = commentVotesNested.flat();

      const commentAuthorMap = new Map(comments.map((c) => [c._id, c.authorId]));
      const uniqueCommenterIds = Array.from(new Set(comments.map((c) => c.authorId)));

      const commenterProfiles = await Promise.all(
        uniqueCommenterIds.map((userId) =>
          ctx.db
            .query("profiles")
            .withIndex("by_userId", (q) => q.eq("userId", userId))
            .unique()
        )
      );

      const commenterProfileMap = new Map(
        commenterProfiles.filter((p): p is NonNullable<typeof p> => p !== null).map((p) => [p.userId, p])
      );

      const databaseWrites: Promise<any>[] = [];

      if (blogAuthorProfile) {
        databaseWrites.push(
          ctx.db.patch(blogAuthorProfile._id, {
            totalLikes: Math.max(0, (blogAuthorProfile.totalLikes || 0) - blogVotes.length),
          })
        );
      }

      const commentLikesPerUser: Record<string, number> = {};
      for (const vote of commentVotes) {
        const commentAuthorId = commentAuthorMap.get(vote.commentId);
        if (commentAuthorId) {
          commentLikesPerUser[commentAuthorId] = (commentLikesPerUser[commentAuthorId] || 0) + 1;
        }
      }

      for (const commenterUserId of uniqueCommenterIds) {
        const commenterProfile = commenterProfileMap.get(commenterUserId);

        if (commenterProfile) {
          const likesToRemove = commentLikesPerUser[commenterUserId] || 0;
          const commentsByThisUser = comments.filter((c) => c.authorId === commenterUserId).length;

          databaseWrites.push(
            ctx.db.patch(commenterProfile._id, {
              totalLikes: Math.max(0, (commenterProfile.totalLikes || 0) - likesToRemove),
            })
          );
        }
      }

      databaseWrites.push(
        ctx.db.delete(blogId),
        ...featuredBlogs.map((fb) => ctx.db.delete(fb._id)),
        ...blogVotes.map((bv) => ctx.db.delete(bv._id)),
        ...comments.map((c) => ctx.db.delete(c._id)),
        ...viewLogs.map((vl) => ctx.db.delete(vl._id)),
        ...commentVotes.map((cv) => ctx.db.delete(cv._id)),
        ...blogTags.map((bt) => ctx.db.delete(bt._id))
      );

      await Promise.all(databaseWrites);
    }

    return { success: true };
  },
});


export const updatePost = mutation({
  args: {
    blogId: v.id("blogs"),
    title: v.string(),
    subtitle: v.string(),
    content: v.string(),
    author: v.string(),
    displayName: v.optional(v.string()),
    username: v.string(),
    tags: v.array(v.string()),
    storageId: v.string(), 
    storageIdPng: v.optional(v.string()), 
  },
  handler: async (ctx, args) => {

    await claimMarkdownImages(ctx, args.content);

    const { blogId, ...fieldsToUpdate } = args;
    const currentPost = await ctx.db.get(blogId);
    if (!currentPost) return null;

    let finalImageUrl = currentPost.imageUrl;
    let finalImageUrlPng = currentPost.imageUrlPng ?? "";

    if (fieldsToUpdate.storageId !== currentPost.storageId) {
      const generatedImageUrl = await ctx.storage.getUrl(fieldsToUpdate.storageId);
      finalImageUrl = generatedImageUrl || "";

      if (currentPost.storageId) {
        try {
          await ctx.storage.delete(currentPost.storageId);
        } catch (e) {
          console.warn("Could not remove old asset:", e);
        }
      }
    }

    if (fieldsToUpdate.storageIdPng !== currentPost.storageIdPng) {
      const generatedImageUrlPng = fieldsToUpdate.storageIdPng
        ? await ctx.storage.getUrl(fieldsToUpdate.storageIdPng)
        : "";
      finalImageUrlPng = generatedImageUrlPng || "";

      if (currentPost.storageIdPng) {
        try {
          await ctx.storage.delete(currentPost.storageIdPng);
        } catch (e) {
          console.warn("Could not remove old PNG asset:", e);
        }
      }
    }

    const words = fieldsToUpdate.content.trim().split(/\s+/);
    const wordCount = words.filter((word) => word.length > 0).length;
    const readTimeMinutes = Math.max(1, Math.ceil(wordCount / WORDS_PER_MINUTE));

    let blogTitleId = currentPost.blogTitleId;

    if (fieldsToUpdate.title !== currentPost.title) {
      const baseSlug = slugify(fieldsToUpdate.title);
      blogTitleId = baseSlug;

      const existing = await ctx.db
        .query("blogs")
        .withIndex("by_blogTitleId", (q) => q.eq("blogTitleId", blogTitleId))
        .first();

      if (existing && existing._id !== blogId) {
        const uniqueSuffix = Math.random().toString(36).substring(2, 7);
        blogTitleId = `${baseSlug}-${uniqueSuffix}`;
      }
    }

    const oldTags = currentPost.tags;
    const newTags = fieldsToUpdate.tags;

    if (JSON.stringify(oldTags) !== JSON.stringify(newTags)) {
      const existingBlogTags = await ctx.db
        .query("blogTags")
        .withIndex("by_blogId", (q) => q.eq("blogId", blogId))
        .collect();

      const tagsToRemove = existingBlogTags.filter(
        (bt) => !newTags.includes(bt.tag)
      );

      const existingTagNames = existingBlogTags.map((bt) => bt.tag);
      const tagsToAdd = newTags.filter((tag) => !existingTagNames.includes(tag));

      const tagOperations = [
        ...tagsToRemove.map((bt) => ctx.db.delete(bt._id)),
        ...tagsToAdd.map((tag) => 
          ctx.db.insert("blogTags", {
            blogId,
            tag,
            username: fieldsToUpdate.username,
            createdAt: currentPost.createdAt,
            likes: currentPost.likes,
            hotScore: currentPost.hotScore,
            controversialScore: currentPost.controversialScore,
            postType: currentPost.postType,
          })
        ),
      ];

      await Promise.all(tagOperations);
    }

    const updatedAt = Date.now();

    await ctx.db.patch(blogId, {
      ...fieldsToUpdate,
      blogTitleId,
      imageUrl: finalImageUrl,
      imageUrlPng: finalImageUrlPng,
      readTime: readTimeMinutes,
      updatedAt,
    });

    await ctx.scheduler.runAfter(0, internal.tts.generateAudio, {
      blogId,
      content: args.content,
      title: args.title,
      author: args.displayName || args.username,
      subtitle: args.subtitle
    });

    return blogId;
  },
});

export const getPaginatedPosts = query({
  args: {
    paginationOpts: paginationOptsValidator,
    searchTerm: v.optional(v.string()),
    activeTags: v.optional(v.array(v.string())),
    sortOrder: v.optional(v.string()),
    author: v.optional(v.id("profiles")),
  },
  handler: async (ctx, args) => {
    const search = args.searchTerm?.trim();
    const tags = args.activeTags || [];
    const sort = args.sortOrder || "new";
    const authorFilter = args.author;

    let paginatedResults;

    if (search) {
      const queryInit = ctx.db.query("blogs");
      const finalQuery = queryInit.withSearchIndex("search_title", (q) => 
        q.search("title", search)
      );

      paginatedResults = await finalQuery.paginate(args.paginationOpts);
    } else {
      const queryInit = ctx.db.query("blogs");
      let finalQuery;

      if (authorFilter) {
        finalQuery = queryInit.filter((q) => q.eq(q.field("author"), authorFilter));
      } else {
        if (sort === "hot") {
          finalQuery = queryInit.withIndex("by_likes");
        } else if (sort === "top") {
          finalQuery = queryInit.withIndex("by_totalViews");
        } else {
          finalQuery = queryInit.withIndex("by_createdAt");
        }
      }
      
      paginatedResults = await finalQuery.order("desc").paginate(args.paginationOpts);
    }

    let filteredPage = paginatedResults.page;

    if (search && authorFilter) {
      filteredPage = filteredPage.filter(post => post.author === authorFilter);
    }

    if (tags.length > 0) {
      const lowerTags = tags.map(t => t.toLowerCase());
      filteredPage = filteredPage.filter(post => 
        lowerTags.every(tag => post.tags?.some((t: string) => t.toLowerCase() === tag))
      );
    }

    const pagePreviews = filteredPage.map(({ content, ...previewFields }) => ({
      ...previewFields,
      commentCount: previewFields.commentCount || 0, 
    }));

    return {
      ...paginatedResults,
      page: pagePreviews,
    };
  },
});

export const getFeaturedPosts = query({
  args: {},
  handler: async (ctx) => {
    let posts = await ctx.db
      .query("blogs")
      .withIndex("by_featured", (q) => q.eq("featured", true))
      .filter((q) => q.neq(q.field("isVideo"), true))
      .order("desc")
      .collect();

    if (posts.length === 0) {
      posts = await ctx.db
        .query("blogs")
        .filter((q) => q.neq(q.field("isVideo"), true))
        .order("desc")
        .take(3);
    }

    return posts.map((blog) => ({
      _id: blog._id,
      createdAt: blog.createdAt,
      username: blog.username,
      displayName: blog.displayName,
      title: blog.title,
      imageUrl: blog.imageUrl,
      totalViews: blog.totalViews,
      likes: blog.likes,
      commentCount: blog.commentCount,
    }));
  },
});

export const getFeaturedState = query({
  args: { blogId: v.id("blogs") },
  handler: async (ctx, args) => {
    const blog = await ctx.db.get(args.blogId);
    if (!blog) return null;
    return { isFeatured: blog.featured ?? false };
  },
});

export const getPaginatedPostsByUsername = query({
  args: {
    activeTags: v.optional(v.array(v.string())),
    searchTerm: v.optional(v.string()),
    sortOrder: v.optional(v.string()),
    username: v.string(),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const cleanSearchTerm = args.searchTerm?.trim();
    const sortOrder = args.sortOrder || "new";

    const tags = (args.activeTags || [])
      .filter((t) => t && t !== "all")
      .map((t) => t.trim().toLowerCase());

    if (cleanSearchTerm) {
      const searchResults = await ctx.db
        .query("blogs")
        .withSearchIndex("search_title", (q) =>
          q.search("title", cleanSearchTerm).eq("username", args.username)
        )
        .paginate(args.paginationOpts);

      if (tags.length > 0) {
        return {
          ...searchResults,
          page: searchResults.page.filter((blog) => {
            const blogTagsLower = (blog.tags || []).map((t) => t.toLowerCase());
            return tags.some((tag) => blogTagsLower.includes(tag));
          }),
        };
      }

      return searchResults;
    }

    if (tags.length > 0) {
      const primaryTag = tags[0];

      const getTagIndexName = () => {
        switch (sortOrder) {
          case "hot": return "by_tag_username_hot" as const;
          case "controversial": return "by_tag_username_controversial" as const;
          case "top": return "by_tag_username_likes" as const;
          default: return "by_tag_username_createdAt" as const;
        }
      };

      const paginatedTagEntries = await ctx.db
        .query("blogTags")
        .withIndex(getTagIndexName(), (q) => 
          q.eq("tag", primaryTag).eq("username", args.username)
        )
        .order("desc")
        .paginate(args.paginationOpts);

      const matchingBlogs = await Promise.all(
        paginatedTagEntries.page.map(async (entry) => {
          const blog = await ctx.db.get(entry.blogId);
          if (!blog) return null;

          if (tags.length > 1) {
            const blogTagsLower = (blog.tags || []).map((t) => t.toLowerCase());
            const hasAllTags = tags.every((t) => blogTagsLower.includes(t));
            if (!hasAllTags) return null;
          }

          return blog;
        })
      );

      return {
        ...paginatedTagEntries,
        page: matchingBlogs.filter((b): b is NonNullable<typeof b> => b !== null),
      };
    }

    const getBlogQuery = () => {
      switch (sortOrder) {
        case "hot":
          return ctx.db
            .query("blogs")
            .withIndex("by_username_hot", (q) => q.eq("username", args.username));
        case "controversial":
          return ctx.db
            .query("blogs")
            .withIndex("by_username_controversial", (q) => q.eq("username", args.username));
        case "top":
          return ctx.db
            .query("blogs")
            .withIndex("by_username_likes", (q) => q.eq("username", args.username));
        default:
          return ctx.db
            .query("blogs")
            .withIndex("by_username", (q) => q.eq("username", args.username));
      }
    };

    return await getBlogQuery().order("desc").paginate(args.paginationOpts);
  },
});

export const getPaginatedPostsByAuthor = query({
  args: {
    author: v.string(),
    paginationOpts: paginationOptsValidator,
    isVideo: v.optional(v.boolean()),
    readerKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    let baseQuery = ctx.db
      .query("blogs")
      .withIndex("by_author", (q) => q.eq("author", args.author))
      .order("desc");

    if (args.isVideo !== undefined) {
      if (args.isVideo === true) {
        baseQuery = baseQuery.filter((q) => q.eq(q.field("isVideo"), true));
      } else {
        baseQuery = baseQuery.filter((q) =>
          q.or(
            q.eq(q.field("isVideo"), false),
            q.eq(q.field("isVideo"), undefined)
          )
        );
      }
    }

    const paginatedBlogs = await baseQuery.paginate(args.paginationOpts);

    const projectedPage = await Promise.all(
      paginatedBlogs.page.map(async (blog) => {
        let maxScrollPercent = 0;

        if (args.readerKey) {
          const progress = await ctx.db
            .query("articleProgress")
            .withIndex("by_reader_and_blog", (q) => 
              q.eq("readerKey", args.readerKey!).eq("blogId", blog._id)
            )
            .unique();

          maxScrollPercent = progress?.maxScrollPercent ?? 0;
        }

        return {
          _id: blog._id,
          _creationTime: blog._creationTime,
          blogTitleId: blog.blogTitleId,
          imageUrl: blog.imageUrl,
          displayName: blog.displayName,
          username: blog.username,
          title: blog.title,
          subtitle: blog.subtitle,
          totalViews: blog.totalViews,
          likes: blog.likes,
          commentCount: blog.commentCount,
          readTime: blog.readTime,
          tags: blog.tags,
          isVideo: blog.isVideo,
          maxScrollPercent,
        };
      })
    );

    return {
      ...paginatedBlogs,
      page: projectedPage,
    };
  },
});

export const getPaginatedBookmarkedPostsByUser = query({
  args: {
    userId: v.string(),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const paginatedBookmarks = await ctx.db
      .query("bookmarks")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .order("desc")
      .paginate(args.paginationOpts);

    const pageWithBlogs = await Promise.all(
      paginatedBookmarks.page.map(async (bookmark) => {
        const blog = await ctx.db.get(bookmark.blogId);
        return blog;
      })
    );

    const validBlogs = pageWithBlogs.filter(
      (blog): blog is NonNullable<typeof blog> => blog !== null
    );

    return {
      ...paginatedBookmarks,
      page: validBlogs,
    };
  },
});

const getSeriesForBlog = async (ctx: QueryCtx, blogId: Id<"blogs">) => {
  const seriesItem = await ctx.db
    .query("seriesItems")
    .withIndex("by_article", (q) => q.eq("articleId", blogId))
    .first();

  if (!seriesItem) return null;

  const series = await ctx.db.get(seriesItem.seriesId);
  if (!series) return null;

  return {
    _id: series._id,
    title: series.title,
    slug: series.slug,
    description: series.description,
    coverImage: series.coverImage,
    coverImagePng: series.coverImagePng,
    authorId: series.authorId,
    isCourse: series.isCourse,
    price: series.price,
    currency: series.currency,
    order: seriesItem.order,
  };
};

export const getPaginatedPostsByType = query({
  args: {
    postType: v.optional(v.union(v.literal("team"), v.literal("community"))),
    myFeed: v.optional(v.boolean()),
    activeTags: v.optional(v.array(v.string())),
    searchTerm: v.optional(v.string()),
    sortOrder: v.optional(v.string()),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    const currentUserId = identity?.subject;

    let followedUserIds: Set<string> | null = null;
    if (args.myFeed) {
      if (!identity || !currentUserId) {
        return { page: [], isDone: true, continueCursor: "" };
      }
      
      const follows = await ctx.db
        .query("follows")
        .withIndex("by_follower", (q) => q.eq("followerId", currentUserId))
        .collect();

      followedUserIds = new Set(
        follows
          .map((f) => f.followingId)
          .filter((id) => id !== currentUserId)
      );
    }

    const mapToCardDto = async (ctx: QueryCtx, blog: any) => {
      const [videoUrl, series, progress] = await Promise.all([
        blog.videoStorageId
          ? ctx.storage.getUrl(blog.videoStorageId)
          : Promise.resolve(undefined),
        getSeriesForBlog(ctx, blog._id),
        currentUserId
          ? ctx.db
            .query("articleProgress")
            .withIndex("by_reader_and_blog", (q) => 
              q.eq("readerKey", currentUserId).eq("blogId", blog._id)
            )
            .unique()
          : Promise.resolve(null),
      ]);

      return {
        _id: blog._id,
        _creationTime: blog._creationTime,
        blogTitleId: blog.blogTitleId,
        imageUrl: blog.imageUrl,
        displayName: blog.displayName,
        username: blog.username,
        title: blog.title,
        subtitle: blog.subtitle,
        totalViews: blog.totalViews,
        likes: blog.likes,
        commentCount: blog.commentCount,
        readTime: blog.readTime,
        tags: blog.tags,
        isVideo: blog.isVideo,
        videoUrl,
        series,
        maxScrollPercent: progress?.maxScrollPercent ?? 0,
        completed: progress?.completed ?? false,
      };
    };

    const cleanSearchTerm = args.searchTerm?.trim();
    const sortOrder = args.sortOrder || "new";

    const tags = (args.activeTags || [])
      .filter((t) => t && t !== "all")
      .map((t) => t.trim().toLowerCase());

    const isFromFollowedUser = (authorId?: string) => {
      if (args.myFeed && authorId && authorId === currentUserId) {
        return false;
      }
      if (!followedUserIds) return true;
      return authorId ? followedUserIds.has(authorId) : false;
    };

    if (cleanSearchTerm) {
      const searchResults = await ctx.db
        .query("blogs")
        .withSearchIndex(
          args.postType ? "search_title_by_type" : "search_title",
          (q) => {
            const search = q.search("title", cleanSearchTerm);
            return args.postType ? search.eq("postType", args.postType!) : search;
          }
        )
        .paginate(args.paginationOpts);

      const filteredPage = searchResults.page.filter((blog) => {
        if (!isFromFollowedUser(blog.author)) return false;

        if (tags.length > 0) {
          const blogTagsLower = (blog.tags || []).map((t) => t.toLowerCase());
          return tags.every((selectedTag) => blogTagsLower.includes(selectedTag));
        }

        return true;
      });

      return {
        ...searchResults,
        page: await Promise.all(filteredPage.map((blog) => mapToCardDto(ctx, blog))),
      };
    }

    if (tags.length > 0) {
      const primaryTag = tags[0];

      const getTagIndexName = () => {
        if (args.postType) {
          switch (sortOrder) {
            case "hot": return "by_tag_type_hot" as const;
            case "controversial": return "by_tag_type_controversial" as const;
            case "top": return "by_tag_type_likes" as const;
            default: return "by_tag_type_createdAt" as const;
          }
        }
        switch (sortOrder) {
          case "hot": return "by_tag_hot" as const;
          case "controversial": return "by_tag_controversial" as const;
          case "top": return "by_tag_likes" as const;
          default: return "by_tag_and_created" as const;
        }
      };

      const tagIndexName = getTagIndexName();

      const queryRef = args.postType
        ? ctx.db.query("blogTags").withIndex(tagIndexName, (q) =>
            q.eq("tag", primaryTag).eq("postType", args.postType!)
          )
        : ctx.db.query("blogTags").withIndex(tagIndexName, (q) =>
            q.eq("tag", primaryTag)
          );

      const paginatedTagEntries = await queryRef
        .order("desc")
        .paginate(args.paginationOpts);

      const matchingBlogs = await Promise.all(
        paginatedTagEntries.page.map(async (entry) => {
          const blog = await ctx.db.get(entry.blogId);
          if (!blog) return null;

          if (!isFromFollowedUser(blog.author)) return null;

          if (tags.length > 1) {
            const blogTagsLower = (blog.tags || []).map((t) => t.toLowerCase());
            const hasAllTags = tags.every((t) => blogTagsLower.includes(t));
            if (!hasAllTags) return null;
          }

          return blog;
        })
      );

      const validBlogs = matchingBlogs.filter((b): b is NonNullable<typeof b> => b !== null);

      return {
        ...paginatedTagEntries,
        page: await Promise.all(validBlogs.map((blog) => mapToCardDto(ctx, blog))),
      };
    }

    const buildQuery = () => {
      if (args.postType) {
        switch (sortOrder) {
          case "hot":
            return ctx.db.query("blogs").withIndex("by_type_hot", (q) =>
              q.eq("postType", args.postType!)
            );
          case "top":
            return ctx.db.query("blogs").withIndex("by_type_likes", (q) =>
              q.eq("postType", args.postType!)
            );
          default:
            return ctx.db.query("blogs").withIndex("by_type", (q) =>
              q.eq("postType", args.postType!)
            );
        }
      }

      switch (sortOrder) {
        case "hot":
          return ctx.db.query("blogs").withIndex("by_hot");
        case "top":
          return ctx.db.query("blogs").withIndex("by_likes");
        default:
          return ctx.db.query("blogs").withIndex("by_createdAt");
      }
    };

    const paginatedBlogs = await buildQuery()
      .order("desc")
      .paginate(args.paginationOpts);

    const filteredBlogs = paginatedBlogs.page.filter((blog) =>
      isFromFollowedUser(blog.author)
    );

    return {
      ...paginatedBlogs,
      page: await Promise.all(filteredBlogs.map((blog) => mapToCardDto(ctx, blog))),
    };
  },
});

export const getPostsByAuthor = query({
  args: {
    author: v.string(),
    excludeId: v.optional(v.id("blogs")),
    includeContent: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const blogs = await ctx.db
      .query("blogs")
      .withIndex("by_createdAt") 
      .order("desc")
      .collect();

    const targetAuthor = args.author.toLowerCase();

    const matched = blogs
      .filter(
        (b) =>
          b.author.toLowerCase() === targetAuthor &&
          b._id !== args.excludeId
      )
      .slice(0, 9);

    if (args.includeContent) {
      return matched;
    }

    return matched.map(({ content, ...previewFields }) => previewFields);
  },
});

export const getTrendingPosts = query({
  args: {},
  handler: async (ctx) => {
    const STEP_DAYS = 7;
    const MAX_DAYS = 30;

    let currentDays = STEP_DAYS;
    let recentViews: Array<{ blogId: string; viewedAt: number }> = [];

    while (recentViews.length === 0 && currentDays <= MAX_DAYS) {
      const timeCutoff = Date.now() - currentDays * ONE_DAY_MS;

      recentViews = await ctx.db
        .query("viewLogs")
        .withIndex("by_viewedAt", (q) => q.gte("viewedAt", timeCutoff))
        .take(10);

      if (recentViews.length === 0) {
        currentDays += STEP_DAYS;
      }
    }

    if (recentViews.length === 0) {
      return [];
    }

    const viewCounts: Record<string, number> = {};
    recentViews.forEach((log) => {
      viewCounts[log.blogId] = (viewCounts[log.blogId] || 0) + 1;
    });

    const topTrendingIds = Object.keys(viewCounts)
      .sort((a, b) => viewCounts[b] - viewCounts[a])
      .slice(0, 5);

    const trendingBlogs = await Promise.all(
      topTrendingIds.map(async (id) => {
        const blog = await ctx.db.get(id as Id<"blogs">);
        
        if (!blog || blog.isVideo) return null;

        return {
          _id: blog._id,
          title: blog.title,
          imageUrl: blog.imageUrl,
          totalViews: blog.totalViews,
          likes: blog.likes,
          commentCount: blog.commentCount,
          recentViews: viewCounts[id],
          windowDaysUsed: currentDays,
        };
      })
    );

    return trendingBlogs.filter(
      (blog): blog is NonNullable<typeof blog> => blog !== null
    );
  },
});

export const getBlogReactions = query({
  args: { blogId: v.id("blogs") },
  handler: async (ctx, args) => {
    const blog = await ctx.db.get(args.blogId);
    if (!blog) return null;

    return {
      heartCount: blog.heartCount,
      insightfulCount: blog.insightfulCount,
      mindblownCount: blog.mindblownCount,
      fireCount: blog.fireCount,
      thinkingCount: blog.thinkingCount,
    };
  },
});

export const getBlogById = query({
  args: { blogId: v.id("blogs") },
  handler: async (ctx, args) => {
    const blog = await ctx.db.get(args.blogId);
    if (!blog) return null;

    const resolvedImageUrl = blog.storageId !== undefined
      ? await ctx.storage.getUrl(blog.storageId)
      : null;

    return {
      ...blog,
      imageUrl: resolvedImageUrl ?? "/noImage.png",
    };
  }
});

export const getBlogAccessState = query({
  args: { blogId: v.id("blogs") },
  handler: async (ctx, args) => {
    const blog = await ctx.db.get(args.blogId);
    if (!blog) {
      return { userCanAccessBlog: false, isPartOfPaidCourse: false };
    }

    const linkedSeriesItems = await ctx.db
      .query("seriesItems")
      .withIndex("by_article", (q) => q.eq("articleId", blog._id))
      .collect();

    if (linkedSeriesItems.length === 0) {
      return { userCanAccessBlog: true, isPartOfPaidCourse: false };
    }

    const seriesDocs = (
      await Promise.all(linkedSeriesItems.map((item) => ctx.db.get(item.seriesId)))
    ).filter((s): s is NonNullable<typeof s> => s !== null);

    const paidCourses = seriesDocs.filter(
      (s) => s.isCourse === true && (s.price ?? 0) > 0
    );

    if (paidCourses.length === 0) {
      return { userCanAccessBlog: true, isPartOfPaidCourse: false };
    }

    const identity = await ctx.auth.getUserIdentity();
    const authUserId = identity?.subject ?? null;

    if (!authUserId) {
      return { userCanAccessBlog: false, isPartOfPaidCourse: true };
    }

    const checks = await Promise.all(
      paidCourses.map(async (course) => {
        if (course.authorId === authUserId) return true;

        const purchase = await ctx.db
          .query("purchases")
          .withIndex("by_user_and_series", (q) =>
            q.eq("userId", authUserId).eq("seriesId", course._id)
          )
          .first();

        return Boolean(purchase);
      })
    );

    return {
      userCanAccessBlog: checks.some(Boolean),
      isPartOfPaidCourse: true,
    };
  },
});

export const getBlogWithAuthorPosts = query({
  args: { blogTitleId: v.string() },
  handler: async (ctx, args) => {
    let blog = await ctx.db
      .query("blogs")
      .withIndex("by_blogTitleId", (q) => q.eq("blogTitleId", args.blogTitleId))
      .first();

    if (!blog) return null;

    const identity = await ctx.auth.getUserIdentity();
    const profileUserId = identity ? (identity.subject as Id<"profiles">) : null;

    const [
      authorProfile,
      rawAuthorPosts,
      vote,
      userReactionsList,
      featured,
      bookmark,
      linkedSeriesItems,
    ] = await Promise.all([
      ctx.db
        .query("profiles")
        .withIndex("by_username", (q) => q.eq("username", blog.username))
        .first(),

      ctx.db
        .query("blogs")
        .withIndex("by_username", (q) => q.eq("username", blog.username))
        .order("desc")
        .take(6),

      profileUserId
        ? ctx.db
            .query("blogVotes")
            .withIndex("by_user_and_blog", (q) =>
              q.eq("userId", profileUserId).eq("blogId", blog._id)
            )
            .unique()
        : Promise.resolve(null),

      profileUserId
        ? ctx.db
            .query("blogReactions")
            .withIndex("by_user_blog_and_type", (q) =>
              q.eq("userId", profileUserId).eq("blogId", blog._id)
            )
            .collect()
        : Promise.resolve([]),

      profileUserId
        ? ctx.db
            .query("featuredBlogs")
            .withIndex("by_user_and_blog", (q) =>
              q.eq("userId", profileUserId).eq("blogId", blog._id)
            )
            .unique()
        : Promise.resolve(null),

      profileUserId
        ? ctx.db
            .query("bookmarks")
            .withIndex("by_user_and_blog", (q) =>
              q.eq("userId", profileUserId).eq("blogId", blog._id)
            )
            .unique()
        : Promise.resolve(null),

      ctx.db
        .query("seriesItems")
        .withIndex("by_article", (q) => q.eq("articleId", blog._id))
        .collect(),
    ]);

    const seriesWithCounts = (
      await Promise.all(
        linkedSeriesItems.map(async (item) => {
          const [seriesDoc, allItemsInSeries] = await Promise.all([
            ctx.db.get(item.seriesId),
            ctx.db
              .query("seriesItems")
              .withIndex("by_series_and_order", (q) => q.eq("seriesId", item.seriesId))
              .collect(),
          ]);

          if (!seriesDoc) return null;

          let coverImageUrl: string | null = null;
          if (seriesDoc.coverImage) {
            if (
              seriesDoc.coverImage.startsWith("http") ||
              seriesDoc.coverImage.startsWith("/")
            ) {
              coverImageUrl = seriesDoc.coverImage;
            } else {
              try {
                coverImageUrl = await ctx.storage.getUrl(
                  seriesDoc.coverImage as Id<"_storage">
                );
              } catch {
                coverImageUrl = null;
              }
            }
          }

          return {
            ...seriesDoc,
            coverImageUrl,
            articleCount: allItemsInSeries.length,
          };
        })
      )
    ).filter((s): s is NonNullable<typeof s> => s !== null);

    const primarySeries = seriesWithCounts[0] ?? null;

    const filteredAuthorPosts = rawAuthorPosts
      .filter((post) => post._id !== blog._id)
      .slice(0, 5);

    const [
      blogImageUrl,
      resolvedVideoUrl,
      profilePicUrl,
      authorPostsWithImages,
    ] = await Promise.all([
      blog.storageId ? ctx.storage.getUrl(blog.storageId) : Promise.resolve(null),
      blog.videoStorageId ? ctx.storage.getUrl(blog.videoStorageId) : Promise.resolve(null),
      authorProfile?.profilePic ? ctx.storage.getUrl(authorProfile.profilePic) : Promise.resolve(null),
      Promise.all(
        filteredAuthorPosts.map(async (post) => {
          const resolvedUrl = post.storageId ? await ctx.storage.getUrl(post.storageId) : null;
          return {
            _id: post._id,
            blogTitleId: post.blogTitleId,
            title: post.title,
            subtitle: post.subtitle,
            imageUrl: resolvedUrl ?? "/noImage.png",
            createdAt: post.createdAt,
            totalViews: post.totalViews,
            likes: post.likes,
            commentCount: post.commentCount,
            readTime: post.readTime,
            tags: post.tags,
          };
        })
      ),
    ]);

    return {
      blog: {
        ...blog,
        imageUrl: blogImageUrl ?? "/noImage.png",
        videoUrl: resolvedVideoUrl ?? blog.videoUrl ?? undefined,
        profilePicUrl,
        themeName: authorProfile?.themeName ?? null,
        avatarVariant: authorProfile?.avatarVariant ?? 0,
      },
      series: primarySeries,
      seriesCoverImageUrl: primarySeries?.coverImageUrl ?? null,
      seriesArticleCount: primarySeries?.articleCount ?? 0,
      seriesList: seriesWithCounts,
      authorPosts: authorPostsWithImages,
      interactionState: {
        voteState: {
          hasVoted: !!vote,
          likes: blog.likes,
        },
        reactionState: {
          userReactions: userReactionsList.map((r) => r.type),
          counts: {
            heart: blog.heartCount ?? 0,
            insightful: blog.insightfulCount ?? 0,
            mindblown: blog.mindblownCount ?? 0,
            fire: blog.fireCount ?? 0,
            thinking: blog.thinkingCount ?? 0,
          },
        },
        displayComments: blog.commentCount ?? 0,
        featuredState: {
          isFeatured: !!featured,
        },
        bookmarkState: {
          isBookmarked: !!bookmark,
        },
      },
    };
  },
});

const REACTION_FIELD_MAP = {
  heart: "heartCount",
  insightful: "insightfulCount",
  mindblown: "mindblownCount",
  fire: "fireCount",
  thinking: "thinkingCount",
} as const;

export const toggleBlogReaction = mutation({
  args: {
    blogId: v.id("blogs"),
    reactionType: v.union(
      v.literal("heart"),
      v.literal("insightful"),
      v.literal("mindblown"),
      v.literal("fire"),
      v.literal("thinking"),
    ),
  },
  handler: async (ctx, args) => {
    const { identity, profile } = await requireActiveUser(ctx);

    const userId = identity.subject as Id<"profiles">;

    const blog = await ctx.db.get(args.blogId);
    if (!blog) return null;

    const existingReaction = await ctx.db
      .query("blogReactions")
      .withIndex("by_user_blog_and_type", (q) =>
        q
          .eq("userId", userId)
          .eq("blogId", args.blogId)
          .eq("type", args.reactionType)
      )
      .unique();

    const targetField = REACTION_FIELD_MAP[args.reactionType];
    let countChange = 0;

    if (existingReaction) {
      await ctx.db.delete(existingReaction._id);
      countChange = -1;
    } else {
      await ctx.db.insert("blogReactions", {
        userId,
        blogId: args.blogId,
        type: args.reactionType,
      });
      countChange = 1;
    }

    const currentCount = blog[targetField] ?? 0;
    const newCount = Math.max(0, currentCount + countChange);

    const getCount = (type: keyof typeof REACTION_FIELD_MAP) => {
      const field = REACTION_FIELD_MAP[type];
      return type === args.reactionType ? newCount : (blog[field] ?? 0);
    };

    const totalReactions = 
      getCount("heart") + 
      getCount("insightful") + 
      getCount("mindblown") +
      getCount("fire") +
      getCount("thinking");

    const { hotScore, controversialScore } = calculateScores(
      blog._creationTime,
      totalReactions,
      blog.commentCount ?? 0,
    );

    await ctx.db.patch(args.blogId, {
      [targetField]: newCount,
      hotScore,
      controversialScore,
    });

    if (countChange !== 0) {
      const authorProfile = await ctx.db
        .query("profiles")
        .withIndex("by_userId", (q) => q.eq("userId", blog.author))
        .unique();

      if (authorProfile) {
        const currentLikes = authorProfile.totalLikes ?? 0;
        await ctx.db.patch(authorProfile._id, {
          totalLikes: Math.max(0, currentLikes + countChange),
        });
      }
    }
  },
});

export const getBookmarkedState = query({
  args: { blogId: v.id("blogs") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return { isBookmarked: false };
    }

    const userId = identity.subject;

    const existing = await ctx.db
      .query("bookmarks")
      .withIndex("by_user_and_blog", (q) =>
        q.eq("userId", userId).eq("blogId", args.blogId)
      )
      .unique();

    return { isBookmarked: !!existing };
  },
});

export const toggleBookmark = mutation({
  args: { blogId: v.id("blogs") },
  handler: async (ctx, args) => {
    const { identity, profile } = await requireActiveUser(ctx);

    const userId = identity.subject; 

    const existing = await ctx.db
      .query("bookmarks")
      .withIndex("by_user_and_blog", (q) =>
        q.eq("userId", userId).eq("blogId", args.blogId)
      )
      .unique();

    if (existing) {
      await ctx.db.delete(existing._id);
      return false;
    } else {
      await ctx.db.insert("bookmarks", {
        userId,
        blogId: args.blogId,
      });
      return true;
    }
  },
});

export const getUserBookmarkIds = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return [];
    }

    const bookmarks = await ctx.db
      .query("bookmarks")
      .withIndex("by_user", (q) => q.eq("userId", identity.subject))
      .collect();

    return bookmarks.map((bookmark) => bookmark.blogId);
  },
});

export const getSearchSuggestions = query({
  args: {
    searchTerm: v.string(),
    postType: v.optional(v.union(v.literal("team"), v.literal("community"))),
  },
  handler: async (ctx, args) => {
    const cleanSearchTerm = args.searchTerm.trim();
    if (!cleanSearchTerm) return [];

    const results = await ctx.db
      .query("blogs")
      .withSearchIndex(
        args.postType ? "search_title_by_type" : "search_title",
        (q) => {
          const search = q.search("title", cleanSearchTerm);
          return args.postType ? search.eq("postType", args.postType) : search;
        }
      )
      .take(8);

    return results.map((blog) => ({
      _id: blog._id,
      title: blog.title,
    }));
  },
});

async function claimMarkdownImages(ctx: any, content: string) {
  const unclaimedRecords = await ctx.db
    .query("uploadedPostImage")
    .withIndex("by_claimed", (q: any) => q.eq("isClaimed", false))
    .collect();

  for (const record of unclaimedRecords) {
    if (content.includes(record.fullUrl)) {
      await ctx.db.patch(record._id, { isClaimed: true });
      console.log(`Successfully claimed image: ${record.fullUrl}`);
    }
  }
}

export const getStorageUrl = query({
  args: {
    storageId: v.union(v.string(), v.null()),
  },
  handler: async (ctx, args) => {
    if (!args.storageId) {
      return null;
    }

    const url = await ctx.storage.getUrl(args.storageId);
    return url;
  },
});

function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[\s\_]+/g, "-") 
    .replace(/[^\w\-]+/g, "")
    .replace(/\-\-+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "");
}

export const getSitemapBlogs = query({
  args: {},
  handler: async (ctx) => {
    const blogs = await ctx.db
      .query("blogs")
      .withIndex("by_createdAt")
      .order("desc")
      .collect();

    return blogs.map((blog) => ({
      slug: blog.blogTitleId ?? blog._id,
      updatedAt: blog.createdAt,
    }));
  },
});

export const getSitemapUsernames = query({
  args: {},
  handler: async (ctx) => {
    const blogs = await ctx.db.query("blogs").collect();
    const usernames = Array.from(new Set(blogs.map((b) => b.username)));

    return usernames;
  },
});

export const regenerateAudio = mutation({
  args: {
    blogId: v.id("blogs"),
  },
  handler: async (ctx, args) => {
    const blog = await ctx.db.get(args.blogId);

    if (!blog) {
      throw new Error(`Blog with ID ${args.blogId} not found.`);
    }

    await ctx.scheduler.runAfter(0, internal.tts.generateAudio, {
      blogId: args.blogId,
      content: blog.content || "",
      title: blog.title,
      author: blog.displayName ?? blog.username,
      subtitle: blog.subtitle,
    });

    return { success: true, message: "Audio regeneration scheduled successfully." };
  },
});