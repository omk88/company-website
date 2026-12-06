"use client";

import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import { useConvexAuth, useQuery } from "convex/react";
import { ArrowUpRight, List } from "lucide-react";
import Link from "next/link";
import Image from "next/image";

import { ReactNode, useEffect, useRef, useState } from "react";

interface SeriesHoverCardProps {
    slug: string;
    username: string;
    children: ReactNode;
    align?: "start" | "center" | "end";
    side?: "top" | "right" | "bottom" | "left";
}

export function SeriesHoverCard({
    slug,
    username,
    children,
    align = "start",
    side = "bottom",
}: SeriesHoverCardProps) {
    const [open, setOpen] = useState(false);
    const { isLoading: isAuthLoading, isAuthenticated } = useConvexAuth();
    const cachedProgressRef = useRef<number>(0);

    const seriesData = useQuery(
        api.series.getSeriesBySlug,
        open ? { slug } : "skip"
    );

    const incomingProgress = Math.min(
        100,
        Math.max(0, seriesData?.courseProgress?.averageScrollPercent ?? 0)
    );

    useEffect(() => {
        if (!isAuthLoading && !isAuthenticated) {
            cachedProgressRef.current = 0;
            return;
        }
        if (incomingProgress > 0) {
            cachedProgressRef.current = incomingProgress;
        }
    }, [isAuthLoading, isAuthenticated, incomingProgress]);

    const progress =
        !isAuthLoading && !isAuthenticated
            ? 0
            : incomingProgress > 0
            ? incomingProgress
            : isAuthLoading
            ? cachedProgressRef.current
            : 0;

    return (
        <HoverCard
            open={open}
            onOpenChange={setOpen}
            openDelay={0}
            closeDelay={100}
        >
            <HoverCardTrigger asChild>
                <Link
                    href={`/${username}/series/${slug}`}
                    className="min-w-0 truncate"
                >
                    {children}
                </Link>
            </HoverCardTrigger>

            <HoverCardContent
                side={side}
                align={align}
                className="w-80 p-0 rounded-2xl overflow-hidden"
            >
                <div className="relative flex flex-col w-full rounded-[inherit] overflow-hidden">
                    {!seriesData ? (
                        <div className="flex flex-col p-3 gap-3 w-full">
                            <Skeleton className="w-full h-48 rounded-xl" />

                            <div className="flex flex-col gap-1.5 min-w-0">
                                <Skeleton className="h-5 w-3/4 rounded-md" />
                                <Skeleton className="h-4 w-full rounded-md" />
                                <Skeleton className="h-4 w-5/6 rounded-md" />
                            </div>

                            <div className="pt-2 border-t border-zinc-200/60 dark:border-zinc-800 flex items-center justify-between">
                                <Skeleton className="h-4 w-24 rounded-md" />
                                <Skeleton className="h-4 w-20 rounded-md" />
                            </div>
                        </div>
                    ) : (
                        <Link
                            href={`/${username}/series/${slug}`}
                            className="group flex flex-col p-3 gap-3 hover:bg-accent hover:text-accent-foreground transition-colors duration-100 cursor-pointer w-full"
                        >
                            <div className="relative w-full h-48 overflow-hidden rounded-xl bg-muted">
                                {seriesData.coverImageUrl ? (
                                    <Image
                                        src={seriesData.coverImageUrl}
                                        alt={seriesData.title || "Series Cover"}
                                        fill
                                        className="object-cover"
                                    />
                                ) : null}
                            </div>

                            <div className="flex flex-col gap-1 min-w-0">
                                <h4 className="text-base font-bold truncate leading-tight text-foreground group-hover:text-accent-foreground">
                                    {seriesData.title}
                                </h4>
                                {seriesData.description && (
                                    <p className="text-sm text-zinc-500 dark:text-zinc-400 group-hover:text-accent-foreground/80 line-clamp-2 leading-relaxed">
                                        {seriesData.description}
                                    </p>
                                )}
                            </div>

                            <div className="pt-2 border-t border-zinc-200/60 dark:border-zinc-800 flex items-center justify-between">
                                <div className="flex items-center gap-1.5 text-sm text-zinc-500 group-hover:text-accent-foreground/80 font-medium">
                                    <List className="w-3.5 h-3.5" />
                                    <span>{seriesData.blogs?.length || 0} articles</span>
                                </div>

                                <div className="flex items-center gap-1 text-sm font-semibold text-foreground group-hover:text-accent-foreground">
                                    <span>View Series</span>
                                    <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                </div>
                            </div>
                        </Link>
                    )}

                    {seriesData && progress > 0 && (
                        <div
                            aria-hidden="true"
                            className="w-full h-[3px] bg-zinc-200/80 dark:bg-zinc-800 shrink-0"
                        >
                            <div
                                className="h-full bg-zinc-600 dark:bg-zinc-300 transition-[width] duration-200"
                                style={{ width: `${progress}%` }}
                            />
                        </div>
                    )}
                </div>
            </HoverCardContent>
        </HoverCard>
    );
}