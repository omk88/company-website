"use client";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarFooter,
} from "@/components/ui/sidebar";
import Image from "next/image";
import { formatSmartDate, ProfileHoverCard } from "@/components/web/ProfileHoverCard";
import { useMemo, useState } from "react";
import { getGradientDataUrl } from "@/data/themes";
import { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import { cn } from "cn";
import { formatReadTime, parseRawHeadingsFromMarkdown } from "./RightSidebarArticleSeries";
import { ChartNoAxesColumn, ChevronRight, List, Package } from "lucide-react";
import React from "react";
import Link from "next/link";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";

interface LeftSidebarArticleSeriesProps {
  series: FunctionReturnType<typeof api.series.getSeriesBySlug>;
}

export function getCurrencySymbol(currencyCode: string, locale: string = "en-US"): string {
  try {
    return (
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency: currencyCode,
      })
        .formatToParts(0)
        .find((part) => part.type === "currency")?.value || currencyCode
    );
  } catch {
    return currencyCode;
  }
}

export function LeftSidebarArticleSeries({ series }: LeftSidebarArticleSeriesProps) {

  const [isExpanded, setIsExpanded] = useState(false);

  const resolvedThemeName = series?.profile?.themeName ?? "";
  const resolvedAvatarVariant = series?.profile?.avatarVariant ?? 0;

  const gradientAvatarUrl = useMemo(() => {
    return getGradientDataUrl(resolvedThemeName, resolvedAvatarVariant);
  }, [resolvedThemeName, resolvedAvatarVariant]);

  const avatarSrc = series?.profile?.profilePicUrl || gradientAvatarUrl;

  const [openItems, setOpenItems] = React.useState<Record<string, boolean>>({});

  const toggleItem = (id: string) => {
    setOpenItems((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  type BlogItem = NonNullable<NonNullable<FunctionReturnType<typeof api.series.getSeriesBySlug>>["blogs"]>[number];

  type ValidBlogItem = NonNullable<BlogItem> & {
    _id: NonNullable<NonNullable<BlogItem>["_id"]>;
    blogTitleId: string;
  }

  const blogsWithTopics = React.useMemo(() => {
    if (!series?.blogs) return [];

    return series.blogs
      .filter((blog): blog is ValidBlogItem =>
        Boolean(blog?._id && blog?.blogTitleId)
      )
      .map((blog) => ({
        ...blog,
        processedTopics: parseRawHeadingsFromMarkdown(blog.content),
      }));
  }, [series?.blogs]);

  const hasAnyTopics = blogsWithTopics.some((blog) => blog.processedTopics.length > 0);

  const progress = Math.max(
    0,
    Math.min(100, series?.courseProgress?.averageScrollPercent ?? 0)
  );
  const COMPLETED_THRESHOLD = 85;
  
  const status = 
    progress <= 0
      ? "unstarted"
      : progress >= COMPLETED_THRESHOLD
      ? "completed"
      : "in_progress";

  const cardSurfaceClasses = {
    unstarted: "bg-zinc-50/80 dark:bg-zinc-900/50",
    in_progress:
      "bg-amber-50/75 dark:bg-amber-950/25",
    completed:
      "bg-emerald-50/75 dark:bg-emerald-950/25",
  }[status];

  const progressTrackAndBarClasses = {
    unstarted: "",
    in_progress:
      "bg-amber-200/60 dark:bg-amber-900/40 [&>div]:bg-amber-500 dark:[&>div]:bg-amber-400",
    completed:
      "bg-emerald-200/60 dark:bg-emerald-900/40 [&>div]:bg-emerald-500 dark:[&>div]:bg-emerald-400",
  }[status];

  return (
    <>
      <div className="md:hidden flex flex-row w-full mt-12 h-fit border-b">
        {series &&
          <>
            <div className="flex flex-col w-full">
              <div className="relative gap-2 flex w-full h-45 overflow-hidden">
                {series.coverImageUrl &&
                  <Image
                    src={series.coverImageUrl}
                    alt={series.title || "Series cover"}
                    fill
                    className="object-cover"
                    sizes="300px"
                  />
                }
              </div>
              <div className="flex flex-col p-1.5 gap-1.5">
                {avatarSrc && (
                  <div className="flex flex-row gap-1 items-center">
                    <div className="h-6 w-6 border border-border rounded-full overflow-hidden bg-muted shrink-0">
                      <img
                        src={avatarSrc}
                        alt="profile"
                        className="h-full w-full object-cover"
                        decoding="async"
                      />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm truncate leading-tight cursor-pointer">
                        {series.profile?.displayName || series.profile?.username}
                      </span>
                    </div>

                    <time className="capitalize font-semibold text-sm md:text-xs tracking-tight text-zinc-400 mt-0.5 select-none ml-auto">
                      {formatSmartDate(series._creationTime, false)}
                    </time>
                  </div>
                )}

                <div className="flex flex-col">
                  {series.title && (
                    <span className="font-bold text-lg text-foreground">
                      {series.title}
                    </span>
                  )}
                  {series.description && (
                    <span className="text-base text-zinc-500 dark:text-zinc-400 leading-relaxed">
                      {series.description}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setIsExpanded((prev) => !prev)}
                  className="text-sm font-medium text-left cursor-pointer hover:text-blue-600 transition-colors w-fit"
                >
                  {isExpanded ? "Show less" : "Show more"}
                </button>

                <div
                  className={cn(
                    "grid transition-all duration-300 ease-in-out",
                    isExpanded ? "grid-rows-[1fr] opacity-100 mt-1" : "grid-rows-[0fr] opacity-0"
                  )}
                >
                  <div className="flex flex-col gap-2 max-w-full overflow-hidden">
                    <div className="flex border-b py-1 border-zinc-200/60 dark:border-zinc-800 overflow-hidden max-w-full items-center gap-0.5 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                      <ChartNoAxesColumn className="w-3.5 h-3.5" />
                      <span>Metrics</span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <div className="flex flex-col gap-0.5 max-w-full overflow-hidden">
                        <span className="font-medium text-xs text-foreground leading-snug block break-words max-w-full">
                          • {series.articlesCount} Articles
                        </span>
                      </div>
                      <div className="flex flex-col gap-0.5 max-w-full overflow-hidden">
                        <span className="font-medium text-xs text-foreground leading-snug block break-words max-w-full">
                          • {formatReadTime(series.totalReadTime)}
                        </span>
                      </div>
                    </div>
                    {Boolean(series?.isCourse && series.price && series.price > 0) && (
                      <div className="flex flex-col gap-2 max-w-full overflow-hidden">
                        <div className="flex border-b py-1 border-zinc-200/60 dark:border-zinc-800 overflow-hidden max-w-full items-center gap-0.5 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                          <Package className="w-3.5 h-3.5" />
                          <span>What's Included</span>
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <div className="flex flex-col gap-0.5 max-w-full overflow-hidden">
                            <span className="font-medium text-xs text-foreground leading-snug block break-words max-w-full">
                              • Full Lifetime Access
                            </span>
                          </div>
                          <div className="flex flex-col gap-0.5 max-w-full overflow-hidden">
                            <span className="font-medium text-xs text-foreground leading-snug block break-words max-w-full">
                              • Free Periodic Updates
                            </span>
                          </div>
                          <div className="flex flex-col gap-0.5 max-w-full overflow-hidden">
                            <span className="font-medium text-xs text-foreground leading-snug block break-words max-w-full">
                              • One-time Payment
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
          
                    {hasAnyTopics &&
                      <div className="flex flex-col gap-2 max-w-full overflow-hidden">
                        <div className="flex border-b py-1 border-zinc-200/60 dark:border-zinc-800 overflow-hidden max-w-full items-center gap-0.5 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                          <List className="w-3.5 h-3.5" />
                          <span>Topics</span>
                        </div>

                        {series.blogs.map((blog, index) => {
                          if (!blog?._id || !blog?.blogTitleId) return null;

                          const blogTitleId = blog.blogTitleId;
                          const blogId = blog._id;

                          const processedTopics = parseRawHeadingsFromMarkdown(blog.content);
                          const isOpen = openItems[blogId] || false;

                          return (
                            <div key={blogId} className="flex flex-col gap-1.5 text-xs max-w-full overflow-hidden">
                              <div className="flex flex-col gap-0.5 max-w-full overflow-hidden">
                                <span className="text-[10px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wide">
                                  Part {index + 1}
                                </span>
                                <Link 
                                  href={`/insights/${blogTitleId}`}
                                  className="max-w-full block"
                                >
                                  <span className="font-medium text-foreground hover:text-blue-600 dark:hover:text-blue-400 transition-colors leading-snug block break-words max-w-full">
                                    {blog.title}
                                  </span>
                                </Link>
                              </div>

                              {processedTopics.length > 0 && (
                                <Collapsible 
                                  open={isOpen} 
                                  onOpenChange={() => toggleItem(blogId)}
                                  className="flex flex-col max-w-full overflow-hidden"
                                >
                                  <CollapsibleTrigger className="flex items-center text-[11px] font-medium text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 transition-colors py-0.5 w-fit cursor-pointer">
                                    <ChevronRight className={`w-3 h-3 transition-transform duration-200 ${isOpen ? "rotate-90" : ""}`} />
                                    <span>{processedTopics.length} topics</span>
                                  </CollapsibleTrigger>
                                  
                                  <CollapsibleContent className="max-w-full overflow-hidden">
                                    <ul className="pl-3 ml-1 border-l-2 border-zinc-200 dark:border-zinc-800 flex flex-col gap-1 pt-1 max-w-full overflow-hidden">
                                      {processedTopics.map((topic) => (
                                        <li key={topic.id} className="max-w-full overflow-hidden">
                                          <Link
                                            href={`/insights/${blogTitleId}#${topic.id}`}
                                            target="_blank"
                                            className="text-zinc-500 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer block truncate max-w-full"
                                          >
                                            {topic.text}
                                          </Link>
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
                    }
                  </div>
                </div>
              </div>
            </div>
          </>
        }
      </div>
      <Sidebar
        className="hidden md:flex flex-col !top-16 !z-40 border-r"
        bgClass="bg-background/95"
        collapsible="icon"
      >
        <SidebarContent className="!p-0 w-full">
          <SidebarGroup className="pt-3 !px-2 w-full">
            <div className="flex flex-col gap-3 w-full pb-6">

              <div
                className={cn(
                  "relative overflow-hidden rounded-xl transition-colors duration-100",
                  cardSurfaceClasses
                )}
              >
                {status !== "unstarted" && (
                  <Progress
                    value={progress}
                    className={cn("h-1 w-full rounded-none", progressTrackAndBarClasses)}
                  />
                )}

                <div className="p-3 flex flex-col gap-3">
                  {series &&
                    <>
                      <div className="relative w-full h-64 overflow-hidden rounded-lg">
                        {series.coverImageUrl &&
                          <Image
                            src={series.coverImageUrl}
                            alt={series.title || "Series cover"}
                            fill
                            className="object-cover"
                            sizes="300px"
                          />
                        }
                      </div>

                      {avatarSrc && (
                        <div className="flex flex-row gap-2 items-center">
                          <div className="h-6 w-6 border border-border rounded-full overflow-hidden bg-muted shrink-0">
                            <img
                              src={avatarSrc}
                              alt="profile"
                              className="h-full w-full object-cover"
                              decoding="async"
                            />
                          </div>
                          <div className="flex flex-col">
                            <ProfileHoverCard
                              displayName={series.profile?.displayName}
                              authorUsername={series.profile?.username || ""}
                            >
                              <span className="text-sm truncate leading-tight cursor-pointer">
                                {series.profile?.displayName || series.profile?.username}
                              </span>
                            </ProfileHoverCard>
                          </div>

                          <time className="capitalize font-semibold text-lg md:text-xs tracking-tight text-zinc-400 mt-0.5 select-none ml-auto">
                            {formatSmartDate(series._creationTime, false)}
                          </time>
                        </div>
                      )}

                      <div className="flex flex-col gap-1">
                        {series.title && (
                          <span className="font-bold text-lg text-foreground">
                            {series.title}
                          </span>
                        )}
                        {series.description && (
                          <span className="text-base text-zinc-500 dark:text-zinc-400 leading-relaxed">
                            {series.description}
                          </span>
                        )}
                      </div>
                    </>
                  }
                </div>
              </div>
            </div>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="hidden" />
      </Sidebar>
    </>
  );
}