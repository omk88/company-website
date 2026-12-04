"use client";

import { api } from "@/convex/_generated/api";
import { usePaginatedQuery } from "convex/react";
import { useEffect, useRef } from "react";
import { BlogCard } from "@/components/web/BlogCard";
import { EmptyState } from "@/components/web/EmptyState";
import { CompactBlogCardSkeleton } from "@/components/web/LoadingSkeletons/CompactBlogCardSkeleton";
import { Library } from "lucide-react";
import { useCurrentUser } from "@/app/ConvexClientProvider";

const PAGE_SIZE = 7;

interface SeriesItemsProps {
  slug: string;
  preloadedData?: any;
  initialReaderKey?: string;
}

export function SeriesItems({ slug, preloadedData, initialReaderKey }: SeriesItemsProps) {

  const currentUser = useCurrentUser();

  const readerKey = currentUser === undefined ? initialReaderKey : currentUser?.userId ?? undefined;

  const { results, status, loadMore, isLoading } = usePaginatedQuery(
    api.series.getPaginatedSeriesItemsBySlug,
    slug ? { slug, readerKey } : "skip",
    { initialNumItems: PAGE_SIZE }
  );

  const isFirstLoad = status === "LoadingFirstPage";
  const canLoadMore = status === "CanLoadMore";

  const lastResultsRef = useRef<any[]>([]);
  if (results.length > 0) {
    lastResultsRef.current = results;
  }

  const preloadedItems = Array.isArray(preloadedData)
    ? preloadedData
    : preloadedData?.page ?? [];

  const displayResults =
    results.length > 0
      ? results
      : isFirstLoad && preloadedItems.length > 0
      ? preloadedItems
      : lastResultsRef.current;

  const hasInitialData = displayResults.length > 0 || preloadedItems.length > 0;
  const isInitialLoading = isFirstLoad && !hasInitialData;

  const loadMoreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && canLoadMore) {
          loadMore(7);
        }
      },
      { rootMargin: "200px" }
    );

    const el = loadMoreRef.current;
    if (el) observer.observe(el);

    return () => {
      if (el) observer.unobserve(el);
    };
  }, [canLoadMore, loadMore]);

  return (
    <div className="w-full p-2 pb-24">
      <div className="w-full mx-auto">
        {isInitialLoading ? (
          <ul className="flex flex-col gap-4">
            {[1, 2, 3].map((i) => (
              <li key={i}>
                <CompactBlogCardSkeleton showPartHeader={true} />
              </li>
            ))}
          </ul>
        ) : displayResults.length === 0 ? (
          <div className="flex flex-1 h-full w-full items-center">
            <EmptyState
              icon={Library}
              size="sm"
              description="There are no articles in this series yet."
            />
          </div>
        ) : (
          <>
            <ul className="flex flex-col gap-4">
              {displayResults.map((blog: any, index: number) => (
                <li key={blog._id} className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase px-1">
                    Part {index + 1}
                  </span>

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
                    variant="compact"
                    maxScrollPercent={blog.maxScrollPercent}
                  />
                </li>
              ))}
            </ul>

            <div ref={loadMoreRef} className="w-full">
              {isLoading && status === "LoadingMore" && (
                <div className="py-4 flex flex-col gap-4">
                  <CompactBlogCardSkeleton showPartHeader={true} />
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}