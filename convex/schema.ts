import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const schema = defineSchema({
  blogs: defineTable({
    blogTitleId: v.string(),
    storageId: v.string(),
    storageIdPng: v.optional(v.string()),
    author: v.string(),
    authorProfileId: v.optional(v.id("profiles")),
    title: v.string(),
    subtitle: v.string(),
    imageUrl: v.string(),
    imageUrlPng: v.optional(v.string()),
    audioStorageId: v.optional(v.string()),
    chapters: v.optional(
      v.array(
        v.object({
          id: v.optional(v.string()),
          title: v.string(),
          startTime: v.number(),
        })
      )
    ),
    audioUrl: v.optional(v.string()),
    content: v.optional(v.string()),
    displayName: v.optional(v.string()),
    username: v.string(),
    authorAvatarUrl: v.optional(v.string()),
    tags: v.array(v.string()), 
    createdAt: v.number(),
    totalViews: v.number(),
    likes: v.number(),
    featured: v.boolean(),
    commentCount: v.number(),
    
    isPopular: v.boolean(),
    isTrending: v.boolean(),

    heartCount: v.number(),
    insightfulCount: v.number(),
    mindblownCount: v.number(),
    fireCount: v.number(),
    thinkingCount: v.number(),

    hotScore: v.number(),
    controversialScore: v.number(), 
    readTime: v.optional(v.number()),
    postType: v.union(v.literal("community"), v.literal("team")),

    updatedAt: v.optional(v.number()),

    isVideo: v.optional(v.boolean()),
    videoStorageId: v.optional(v.string()),
    videoUrl: v.optional(v.string()),
  })
    .index("by_popular_createdAt", ["isPopular", "createdAt"])
    .index("by_popular_likes", ["isPopular", "likes"])
    .index("by_popular_hot", ["isPopular", "hotScore"])
    .index("by_type_popular_createdAt", ["postType", "isPopular", "createdAt"])
    .index("by_type_popular_likes", ["postType", "isPopular", "likes"])

    .index("by_createdAt", ["createdAt"])
    .index("by_totalViews", ["totalViews"])
    .index("by_likes", ["likes"])
    .index("by_hot", ["hotScore"])
    .index("by_controversial", ["controversialScore"])
    .index("by_featured", ["featured"])
    .index("by_author", ["author"])

    .index("by_username", ["username"])
    .index("by_username_hot", ["username", "hotScore"])
    .index("by_username_controversial", ["username", "controversialScore"])
    .index("by_username_likes", ["username", "likes"])

    .index("by_type", ["postType"])
    .index("by_type_hot", ["postType", "hotScore"])
    .index("by_type_controversial", ["postType", "controversialScore"])
    .index("by_type_likes", ["postType", "likes"])

    .index("by_author_createdAt", ["author", "createdAt"])

    .index("by_blogTitleId", ["blogTitleId"])

    .searchIndex("search_title", { searchField: "title", filterFields: ["username"] })
    .searchIndex("search_title_by_type", { searchField: "title", filterFields: ["postType"] }),

  blogTags: defineTable({
    blogId: v.id("blogs"),
    username: v.string(),
    tag: v.string(),
    createdAt: v.number(),
    likes: v.number(),
    hotScore: v.number(),
    controversialScore: v.number(),
    postType: v.union(v.literal("community"), v.literal("team")),
  })
    .index("by_tag_type_createdAt", ["tag", "postType", "createdAt"])
    .index("by_tag_type_hot", ["tag", "postType", "hotScore"])
    .index("by_tag_type_controversial", ["tag", "postType", "controversialScore"])
    .index("by_tag_type_likes", ["tag", "postType", "likes"])

    .index("by_tag", ["tag"])
    .index("by_tag_and_created", ["tag", "createdAt"])
    .index("by_tag_hot", ["tag", "hotScore"])
    .index("by_tag_controversial", ["tag", "controversialScore"])
    .index("by_tag_likes", ["tag", "likes"])

    .index("by_blogId", ["blogId"])
    .index("by_tag_username", ["tag", "username"])

    .index("by_tag_username_createdAt", ["tag", "username", "createdAt"])
    .index("by_tag_username_hot", ["tag", "username", "hotScore"])
    .index("by_tag_username_controversial", ["tag", "username", "controversialScore"])
    .index("by_tag_username_likes", ["tag", "username", "likes"]),
  
  viewLogs: defineTable({
    blogId: v.string(),
    viewedAt: v.number(),
  })
    .index("by_viewedAt", ["viewedAt"])
    .index("by_blog", ["blogId"]),

  subscribers: defineTable({
    email: v.string(),
    subscribedAt: v.number(),
  })
    .index("by_email", ["email"]),

  contactMessages: defineTable({
    email: v.string(),
    subject: v.string(),
    message: v.string(),
  }),

  profileSettings: defineTable({
    userId: v.string(),
    emailNotifications: v.boolean(),
  })
    .index("by_user", ["userId"]),

  comments: defineTable({
    blogId: v.string(),
    authorId: v.string(),
    displayName: v.optional(v.string()),
    username: v.string(),
    blogTitle: v.string(),
    likes: v.number(),
    body: v.string(),
    hotScore: v.number(),
    controversialScore: v.number(),
  })
    .index("by_blog", ["blogId"])
    .index("by_authorId", ["authorId"])
    .index("by_username", ["username"])
    .index("by_username_likes", ["username", "likes"])
    .index("by_username_hot", ["username", "hotScore"])
    .index("by_username_controversial", ["username", "controversialScore"])
    .searchIndex("search_body", {
    searchField: "body",
    filterFields: ["username"],
  }),

  profiles: defineTable({
    userId: v.string(),
    username: v.string(),
    displayName: v.optional(v.string()),
    profilePic: v.optional(v.id("_storage")),

    defaultProfilePic: v.optional(v.id("_storage")),

    themeName: v.optional(v.string()),
    avatarVariant: v.optional(v.number()),

    location: v.optional(v.string()),
    locationCountryCode: v.optional(v.string()),
    bio: v.optional(v.string()),
    education: v.optional(v.array(
        v.object({
          degree: v.string(),
          subject: v.string(),
          institution: v.string(),
        })
      )),
    skills: v.optional(v.array(v.string())),
    socials: v.optional(v.array(
      v.object({
        platform: v.string(),
        url: v.string(),
        isPrimary: v.boolean(),
      })
    )),

    // Denormalised for performance
    totalLikes: v.number(),
    followerCount: v.number(),
    followingCount: v.number(),

    lastCheckedNotificationsAt: v.optional(v.number()),
    lastReadNotificationsAt: v.optional(v.number()),

    isModerator: v.optional(v.boolean()),

    isBanned: v.optional(v.boolean()),
    banReason: v.optional(v.string()),
    banViolations: v.optional(v.array(v.string())),
    bannedAt: v.optional(v.number()),
    bannedUntil: v.optional(v.union(v.number(), v.null())),

    stripeAccountId: v.optional(v.string()),          
    stripeChargesEnabled: v.optional(v.boolean()),  
    stripePayoutsEnabled: v.optional(v.boolean()),   
    stripeDetailsSubmitted: v.optional(v.boolean()),

  })
    .index("by_userId", ["userId"])
    .index("by_username", ["username"])
    .index("by_stripeAccountId", ["stripeAccountId"]),

  series: defineTable({
    title: v.string(),
    slug: v.string(),
    description: v.string(),
    coverImage: v.string(),
    coverImagePng: v.optional(v.string()),
    authorId: v.string(),
    isCourse: v.boolean(),
    price: v.number(),
    currency: v.string(),
  })
    .index("by_authorId", ["authorId"])
    .index("by_slug", ["slug"])
    .index("by_author_and_slug", ["authorId", "slug"]),

  seriesItems: defineTable({
    seriesId: v.id("series"),
    itemType: v.optional(v.union(v.literal("article"), v.literal("quiz"))),
    articleId: v.optional(v.id("blogs")),
    quizId: v.optional(v.id("quizzes")),
    order: v.number(),
  })
    .index("by_series_and_order", ["seriesId", "order"])
    .index("by_article", ["articleId"])
    .index("by_quiz", ["quizId"]),

  quizzes: defineTable({
    seriesId: v.id("series"),
    title: v.string(),
    slug: v.optional(v.string()),
    description: v.string(),
    authorId: v.string(),
    order: v.optional(v.number()),
    quizCompletionTime: v.optional(v.number()),
  })
  .index("by_slug", ["slug"])
  .index("by_series", ["seriesId"])
  .index("by_authorId", ["authorId"]),

  quizQuestions: defineTable({
    quizId: v.id("quizzes"),
    prompt: v.string(),
    type: v.union(
      v.literal("multiple_choice"),
      v.literal("true_false"),
    ),
    options: v.array(v.string()),
    correctOptionIndex: v.number(),
    explanation: v.optional(v.string()),
    points: v.optional(v.number()),
    order: v.number(),
  }) 
    .index("by_quiz_and_order", ["quizId", "order"]),

  quizAttempts: defineTable({
    quizId: v.id("quizzes"),
    seriesId: v.optional(v.id("series")),
    userId: v.string(),
    attemptNumber: v.number(),
    answers: v.array(
      v.object({
        questionId: v.id("quizQuestions"),
        selectedOptionIndex: v.number(),
        isCorrect: v.boolean(),
        pointsEarned: v.number(),
      })
    ),
    score: v.number(),
    maxScore: v.number(),
    percentage: v.number(),
    submittedAt: v.number(),
  })
    .index("by_user_and_quiz", ["userId", "quizId"])
    .index("by_quiz", ["quizId"])
    .index("by_user", ["userId"]),

  commentVotes: defineTable({
    userId: v.string(),
    commentId: v.id("comments"),
  })
    .index("by_user_and_comment", ["userId", "commentId"])
    .index("by_comment", ["commentId"]),

  blogVotes: defineTable({
    userId: v.string(),
    blogId: v.string(),
  })
    .index("by_user_and_blog", ["userId", "blogId"])
    .index("by_blog", ["blogId"]),

  blogReactions: defineTable({
    userId: v.string(),
    blogId: v.id("blogs"),
    type: v.string(), 
  })
    .index("by_blog", ["blogId"])
    .index("by_user_blog_and_type", ["userId", "blogId", "type"]),

  featuredBlogs: defineTable({
    userId: v.string(),
    blogId: v.string(),
  })
    .index("by_user_and_blog", ["userId", "blogId"])
    .index("by_blog", ["blogId"]),

  uploadedAvatar: defineTable({
    storageId: v.id("_storage"),
  })
  .index("by_storageId", ["storageId"]),

  uploadedPostImage: defineTable({
    storageId: v.id("_storage"),
    fullUrl: v.string(),
    isClaimed: v.boolean(),
    postId: v.optional(v.id("posts")),
  })
    .index("by_claimed", ["isClaimed"])
    .index("by_fullUrl", ["fullUrl"])
    .index("by_storageId", ["storageId"]),

  follows: defineTable({
    followerId: v.string(),
    followingId: v.string(),
    isBell: v.boolean(),
  })
    .index("by_follower_and_isBell", ["followerId", "isBell"])
    .index("by_follower_and_following", ["followerId", "followingId"])
    .index("by_following", ["followingId"])
    .index("by_follower", ["followerId"]),

  bookmarks: defineTable({
    userId: v.string(),
    blogId: v.id("blogs"),
  })
    .index("by_user_and_blog", ["userId", "blogId"])
    .index("by_blog", ["blogId"])
    .index("by_user", ["userId"]),

  drafts: defineTable({
    userId: v.string(),
    title: v.string(),
    subtitle: v.string(),
    content: v.string(),
    tags: v.array(v.string()),
    storageId: v.string(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"]),

  conversations: defineTable({
    participantIds: v.array(v.string()), 
    lastMessageId: v.optional(v.id("messages")),
    lastMessageContent: v.optional(v.string()),
    lastMessageSenderId: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_updatedAt", ["updatedAt"])
    .index("by_participant", ["participantIds"]),

  conversationMembers: defineTable({
    conversationId: v.id("conversations"),
    userId: v.string(),
    isDeleted: v.boolean(),
    clearedAt: v.optional(v.number()), 
  })
    .index("by_user", ["userId"])
    .index("by_user_active", ["userId", "isDeleted"])
    .index("by_conversation", ["conversationId"])
    .index("by_conversation_user", ["conversationId", "userId"]),

  messages: defineTable({
    conversationId: v.id("conversations"),
    senderId: v.string(),
    recipientId: v.string(),
    content: v.string(),
    mediaUrl: v.optional(v.union(v.string(), v.id("_storage"))),
    mediaType: v.optional(v.union(v.literal("image"), v.literal("file"))),
    readBy: v.array(v.string()), 
  })
    .index("by_recipient", ["recipientId"])
    .index("by_conversation", ["conversationId"]),

  purchases: defineTable({
    userId: v.string(),          
    seriesId: v.id("series"),    
    authorId: v.string(),        
    amountPaid: v.number(),      
    currency: v.string(),
    stripeSessionId: v.string(),
    status: v.union(v.literal("pending"), v.literal("completed")),
  })
    .index("by_user_and_series", ["userId", "seriesId"])
    .index("by_stripeSessionId", ["stripeSessionId"]),

  articleProgress: defineTable({
    readerKey: v.string(),
    userId: v.optional(v.string()),
    blogId: v.id("blogs"),

    maxScrollPercent: v.number(),
    currentScrollPercent: v.number(),
    activeSeconds: v.number(),
    completed: v.boolean(),
    completedAt: v.optional(v.number()),
    lastSeenAt: v.number(),
  })
    .index("by_reader_and_blog", ["readerKey", "blogId"])
    .index("by_blog", ["blogId"]),
});

export default schema;