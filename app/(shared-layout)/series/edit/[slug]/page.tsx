import { api } from "@/convex/_generated/api";
import { notFound } from "next/navigation";
import { ArticleSeriesEditor } from "../../_components/ArticleSeriesEditor";
import { fetchQuery } from "convex/nextjs";

interface EditArticleSeriesPageProps {
    params: Promise<{ slug: string }>;
}

export default async function EditArticleSeriesPage({
    params,
}: EditArticleSeriesPageProps) {
    const { slug } = await params;

    const initialSeries = await fetchQuery(api.series.getSeriesBySlug, {
        slug,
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