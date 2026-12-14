"use client";

import { api } from "@/convex/_generated/api";
import { useConvexAuth, usePaginatedQuery } from "convex/react";
import { useEffect, useMemo, useRef } from "react";
import { BlogCard } from "@/components/web/BlogCard";
import QuizCard from "@/components/web/QuizCard";
import { EmptyState } from "@/components/web/EmptyState";
import { CompactBlogCardSkeleton } from "@/components/web/LoadingSkeletons/CompactBlogCardSkeleton";
import { Library } from "lucide-react";
import Link from "next/link";
import { setResumeScroll } from "@/lib/resumeScroll";
import { useCurrentUser } from "@/app/ConvexClientProvider";

const PAGE_SIZE = 7;

interface SeriesItemsProps {
  slug: string;
  preloadedData?: any;
}

export function SeriesItems({ slug, preloadedData }: SeriesItemsProps) {
  const { isLoading: isAuthLoading, isAuthenticated } = useConvexAuth();
  const knownProgressRef = useRef(new Map<string, number>());

  const currentUser = useCurrentUser();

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
      if (
        item?._id &&
        item?.itemType !== "quiz" &&
        (item.maxScrollPercent ?? 0) > 0
      ) {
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

  const displayResults = rawDisplayResults.map((item: any) => {
    if (item?.itemType === "quiz") {
      return item;
    }

    const incoming = item.maxScrollPercent ?? 0;

    if (!isAuthLoading && !isAuthenticated) {
      knownProgressRef.current.delete(item._id);
      return incoming === 0 ? item : { ...item, maxScrollPercent: 0 };
    }

    if (incoming > 0) {
      knownProgressRef.current.set(item._id, incoming);
      return item;
    }

    const fallbackProgress = 
      knownProgressRef.current.get(item._id) ??
      preloadedProgressById.get(item._id) ??
      0;

    if (isAuthLoading && fallbackProgress > 0) {
      return {
        ...item,
        maxScrollPercent: fallbackProgress,
      };
    } 

    return item;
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

  let articleNumber = 0;
  let quizNumber = 0;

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
              description="There are no items in this series yet."
            />
          </div>
        ) : (
          <>
            <ul className="flex flex-col gap-4">
              {displayResults.map((item: any) => {
                if (item?.itemType === "quiz") {
                  quizNumber += 1;
                  const currentQuizNumber = quizNumber;

                  const hasAttempted =
                    !isAuthLoading && 
                    isAuthenticated && 
                    item.bestAttemptResult !== null &&
                    item.bestAttemptResult !== undefined;

                  return (
                    <li
                      key={`${item.itemType}-${item._id}`}
                      className="flex flex-col gap-1.5"
                    >
                      <div className="flex item-center justify-between px-1">
                        <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase px-1">
                          Quiz {currentQuizNumber}
                        </span>

                        {!hasAttempted ? (
                          <div className="gap-1 flex flex-row text-xs font-medium font-semibold tracking-wider text-muted-foreground inline-flex items-center">
                            <span>Not Started</span>
                          </div>
                        ) : (
                          <div className="gap-1 flex flex-row text-xs font-medium font-semibold tracking-wider text-muted-foreground inline-flex items-center">
                            <span>Completed</span>
                          </div>
                        )}
                      </div>

                      <QuizCard 
                        title={item.title}
                        description={item.description}
                        date={item._creationTime}
                        questionCount={item.questionCount ?? item.questions?.length ?? 0}
                        slug={item.slug}
                        bestAttemptResult={item.bestAttemptResult}
                        bestCorrectCount={item.bestCorrectCount}
                        isAuthenticated={Boolean(currentUser)}
                      />
                    </li>
                  );
                }

                articleNumber += 1;
                const currentArticleNumber = articleNumber;

                const scrollPercent = item.maxScrollPercent ?? 0;
                const canResume =   
                  !isAuthLoading && 
                  isAuthenticated && 
                  !item.completed &&
                  scrollPercent > 0 &&
                  scrollPercent !== 100;

                const notStarted = scrollPercent === 0;
                const completed = scrollPercent === 100;

                return (
                  <li
                    key={`${item.itemType ?? "article"}-${item._id}`}
                    className="flex flex-col gap-1.5"
                  >
                    <div className="flex item-center justify-between px-1">
                      <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase px-1">
                        Article {currentArticleNumber}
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
                            href={`/insights/${item.blogTitleId}`}
                            onClick={() => {
                              setResumeScroll(item.blogTitleId, scrollPercent);
                              console.log(
                                "[resumeScroll:set]",
                                `resume-scroll:${item.blogTitleId}`,
                                window.sessionStorage.getItem(
                                  `resume-scroll:${item.blogTitleId}`
                                )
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
                      id={item._id}
                      blogTitleId={item.blogTitleId}
                      imageUrl={item.imageUrl}
                      displayName={item.displayName}
                      username={item.username}
                      title={item.title}
                      subtitle={item.subtitle}
                      totalViews={item.totalViews}
                      likes={item.likes}
                      commentCount={item.commentCount}
                      date={item._creationTime}
                      readTime={item.readTime}
                      tags={item.tags}
                      variant="compact"
                      maxScrollPercent={item.maxScrollPercent}
                    />
                  </li>
                );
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
  )
}