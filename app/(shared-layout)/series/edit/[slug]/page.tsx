import { api } from "@/convex/_generated/api";
import { fetchQuery } from "convex/nextjs";
import { notFound } from "next/navigation";
import { ArticleSeriesEditor } from "../../_components/ArticleSeriesEditor";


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
            slug={slug}
            initialSeries={initialSeries}
        />
    )
}