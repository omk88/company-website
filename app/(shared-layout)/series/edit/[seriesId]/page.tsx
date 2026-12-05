import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { notFound } from "next/navigation";
import { ArticleSeriesEditor } from "../../_components/ArticleSeriesEditor";
import { fetchQuery } from "convex/nextjs";


interface EditArticleSeriesPageProps {
    params: Promise<{ seriesId: string }>;
}

export default async function EditArticleSeriesPage({
    params,
}: EditArticleSeriesPageProps) {
    const { seriesId } = await params;
    const typedSeriesId = seriesId as Id<"series">;

    const initialSeries = await fetchQuery(api.series.getSeriesById, {
        seriesId: typedSeriesId,
    });

    if (!initialSeries) {
        notFound();
    }

    return (
        <ArticleSeriesEditor
            seriesId={typedSeriesId}
            initialSeries={initialSeries}
        />
    );
} 