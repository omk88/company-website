"use client";

import { api } from "@/convex/_generated/api";
import { useConvexAuth, usePaginatedQuery } from "convex/react";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { BlogCard } from "./BlogCard";
import SeriesCard from "@/app/(shared-layout)/[username]/_components/SeriesCard";
import VideoPlayer from "@/components/web/VideoPlayer";
import { BlogCardSkeleton } from "./LoadingSkeletons/BlogCardSkeleton";
import { EmptyState } from "./EmptyState";
import { FileSearchCorner } from "lucide-react";
import { FunctionReturnType } from "convex/server";
import { Doc } from "@/convex/_generated/dataModel";

type PaginatedBlogsResult = FunctionReturnType<typeof api.blogs.getPaginatedPostsByType>;
type BlogPost = PaginatedBlogsResult["page"][number];

interface BlogFeedProps {
  postType?: "community" | "team" | "courses";
  myFeed?: boolean;
  searchTerm: string;
  activeTags: string[];
  sortOrder: string;
  isActive: boolean;
  isInitialFeed?: boolean;
  preloadedData?: any;
}

interface StandardBlogFeedProps extends Omit<BlogFeedProps, "postType"> {
  postType?: "community" | "team";
}

export function subscribeToMobileBreakpoint(callback: () => void) {
  const mediaQuery = window.matchMedia("(max-width: 767px)");
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
}

export function getMobileSnapshot() {
  return window.matchMedia("(max-width: 767px)").matches;
}

export function getServerSnapshot() {
  return false;
}

export function BlogFeed(props: BlogFeedProps) {
  if (props.postType === "courses") {
    return <CoursesFeed {...props} />;
  }
  return <StandardBlogFeed {...(props as StandardBlogFeedProps)} />;
}

function StandardBlogFeed({
  postType,
  myFeed,
  searchTerm,
  activeTags,
  sortOrder,
  isActive,
  preloadedData,
  isInitialFeed,
}: StandardBlogFeedProps) {

  const isMobile = useSyncExternalStore(
    subscribeToMobileBreakpoint,
    getMobileSnapshot,
    getServerSnapshot
  );

  const { isLoading: isAuthLoading, isAuthenticated } = useConvexAuth();
  const knownProgressRef = useRef(new Map<string, number>());

  const trimmedSearch = searchTerm.trim();

  const { results, status, loadMore } = usePaginatedQuery(
    api.blogs.getPaginatedPostsByType,
    {
      postType,
      myFeed,
      searchTerm: trimmedSearch || undefined,
      activeTags: activeTags.length > 0 ? activeTags : undefined,
      sortOrder,
    },
    { initialNumItems: 6 }
  );

  const hasActiveFilters =
    trimmedSearch.length > 0 ||
    activeTags.length > 0 ||
    sortOrder !== "new";

  const canUsePreloadedData =
    Boolean(isInitialFeed) &&
    Boolean(preloadedData) &&
    !hasActiveFilters &&
    !myFeed;

  const preloadedItems: BlogPost[] = Array.isArray(preloadedData)
    ? preloadedData
    : preloadedData?.page ?? [];

  const preloadedProgressById = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of preloadedItems) {
      if ((item.maxScrollPercent ?? 0) > 0) {
        map.set(item._id, item.maxScrollPercent ?? 0);
      }
    }
    return map;
  }, [preloadedItems]);

  for (const [id, percent] of preloadedProgressById.entries()) {
    if (!knownProgressRef.current.has(id)) {
      knownProgressRef.current.set(id, percent);
    }
  }

  const isSettled = status === "CanLoadMore" || status === "Exhausted";

  const rawDisplayResults: BlogPost[] =
    results.length > 0
      ? results
      : canUsePreloadedData && !isSettled
      ? preloadedItems
      : results;

  const displayResults: BlogPost[] = rawDisplayResults.map((blog) => {
    const incoming = blog.maxScrollPercent ?? 0;

    if (!isAuthLoading && !isAuthenticated) {
      knownProgressRef.current.delete(blog._id);
      return incoming === 0 ? blog : { ...blog, maxScrollPercent: 0 };
    }

    if (incoming > 0) {
      knownProgressRef.current.set(blog._id, incoming);
      return blog;
    }

    const fallbackProgress = 
      knownProgressRef.current.get(blog._id) ??
      preloadedProgressById.get(blog._id) ??
      0;

    if (isAuthLoading && fallbackProgress > 0) {
      return {
        ...blog,
        maxScrollPercent: fallbackProgress,
      };
    }

    return blog;
  });

  const isLoadingInitial = !isSettled && displayResults.length === 0;
  const isActuallyEmpty = isSettled && displayResults.length === 0;

  const loadMoreRef = useRef<HTMLDivElement>(null);
  const isDone = status === "Exhausted";
  const isLoadingMore = status === "LoadingMore";

  useEffect(() => {
    if (!isActive || isDone || isLoadingMore || !isSettled) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && status === "CanLoadMore") {
          loadMore(6);
        }
      },
      { rootMargin: "600px" }
    );

    if (loadMoreRef.current) observer.observe(loadMoreRef.current);
    return () => observer.disconnect();
  }, [isActive, isDone, isLoadingMore, isSettled, status, loadMore]);

  return (
    <div className="flex flex-col flex-1 h-full min-h-0 w-full">
      {isLoadingInitial ? (
        <ul className="flex flex-col gap-2">
          {[1, 2, 3].map((i) => (
            <li key={i}>
              <BlogCardSkeleton />
            </li>
          ))}
        </ul>
      ) : isActuallyEmpty ? (
        <div className="flex flex-col flex-1 h-full min-h-0">
          <EmptyState icon={FileSearchCorner} size="lg" />
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {displayResults.map((blog: BlogPost) => (
              <li key={blog._id}>
                {blog.isVideo && blog.videoUrl ? (
                  <div className="flex flex-col items-center w-full">
                    <VideoPlayer blog={blog} />
                  </div>
                ) : (
                  <BlogCard
                    id={blog._id}
                    blogTitleId={blog.blogTitleId}
                    imageUrl={blog.imageUrl}
                    displayName={blog.displayName}
                    username={blog.username}
                    title={blog.title}
                    subtitle={blog.subtitle}
                    totalViews={blog.totalViews}
                    likes={blog.likes}
                    commentCount={blog.commentCount}
                    date={blog._creationTime}
                    readTime={blog.readTime}
                    tags={blog.tags}
                    series={blog.series}
                    isMobile={isMobile}
                    maxScrollPercent={blog.maxScrollPercent}
                  />
                )}
              </li>
            ))}
          </ul>

          <div ref={loadMoreRef} className="w-full" />
        </>
      )}
    </div>
  );
}

interface CourseProgress {
  averageScrollPercent: number;
  completionPercent: number;
  completedArticles: number;
  totalArticles: number;
}

interface Access {
  isAuthor: boolean;
  hasPurchased: boolean;
  hasAccess: boolean;
  purchaseStatus: "pending" | "completed" | null;
}

type EnrichedSeries = Doc<"series"> & {
  imageUrl?: string | null;
  articleCount?: number;
  firstArticleId?: string | null;
  username: string;
  displayName?: string | null;
  courseProgress?: CourseProgress;
  access: Access;
};

const EMPTY_PROGRESS: CourseProgress = {
  averageScrollPercent: 0,
  completionPercent: 0,
  completedArticles: 0,
  totalArticles: 0,
};

function CoursesFeed({
  searchTerm,
  activeTags,
  isActive,
  preloadedData,
  isInitialFeed,
}: BlogFeedProps) {

  const isMobile = useSyncExternalStore(
    subscribeToMobileBreakpoint,
    getMobileSnapshot,
    getServerSnapshot
  );

  const { isLoading: isAuthLoading, isAuthenticated } = useConvexAuth();
  const knownProgressRef = useRef(new Map<string, CourseProgress>());

  const trimmedSearch = searchTerm.trim();

  const { results, status, loadMore } = usePaginatedQuery(
    api.series.getPaginatedSeries,
    {},
    { initialNumItems: 6 }
  );

  const hasActiveFilters = trimmedSearch.length > 0 || activeTags.length > 0;

  const canUsePreloadedData =
    Boolean(isInitialFeed) &&
    Boolean(preloadedData) &&
    !hasActiveFilters;

  const preloadedItems: EnrichedSeries[] = useMemo(
    () =>
      Array.isArray(preloadedData)
        ? preloadedData
        : preloadedData?.page ?? [],
    [preloadedData]
  );

  const preloadedProgressById = useMemo(() => {
    const map = new Map<string, CourseProgress>();
    for (const item of preloadedItems) {
      const progress = item.courseProgress;
      if (
        progress &&
        (progress.completionPercent > 0 ||
          progress.averageScrollPercent > 0 ||
          progress.completedArticles > 0) 
        ) {
          map.set(item._id, progress);
        }
      }
    return map;
  }, [preloadedItems]);

  for (const [id, progress] of preloadedProgressById.entries()) {
    if (!knownProgressRef.current.has(id)) {
      knownProgressRef.current.set(id, progress);
    }
  }

  const isSettled = status === "CanLoadMore" || status === "Exhausted";

  const rawDisplayResults: EnrichedSeries[] =
    results.length > 0
      ? (results as EnrichedSeries[])
      : canUsePreloadedData && !isSettled
      ? preloadedItems
      : (results as EnrichedSeries[]);

  const displayResults: EnrichedSeries[] = rawDisplayResults.map((series) => {
    const incoming = series.courseProgress;
    const hasPositiveIncoming = Boolean(
      incoming && 
        (incoming.completionPercent > 0 ||
          incoming.averageScrollPercent > 0 ||
          incoming.completedArticles > 0)
    );

    if (!isAuthLoading && !isAuthenticated) {
      knownProgressRef.current.delete(series._id);
      return {
        ...series,
        courseProgress: {
          ...EMPTY_PROGRESS,
          totalArticles: incoming?.totalArticles ?? series.articleCount ?? 0,
        },
      };
    }

    if (hasPositiveIncoming && incoming) {
      knownProgressRef.current.set(series._id, incoming);
      return series;
    }

    const fallbackProgress = 
      knownProgressRef.current.get(series._id) ??
      preloadedProgressById.get(series._id);
 
    if (isAuthLoading && fallbackProgress) {
      return {
        ...series,
        courseProgress: fallbackProgress,
      };
    }

    return {
      ...series,
      courseProgress: incoming ?? {
        ...EMPTY_PROGRESS,
        totalArticles: series.articleCount ?? 0,
      },
    };
  });

  const isLoadingInitial = !isSettled && displayResults.length === 0;
  const isActuallyEmpty = isSettled && displayResults.length === 0;

  const loadMoreRef = useRef<HTMLDivElement>(null);
  const isDone = status === "Exhausted";
  const isLoadingMore = status === "LoadingMore";

  useEffect(() => {
    if (!isActive || isDone || isLoadingMore || !isSettled) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && status === "CanLoadMore") {
          loadMore(6);
        }
      },
      { rootMargin: "600px" }
    );

    if (loadMoreRef.current) observer.observe(loadMoreRef.current);
    return () => observer.disconnect();
  }, [isActive, isDone, isLoadingMore, isSettled, status, loadMore]);

  return (
    <div className="flex flex-col flex-1 h-full min-h-0 w-full">
      {isLoadingInitial ? (
        <ul className="flex flex-col gap-2">
          {[1, 2, 3].map((i) => (
            <li key={i} className="h-40 bg-muted/20 animate-pulse rounded-lg" />
          ))}
        </ul>
      ) : isActuallyEmpty ? (
        <div className="flex flex-col flex-1 h-full min-h-0">
          <EmptyState icon={FileSearchCorner} size="lg" />
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {displayResults.map((series, index) => (
              <li key={series._id}>
                <SeriesCard
                  series={series}
                  isCompact={false}
                  index={index}
                  isMobile={isMobile}
                />
              </li>
            ))}
          </ul>

          <div ref={loadMoreRef} className="w-full" />
        </>
      )}
    </div>
  );
}