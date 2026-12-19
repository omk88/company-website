"use client";

import { ScrollArea } from "@/components/ui/scroll-area";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup } from "@/components/ui/sidebar";
import { useSeriesStore } from "@/stores/useSeriesStore";
import { ChartNoAxesColumn, ChevronRight, List, Package } from "lucide-react";
import React from "react";
import { formatReadTime } from "../../[username]/_components/RightSidebarArticleSeries";
import Link from "next/link";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { processHeadings } from "../../insights/[blogTitleId]/_utils/headingUtils";

export function RightSidebarCreateArticleSeries() {
  const orderedItems = useSeriesStore((state) => state.orderedItems);
  const seriesTitle = useSeriesStore((state) => state.seriesTitle);

  const isCourse = useSeriesStore((state) => state.isCourse);
  const isFreeCourse = useSeriesStore((state) => state.isFreeCourse);

  const stagedArticles = React.useMemo(
    () => 
      orderedItems
        .filter((item): item is Extract<(typeof orderedItems)[number], { kind: "article" }> => 
          item.kind === "article"
        )
        .map((item) => item.blog),
    [orderedItems]
  );

  const stagedQuizzes = React.useMemo(
    () =>
      orderedItems
        .filter((item): item is Extract<(typeof orderedItems)[number], { kind: "quiz" }> => 
          item.kind === "quiz"
        )
        .map((item) => item.quiz),
    [orderedItems]
  );

  const articleCount = stagedArticles.length;
  const quizCount = stagedQuizzes.length;

  const totalSeriesCompletionMinutes = React.useMemo(() => {
    const totalBlogWords = stagedArticles.reduce((sum, blog) => {
      const words = (blog.content ?? "").trim().split(/\s+/).filter(Boolean).length;
      return sum + words;
    }, 0);

    const blogMinutes = totalBlogWords === 0 ? 0 : Math.max(1, Math.ceil(totalBlogWords / 200));

    let totalQuizSeconds = 0;

    for (const quiz of stagedQuizzes) {
      const questions = quiz?.questions ?? [];
      for (const q of questions) {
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

    const roundedQuizSeconds = totalQuizSeconds === 0 ? 0 : Math.ceil(totalQuizSeconds / 15) * 15;
    const quizMinutes = roundedQuizSeconds === 0 ? 0 : Math.max(1, Math.ceil(roundedQuizSeconds / 60));

    return blogMinutes + quizMinutes;
  }, [stagedArticles, stagedQuizzes]);

  const hasArticleMetric = articleCount > 0;
  const hasQuizMetric = quizCount > 0;
  const hasCompletionTimeMetric = totalSeriesCompletionMinutes > 0;

  const showMetricSection = hasArticleMetric || hasQuizMetric || hasCompletionTimeMetric;

  const [openItems, setOpenItems] = React.useState<Record<string, boolean>>({});

  const toggleItem = (id: string) => {
    setOpenItems((prev) => ({...prev, [id]: !prev[id] }));
  };

  const parseRawHeadingsFromMarkdown = (markdown: string = "") => {
    const headingRegex = /^(#{1, 3})\s+(.+)$/gm;
    const rawHeadings: { text: string; level: number }[] = [];
    let match;

    while ((match = headingRegex.exec(markdown)) !== null) {
      const level = match[1].length;
      const text = match[2];
      rawHeadings.push({ text, level });
    }

    return processHeadings(rawHeadings);
  };

  return (
    <Sidebar
      side="right"
      bgClass="bg-background/95"
      className="flex flex-col !top-16 !z-40 overflow-hidden !p-0 border-l border-zinc-200 dark:border-zinc-800 w-[20rem] shrink-0"
      style={{ height: "calc(100vh - 4rem)" }}
    >
      <SidebarContent className="!p-0 h-full overflow-hidden">
        <ScrollArea scrollbarWidth={4} className="h-full w-full">
          <div className="w-[20rem] max-w-full overflow-hidden box-border">
            <SidebarGroup className="pt-4 !px-3 w-full flex flex-col gap-2 overflow-hidden">
              <h3 className="text-sm font-bold text-foreground leading-snug break-words max-w-full">
                {seriesTitle?.trim() ? seriesTitle : "Untitled Series"}
              </h3>

              {isCourse && !isFreeCourse && (
                <div className="flex flex-col gap-5 pb-6 max-w-full overflow-hidden">
                  <div className="flex border-b py-2 border-zinc-200/60 dark:border-zinc-800 overflow-hidden max-w-full items-center gap-1.5 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                    <Package className="w-3.5 h-3.5" />
                    <span>What's Included</span>
                  </div>
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-col gap-0.5 max-w-full overflow-hidden">
                      <span className="font-medium text-xs text-foreground leading-snug block break-words max-w-full">
                        &middot; Full Lifetime Access
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5 max-w-full overflow-hidden">
                      <span className="font-medium text-xs text-foreground leading-snug block break-words max-w-full">
                        &middot; Free Periodic Updates
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5 max-w-full overflow-hidden">
                      <span className="font-medium text-xs text-foreground leading-snug block break-words max-w-full">
                        &middot; One-time Payment
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {showMetricSection && (
                <div className="flex flex-col gap-5 pb-6 max-w-full overflow-hidden">
                  <div className="flex border-b py-2 border-zinc-200/60 dark:border-zinc-800 overflow-hidden max-w-full items-center gap-1.5 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                    <ChartNoAxesColumn className="w-3.5 h-3.5" />
                    <span>Metrics</span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {hasArticleMetric && (
                      <div className="flex flex-col gap-0.5 max-w-full overflow-hidden">
                        <span className="font-medium text-xs text-foreground leading-snug block break-words max-w-full">
                          &middot; {articleCount} {articleCount === 1 ? "Article" : "Articles"}
                        </span>
                      </div>
                    )}

                    {hasQuizMetric && (
                      <div className="flex flex-col gap-0.5 max-w-full overflow-hidden">
                        <span className="font-medium text-xs text-foreground leading-snug block break-words max-w-full">
                          &middot; {quizCount} {quizCount === 1 ? "Quiz" : "Quizzes"}
                        </span>
                      </div>
                    )}

                    {hasCompletionTimeMetric && (
                      <div className="flex flex-col gap-0.5 max-w-full overflow-hidden">
                        <span className="font-medium text-xs text-foreground leading-snug block break-words max-w-full">
                          &middot; {formatReadTime(totalSeriesCompletionMinutes)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {articleCount > 0 && (
                <>
                  <div className="flex border-b py-2 border-zinc-200/60 dark:border-zinc-800 overflow-hidden max-w-full items-center gap-1.5 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                    <List className="w-3.5 h-3.5" />
                    <span>Topics</span>
                  </div>

                  <div className="flex flex-col gap-5 pb-6 max-w-full overflow-hidden">
                    {stagedArticles.map((blog, index) => {
                      if (!blog?._id) return null;

                      const blogId = blog._id;
                      const blogTitleId = blog.blogTitleId;
                      const processedTopics = parseRawHeadingsFromMarkdown(blog.content);
                      const isOpen = openItems[blogId] || false;

                      return (
                        <div
                          key={blogId}
                          className="flex flex-col gap-1.5 text-xs max-w-full overflow-hidden"
                        >
                          <div className="flex flex-col gap-0.5 max-w-full overflow-hidden">
                            <span className="text-[10px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wide">
                              Part {index + 1}
                            </span>
                            {blogTitleId ? (
                              <Link
                                href={`/insights/${blogTitleId}`}
                                target="_blank"
                                className="max-w-full block"
                              >
                                <span className="font-medium text-foreground hover:text-blue-600 dark:hover:text-blue-600 transition-colors leading-snug block break-words max-w-full">
                                  {blog.title}
                                </span>
                              </Link>
                            ) : (
                              <span className="font-medium text-foreground leading-snug block break-words max-w-full">
                                {blog.title}
                              </span>
                            )}
                          </div>

                          {processedTopics.length > 0 && (
                            <Collapsible
                              open={isOpen}
                              onOpenChange={() => toggleItem(blogId)}
                              className="mt-1 flex flex-col gap-1 max-w-full overflow-hidden"
                            >
                              <CollapsibleTrigger className="flex items-center gap-1 text-[11px] font-medium hover:text-zinc-800 dark:hover:text-zinc-200 transition-colors py-0.5 w-fit cursor-pointer">
                                <ChevronRight 
                                  className={`w-3 h-3 transition-transform duration-200 ${
                                    isOpen ? "rotate-90" : ""
                                  }`}
                                />
                                <span>{processedTopics.length} topics</span>
                              </CollapsibleTrigger>

                              <CollapsibleContent className="max-w-full overflow-hidden">
                                  <ul className="pl-3 ml-1 border-l-2 border-zinc-200 dark:border-zinc-800 flex flex-col gap-1 pt-1 max-w-full overflow-hidden">
                                    {processedTopics.map((topic) => (
                                      <li
                                        key={topic.id}
                                        className="max-w-full overflow-hidden"
                                      >
                                        {blogTitleId ? (
                                          <Link
                                            href={`/insights/${blogTitleId}#${topic.id}`}
                                            target="_blank"
                                            className="text-zinc-500 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-600 transition-colors cursor-pointer block truncate max-w-full"
                                          >
                                            {topic.text}
                                          </Link>
                                        ) : (
                                          <span className="text-zinc-500 dark:text-zinc-400 block truncate max-w-full">
                                            {topic.text}
                                          </span>
                                        )}
                                      </li>
                                    ))}
                                  </ul>
                              </CollapsibleContent>
                            </Collapsible>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </SidebarGroup>
          </div>
        </ScrollArea>
      </SidebarContent>
      <SidebarFooter className="hidden" />
    </Sidebar>
  );
}