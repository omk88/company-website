"use client";

import { SidebarProvider } from "@/components/ui/sidebar";
import { api } from "@/convex/_generated/api";
import { SeriesOrderedItem, useSeriesStore } from "@/stores/useSeriesStore";
import { Loader2 } from "lucide-react";
import { useRef, useMemo, useEffect } from "react";
import { LeftSidebarCreateArticleSeries } from "./LeftSidebarCreateArticleSeries";
import { AddSeriesItems } from "./AddSeriesItems";
import { RightSidebarCreateArticleSeries } from "./RightSidebarCreateArticleSeries";
import { useQuery } from "convex/react";

interface ArticleSeriesEditorProps {
    slug?: string;
    initialSeries?: any;
}

export function ArticleSeriesEditor({
    slug,
    initialSeries,
}: ArticleSeriesEditorProps) {
    const isEditing = Boolean(slug);
    const { hydrateSeries, resetSeries, setStagedQuizzes } = useSeriesStore();
    const hydratedSeriesKeyRef = useRef<string | null>(null);

    const liveSeries = useQuery(
        api.series.getSeriesBySlug,
        slug ? { slug } : "skip"
    );

    const existingSeries = liveSeries ?? initialSeries;

    const hydratedOrderedItems = useMemo<SeriesOrderedItem[] | undefined>(() => {
        if (!existingSeries) return undefined;

        if (Array.isArray(existingSeries.items)) {
            const mapped: Array<SeriesOrderedItem | null> = existingSeries.items.map(
                (entry: any, idx: number) => {
                    if (entry.itemType === "article" || entry.kind === "article") {
                        const blog = entry.blog ?? entry.article;
                        if (!blog?._id) return null;
                        return {
                            uid: `article-${blog._id}`,
                            kind: "article",
                            blog,
                        };
                    }

                    if (entry.itemType === "quiz" || entry.kind === "quiz") {
                        const quiz = entry.quiz;
                        if (!quiz) return null;
                        return {
                            uid: quiz._id ? `quiz-${quiz._id}` : `quiz-${idx}`,
                            kind: "quiz",
                            quiz,
                        };
                    }

                    return null;
                }
            );

            return mapped.filter((item): item is SeriesOrderedItem => item !== null);
        }

        return undefined;
    }, [existingSeries]);

    useEffect(() => {
        if (!isEditing) {
            hydratedSeriesKeyRef.current = null;
            resetSeries();
            return;
        }

        if (!existingSeries) return;

        const seriesKey = `${slug ?? ""}:${existingSeries._id ?? ""}`;
        if (hydratedSeriesKeyRef.current === seriesKey) return;

        const existingPrice = 
            typeof existingSeries.price === "number" ? existingSeries.price : 0;
        const nextIsCourse = Boolean(existingSeries.isCourse);
        const nextIsFreeCourse = nextIsCourse && existingPrice === 0;

        hydrateSeries({
            title: existingSeries.title,
            description: existingSeries.description,
            orderedItems: hydratedOrderedItems,
            blogs: existingSeries.blogs ?? [],
            quizzes: existingSeries.quizzes ?? [],
            isCourse: nextIsCourse,
            isFreeCourse: nextIsFreeCourse,
        });

        hydratedSeriesKeyRef.current = seriesKey;
    }, [
        isEditing,
        slug,
        existingSeries,
        hydratedOrderedItems,
        hydrateSeries,
        resetSeries,
    ]);

    useEffect(() => {
        return () => {
            hydratedSeriesKeyRef.current = null;
            resetSeries();
            setStagedQuizzes([]);
        };
    }, [resetSeries, setStagedQuizzes]);

    if (isEditing && !existingSeries) {
        return (
            <div className="flex h-screen w-full items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-zinc-400" />
            </div>
        );
    }

    return (
        <div className="min-h-screen w-full">
            <SidebarProvider className="w-full min-h-screen">
                <aside
                    className="hidden md:block shrink-0 top-16 h-[calc(100vh-4rem)] overflow-y-auto"
                    style={{ "--sidebar-width": "24rem" } as React.CSSProperties}
                >
                    <LeftSidebarCreateArticleSeries 
                        isEditing={isEditing}
                        currentSlug={slug}
                        existingData={existingSeries}
                    />
                </aside>

                <div className="w-full md:flex-1 md:flex md:flex-row md:min-w-0 md:pt-16 p-2">
                    <AddSeriesItems />

                    <aside
                        style={{ "--sidebar-width": "20rem" } as React.CSSProperties}
                        className="hidden md:block w-[20rem] shrink-0 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto"
                    >
                        <RightSidebarCreateArticleSeries />
                    </aside>
                </div>
            </SidebarProvider>
        </div>
    );
}