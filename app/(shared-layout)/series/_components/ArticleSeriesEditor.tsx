"use client";

import { SidebarProvider } from "@/components/ui/sidebar";
import { api } from "@/convex/_generated/api";
import { useSeriesStore } from "@/stores/useSeriesStore";
import { useQuery } from "convex/react";
import { Loader2 } from "lucide-react";
import { useEffect } from "react";
import { LeftSidebarCreateArticleSeries } from "./LeftSidebarCreateArticleSeries";
import { AddSeriesItems } from "./AddSeriesItems";
import { RightSidebarCreateArticleSeries } from "./RightSidebarCreateArticleSeries";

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
    
    const liveSeries = useQuery(
        api.series.getSeriesBySlug,
        slug ? { slug } : "skip" 
    );

    const existingSeries = liveSeries ?? initialSeries;

    useEffect(() => {
        if (!isEditing) {
            resetSeries();
            setStagedQuizzes([]);
            return;
        }

        if (existingSeries) {
            hydrateSeries({
                title: existingSeries.title,
                description: existingSeries.description,
                blogs: existingSeries.blogs ?? existingSeries.item ?? [],
            });
        }
    }, [isEditing, existingSeries, hydrateSeries, resetSeries, setStagedQuizzes]);

    useEffect(() => {
        return () => {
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
                    className="hidden md:block shrink-0 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto"
                    style={{ "--sidebar-width": "24rem" } as React.CSSProperties}
                >
                    <LeftSidebarCreateArticleSeries 
                        isEditing={isEditing}
                        currentSlug={slug}
                        existingData={existingSeries}
                    />
                </aside>

                <div className="w-full md:flex-1 md:flex md:flex-row md:min-w-0 md:pt-16 p-2">
                    <AddSeriesItems 
                        initialQuizzes={existingSeries?.quizzes ?? []}
                        resetKey={slug}
                    />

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