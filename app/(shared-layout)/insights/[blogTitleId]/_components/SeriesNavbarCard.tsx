"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, List } from "lucide-react";
import Link from "next/link";
import { SeriesHoverCard } from "./SeriesHoverCard";

interface BlogSeriesNavbarProps {
  blogId: Doc<"blogs">["_id"];
}

export function BlogSeriesNavbar({ blogId }: BlogSeriesNavbarProps) {
  const seriesList = useQuery(api.series.getSeriesForBlog, { blogId });

  if (!seriesList || seriesList.length === 0) return null;

  const currentSeriesData = seriesList[0];

  if (!currentSeriesData) return null;

  const { series, slug, username, currentIndex, totalCount, prev, next } = currentSeriesData;

  return (
    <div className="flex flex-col gap-3 w-full">

      <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-2 gap-y-0.5 text-base font-medium text-zinc-500 md:flex md:items-center md:justify-between md:gap-4">
        <div className="contents md:flex md:items-center md:gap-1.5">
          <div className="flex flex-row items-center gap-1.5">
            <List className="w-4 h-4 shrink-0" />
            <span>Part of the series:</span>
          </div>
          <div className="col-span-2 order-3 md:order-none">
            <SeriesHoverCard slug={slug} username={username}>
              <strong className="text-foreground cursor-pointer">
                {series.title}
              </strong>
            </SeriesHoverCard>
          </div>
        </div>
        <span className="order-2 shrink-0 justify-self-end md:order-none">
          Article {currentIndex} of {totalCount}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-200/60 dark:border-zinc-800">
        {prev ? (
          <Button variant="outline" asChild className="h-8 text-sm gap-1">
            <Link href={`/insights/${prev.blogTitleId}`}> 
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="truncate max-w-[120px] sm:max-w-[200px]">{prev.title}</span>
            </Link>
          </Button>
        ) : <div />}

        {next ? (
          <Button variant="outline" asChild className="h-8 text-sm gap-1 ml-auto">
            <Link href={`/insights/${next.blogTitleId}`}>
              <span className="truncate max-w-[120px] sm:max-w-[200px]">{next.title}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </Button>
        ) : <div />}
      </div>
    </div>
  );
}