"use client";

import { api } from "@/convex/_generated/api";
import { useConvexAuth, usePaginatedQuery } from "convex/react";
import { useEffect, useMemo, useRef } from "react";
import { BlogCard } from "@/components/web/BlogCard";
import { EmptyState } from "@/components/web/EmptyState";
import { CompactBlogCardSkeleton } from "@/components/web/LoadingSkeletons/CompactBlogCardSkeleton";
import { Library } from "lucide-react";
import Link from "next/link";
import { setResumeScroll } from "@/lib/resumeScroll";

const PAGE_SIZE = 7;

interface SeriesItemsProps {
  slug: string;
  preloadedData?: any;
}

export function SeriesItems({ slug, preloadedData }: SeriesItemsProps) {
  
  const { isLoading: isAuthLoading, isAuthenticated } = useConvexAuth();
  const knownProgressRef = useRef(new Map<string, number>());

  const { results, status, loadMore, isLoading } = usePaginatedQuery(
    api.series.getPaginatedSeriesItemsBySlug,
    slug ? { slug } : "skip",
    { initialNumItems: PAGE_SIZE }
  );

  const isFirstLoad = status === "LoadingFirstPage";
  const canLoadMore = status === "CanLoadMore";

  const lastResultsRef = useRef<any[]>([]);
  if (results.length > 0) {
    lastResultsRef.current = results;
  }

  const preloadedItems = useMemo(
    () => 
      Array.isArray(preloadedData)
        ? preloadedData
        : preloadedData?.page ?? [],
    [preloadedData]
  );

  const preloadedProgressById = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of preloadedItems) {
      if (item?._id && (item.maxScrollPercent ?? 0) > 0) {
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

  const rawDisplayResults =
    results.length > 0
      ? results
      : isFirstLoad && preloadedItems.length > 0
      ? preloadedItems
      : lastResultsRef.current;

  const displayResults = rawDisplayResults.map((blog: any) => {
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
              {displayResults.map((blog: any, index: number) => {
                const scrollPercent = blog.maxScrollPercent ?? 0;
                const canResume =
                  !isAuthLoading &&
                  isAuthenticated &&
                  !blog.completed &&
                  scrollPercent > 0 &&
                  scrollPercent !== 100;

                const notStarted = scrollPercent === 0;
                const completed = scrollPercent === 100;
                
                return (
                  <li key={blog._id} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase px-1">
                        Part {index + 1}
                      </span>

                      {notStarted && (
                        <div className="gap-1 flex flex-row text-xs font-medium font-semibold tracking-wider text-muted-foreground inline-flex items-center">
                          <span>Not Started</span>
                        </div>
                      )}

                      {completed && (
                        <div className="gap-1 flex flex-row text-xs font-medium font-semibold tracking-wider text-muted-foreground inline-flex items-center">
                          <span>Completed</span>
                        </div>
                      )}

                      {canResume && (
                        <div className="gap-1 flex flex-row text-xs font-medium font-semibold tracking-wider text-muted-foreground inline-flex items-center">
                          <span>Started - </span>
                          <Link
                            href={`/insights/${blog.blogTitleId}`}
                            onClick={() => {
                              setResumeScroll(blog.blogTitleId, scrollPercent);
                              console.log(
                                "[resumeScroll:set]",
                                `resume-scroll:${blog.blogTitleId}`,
                                window.sessionStorage.getItem(`resume-scroll:${blog.blogTitleId}`)
                              );
                            }}
                            className="hover:text-blue-600"
                          >
                            <span>Resume ({scrollPercent}%)</span>
                          </Link>
                        </div>
                      )}
                    </div>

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
                )
              })}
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